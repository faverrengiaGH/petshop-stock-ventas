import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import {
  getArgentinaDateIso,
  getArgentinaDayEndUtc,
  getArgentinaDayStartUtc,
  getArgentinaMonthRangeUtc,
  getArgentinaPeriodo,
  getPeriodosInRange,
  getPreviousPeriodo,
} from '../lib/dates';
import { HttpError } from '../lib/errors';
import {
  aggregatePeriodo,
  aggregateRange,
  emptyMetrics,
  summarizeBranchMetrics,
} from '../lib/rentabilidad';
import { assertSucursalAccess, requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const positiveIdSchema = z.coerce.number().int().positive('El ID indicado no es válido.');
const ymdRegex = /^\d{4}-\d{2}-\d{2}$/;

const reporteQuerySchema = z
  .object({
    periodo: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El período debe tener formato AAAA-MM (mes 01 a 12).')
      .optional(),
    desde: z.string().regex(ymdRegex, 'La fecha desde debe tener formato AAAA-MM-DD.').optional(),
    hasta: z.string().regex(ymdRegex, 'La fecha hasta debe tener formato AAAA-MM-DD.').optional(),
    idSucursal: z.coerce.number().int().positive('La sucursal indicada no es válida.').optional(),
  })
  .refine(
    (q) => q.periodo !== undefined || (q.desde !== undefined && q.hasta !== undefined),
    { message: 'Debés indicar periodo (AAAA-MM) o un rango desde/hasta (AAAA-MM-DD).' },
  );

function resolveReporteRange(q: { periodo?: string; desde?: string; hasta?: string }) {
  if (q.desde && q.hasta) {
    if (q.desde > q.hasta) {
      throw new HttpError(
        400,
        'RANGO_FECHAS_INVALIDO',
        'La fecha "desde" no puede ser posterior a la fecha "hasta".',
      );
    }
    const today = getArgentinaDateIso();
    if (q.hasta > today) {
      throw new HttpError(
        400,
        'PERIODO_FUTURO',
        'No se pueden generar reportes para fechas futuras.',
        { fechaSolicitada: q.hasta, fechaActual: today },
      );
    }
    const start = getArgentinaDayStartUtc(q.desde);
    const endExclusive = new Date(getArgentinaDayEndUtc(q.hasta).getTime() + 1);
    const periodos = getPeriodosInRange(q.desde, q.hasta);
    return {
      mode: 'RANGE' as const,
      periodo: `${q.desde} a ${q.hasta}`,
      desde: q.desde,
      hasta: q.hasta,
      start,
      endExclusive,
      periodos,
    };
  }

  const periodo = q.periodo!;
  const currentPeriodo = getArgentinaPeriodo();
  if (periodo > currentPeriodo) {
    throw new HttpError(
      400,
      'PERIODO_FUTURO',
      'No se pueden generar reportes para períodos futuros.',
      { periodoSolicitado: periodo, periodoActual: currentPeriodo },
    );
  }
  const { start, endExclusive } = getArgentinaMonthRangeUtc(periodo);
  return {
    mode: 'PERIODO' as const,
    periodo,
    desde: null,
    hasta: null,
    start,
    endExclusive,
    periodos: [periodo],
  };
}

export const sucursalReportesRouter = Router();

// CU-07: Reporte mensual o por rango de fechas por sucursal
sucursalReportesRouter.get('/:idSucursal/reportes/mensual', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const query = reporteQuerySchema.parse(req.query);
  const range = resolveReporteRange(query);
  await assertSucursalAccess(req.auth!, idSucursal);

  const actualAgg = await aggregateRange([idSucursal], range);
  const actual = summarizeBranchMetrics(actualAgg.bySucursal.get(idSucursal) ?? emptyMetrics());

  let comparativoMesAnterior: {
    periodoAnterior: string;
    totalFacturadoAnterior: number;
    rentabilidadNetaAnterior: number;
    variacionFacturadoPorcentaje: number | null;
  } | null = null;

  if (range.mode === 'PERIODO') {
    const periodoAnterior = getPreviousPeriodo(range.periodo);
    const anteriorAgg = await aggregatePeriodo([idSucursal], periodoAnterior);
    const anterior = summarizeBranchMetrics(
      anteriorAgg.bySucursal.get(idSucursal) ?? emptyMetrics(),
    );
    const variacionFacturadoPorcentaje = anterior._raw.totalFacturado.gt(0)
      ? Number(
          actual._raw.totalFacturado
            .minus(anterior._raw.totalFacturado)
            .div(anterior._raw.totalFacturado)
            .mul(100)
            .toDecimalPlaces(2),
        )
      : null;

    comparativoMesAnterior = {
      periodoAnterior,
      totalFacturadoAnterior: anterior.totalFacturado,
      rentabilidadNetaAnterior: anterior.rentabilidadNeta,
      variacionFacturadoPorcentaje,
    };
  }

  const productos = Array.from(actualAgg.byProducto.values()).map((p) => ({
    idProducto: p.idProducto,
    nombre: p.nombre,
    cantidadKg: Number(p.cantidadKg.toDecimalPlaces(3)),
    monto: Number(p.monto.toDecimalPlaces(2)),
    descuentoPromocion: Number(p.descuentoPromocion.toDecimalPlaces(2)),
  }));

  const topProductosPorCantidad = [...productos]
    .sort((a, b) => b.cantidadKg - a.cantidadKg || b.monto - a.monto)
    .slice(0, 5);

  const topProductosPorMonto = [...productos]
    .sort((a, b) => b.monto - a.monto || b.cantidadKg - a.cantidadKg)
    .slice(0, 5);

  res.status(200).json({
    idSucursal,
    periodo: range.periodo,
    desde: range.desde,
    hasta: range.hasta,
    cantidadVentas: actual.cantidadVentas,
    totalFacturado: actual.totalFacturado,
    totalDescuentosPromocion: actual.totalDescuentosPromocion,
    costoFifoTotal: actual.costoFifoTotal,
    gananciaBrutaFifo: actual.gananciaBrutaFifo,
    margenBrutoPorcentaje: actual.margenBrutoPorcentaje,
    totalMermas: actual.totalMermas,
    totalGastosFijos: actual.totalGastosFijos,
    gastosPorConcepto: actualAgg.gastosPorConcepto,
    rentabilidadNeta: actual.rentabilidadNeta,
    margenNetoPorcentaje: actual.margenNetoPorcentaje,
    topProductosPorCantidad,
    topProductosPorMonto,
    comparativoMesAnterior,
  });
});

export const adminReportesRouter = Router();

// CU-14, CU-20, CU-21, CU-22: Reporte consolidado multi-sucursal con filtro por sucursal y rango de fechas
adminReportesRouter.get(
  '/reportes/consolidado',
  requireAuth,
  requireRole('ADMINISTRADOR'),
  async (req, res) => {
    const query = reporteQuerySchema.parse(req.query);
    const range = resolveReporteRange(query);
    const { idOrganizacion } = req.auth!;

    const sucursalesActivas = await prisma.sucursal.findMany({
      where: {
        idOrganizacion,
        activa: true,
        ...(query.idSucursal ? { idSucursal: query.idSucursal } : {}),
      },
      select: { idSucursal: true, nombre: true },
      orderBy: { idSucursal: 'asc' },
    });

    if (query.idSucursal && sucursalesActivas.length === 0) {
      throw new HttpError(
        404,
        'SUCURSAL_NO_ENCONTRADA',
        'La sucursal indicada no existe o está inactiva en tu organización.',
      );
    }

    const ids = sucursalesActivas.map((s) => s.idSucursal);
    const nombreById = new Map(sucursalesActivas.map((s) => [s.idSucursal, s.nombre]));

    const { bySucursal, byProducto, gastosPorConcepto } = await aggregateRange(ids, range);

    let totalVentas = new Prisma.Decimal(0);
    let totalDescuentosPromocion = new Prisma.Decimal(0);
    let costoFifoTotal = new Prisma.Decimal(0);
    let gananciaBrutaTotal = new Prisma.Decimal(0);
    let totalGastos = new Prisma.Decimal(0);
    let totalMermas = new Prisma.Decimal(0);
    let rentabilidadNetaTotal = new Prisma.Decimal(0);

    const ventasPorSucursal = [];
    const gastosPorSucursal = [];
    const rentabilidadNetaPorSucursal = [];

    for (const s of sucursalesActivas) {
      const sum = summarizeBranchMetrics(bySucursal.get(s.idSucursal) ?? emptyMetrics());
      totalVentas = totalVentas.plus(sum._raw.totalFacturado);
      totalDescuentosPromocion = totalDescuentosPromocion.plus(sum._raw.totalDescuentosPromocion);
      costoFifoTotal = costoFifoTotal.plus(sum._raw.costoFifoTotal);
      gananciaBrutaTotal = gananciaBrutaTotal.plus(sum._raw.gananciaBrutaFifo);
      totalGastos = totalGastos.plus(sum._raw.totalGastosFijos);
      totalMermas = totalMermas.plus(sum._raw.totalMermas);
      rentabilidadNetaTotal = rentabilidadNetaTotal.plus(sum._raw.rentabilidadNeta);

      ventasPorSucursal.push({
        idSucursal: s.idSucursal,
        nombre: s.nombre,
        cantidadVentas: sum.cantidadVentas,
        totalVentas: sum.totalFacturado,
        totalDescuentosPromocion: sum.totalDescuentosPromocion,
      });

      gastosPorSucursal.push({
        idSucursal: s.idSucursal,
        nombre: s.nombre,
        totalGastos: sum.totalGastosFijos,
      });

      rentabilidadNetaPorSucursal.push({
        idSucursal: s.idSucursal,
        nombre: s.nombre,
        totalVentas: sum.totalFacturado,
        costoFifoTotal: sum.costoFifoTotal,
        gananciaBrutaFifo: sum.gananciaBrutaFifo,
        margenBrutoPorcentaje: sum.margenBrutoPorcentaje,
        totalMermas: sum.totalMermas,
        totalGastos: sum.totalGastosFijos,
        rentabilidadNeta: sum.rentabilidadNeta,
        margenNetoPorcentaje: sum.margenNetoPorcentaje,
        alertaNegativa: sum.rentabilidadNeta < 0,
      });
    }

    const margenBrutoPorcentaje = totalVentas.gt(0)
      ? Number(gananciaBrutaTotal.div(totalVentas).mul(100).toDecimalPlaces(2))
      : null;
    const margenNetoPorcentaje = totalVentas.gt(0)
      ? Number(rentabilidadNetaTotal.div(totalVentas).mul(100).toDecimalPlaces(2))
      : null;

    const productos = Array.from(byProducto.values()).map((p) => ({
      idProducto: p.idProducto,
      nombre: p.nombre,
      cantidadKg: Number(p.cantidadKg.toDecimalPlaces(3)),
      monto: Number(p.monto.toDecimalPlaces(2)),
      descuentoPromocion: Number(p.descuentoPromocion.toDecimalPlaces(2)),
      desgloseSucursales: Array.from(p.porSucursal.entries()).map(([idSucursal, vals]) => ({
        idSucursal,
        nombre: nombreById.get(idSucursal) ?? `Sucursal ${idSucursal}`,
        cantidadKg: Number(vals.cantidadKg.toDecimalPlaces(3)),
        monto: Number(vals.monto.toDecimalPlaces(2)),
      })),
    }));

    const topProductosPorCantidad = [...productos]
      .sort((a, b) => b.cantidadKg - a.cantidadKg || b.monto - a.monto)
      .slice(0, 5);

    const topProductosPorMonto = [...productos]
      .sort((a, b) => b.monto - a.monto || b.cantidadKg - a.cantidadKg)
      .slice(0, 5);

    res.status(200).json({
      periodo: range.periodo,
      desde: range.desde,
      hasta: range.hasta,
      ventasPorSucursal,
      totalVentas: Number(totalVentas.toDecimalPlaces(2)),
      totalDescuentosPromocion: Number(totalDescuentosPromocion.toDecimalPlaces(2)),
      costoFifoTotal: Number(costoFifoTotal.toDecimalPlaces(2)),
      gananciaBrutaTotal: Number(gananciaBrutaTotal.toDecimalPlaces(2)),
      margenBrutoPorcentaje,
      topProductosPorCantidad,
      topProductosPorMonto,
      gastosPorSucursal,
      gastosPorConcepto,
      totalGastos: Number(totalGastos.toDecimalPlaces(2)),
      totalMermas: Number(totalMermas.toDecimalPlaces(2)),
      rentabilidadNetaPorSucursal,
      rentabilidadNetaTotal: Number(rentabilidadNetaTotal.toDecimalPlaces(2)),
      margenNetoPorcentaje,
    });
  },
);
