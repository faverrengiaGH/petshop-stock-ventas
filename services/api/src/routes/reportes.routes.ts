import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { getArgentinaPeriodo, getPreviousPeriodo } from '../lib/dates';
import { HttpError } from '../lib/errors';
import { aggregatePeriodo, emptyMetrics, summarizeBranchMetrics } from '../lib/rentabilidad';
import { assertSucursalAccess, requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const positiveIdSchema = z.coerce.number().int().positive('El ID indicado no es válido.');

const periodoQuerySchema = z.object({
  periodo: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El período debe tener formato AAAA-MM (mes 01 a 12).'),
});

function assertPeriodoNoFuturo(periodo: string): void {
  const currentPeriodo = getArgentinaPeriodo();
  if (periodo > currentPeriodo) {
    throw new HttpError(
      400,
      'PERIODO_FUTURO',
      'No se pueden generar reportes para períodos futuros.',
      { periodoSolicitado: periodo, periodoActual: currentPeriodo },
    );
  }
}

export const sucursalReportesRouter = Router();

// CU-07: Reporte mensual por sucursal
sucursalReportesRouter.get('/:idSucursal/reportes/mensual', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { periodo } = periodoQuerySchema.parse(req.query);
  assertPeriodoNoFuturo(periodo);
  await assertSucursalAccess(req.auth!, idSucursal);

  const periodoAnterior = getPreviousPeriodo(periodo);

  const [actualAgg, anteriorAgg] = await Promise.all([
    aggregatePeriodo([idSucursal], periodo),
    aggregatePeriodo([idSucursal], periodoAnterior),
  ]);

  const actual = summarizeBranchMetrics(actualAgg.bySucursal.get(idSucursal) ?? emptyMetrics());
  const anterior = summarizeBranchMetrics(
    anteriorAgg.bySucursal.get(idSucursal) ?? emptyMetrics(),
  );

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

  const variacionFacturadoPorcentaje = anterior._raw.totalFacturado.gt(0)
    ? Number(
        actual._raw.totalFacturado
          .minus(anterior._raw.totalFacturado)
          .div(anterior._raw.totalFacturado)
          .mul(100)
          .toDecimalPlaces(2),
      )
    : null;

  res.status(200).json({
    idSucursal,
    periodo,
    cantidadVentas: actual.cantidadVentas,
    totalFacturado: actual.totalFacturado,
    totalDescuentosPromocion: actual.totalDescuentosPromocion,
    costoFifoTotal: actual.costoFifoTotal,
    gananciaBrutaFifo: actual.gananciaBrutaFifo,
    totalMermas: actual.totalMermas,
    totalGastosFijos: actual.totalGastosFijos,
    rentabilidadNeta: actual.rentabilidadNeta,
    topProductosPorCantidad,
    topProductosPorMonto,
    comparativoMesAnterior: {
      periodoAnterior,
      totalFacturadoAnterior: anterior.totalFacturado,
      rentabilidadNetaAnterior: anterior.rentabilidadNeta,
      variacionFacturadoPorcentaje,
    },
  });
});

export const adminReportesRouter = Router();

// CU-14, CU-20, CU-21, CU-22: Reporte consolidado multi-sucursal (exclusivo ADMINISTRADOR)
adminReportesRouter.get(
  '/reportes/consolidado',
  requireAuth,
  requireRole('ADMINISTRADOR'),
  async (req, res) => {
    const { periodo } = periodoQuerySchema.parse(req.query);
    assertPeriodoNoFuturo(periodo);
    const { idOrganizacion } = req.auth!;

    const sucursalesActivas = await prisma.sucursal.findMany({
      where: { idOrganizacion, activa: true },
      select: { idSucursal: true, nombre: true },
      orderBy: { idSucursal: 'asc' },
    });

    const ids = sucursalesActivas.map((s) => s.idSucursal);
    const nombreById = new Map(sucursalesActivas.map((s) => [s.idSucursal, s.nombre]));

    const { bySucursal, byProducto } = await aggregatePeriodo(ids, periodo);

    let totalVentas = new Prisma.Decimal(0);
    let totalDescuentosPromocion = new Prisma.Decimal(0);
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
        gananciaBrutaFifo: sum.gananciaBrutaFifo,
        totalMermas: sum.totalMermas,
        totalGastos: sum.totalGastosFijos,
        rentabilidadNeta: sum.rentabilidadNeta,
        alertaNegativa: sum.rentabilidadNeta < 0,
      });
    }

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
      periodo,
      ventasPorSucursal,
      totalVentas: Number(totalVentas.toDecimalPlaces(2)),
      totalDescuentosPromocion: Number(totalDescuentosPromocion.toDecimalPlaces(2)),
      topProductosPorCantidad,
      topProductosPorMonto,
      gastosPorSucursal,
      totalGastos: Number(totalGastos.toDecimalPlaces(2)),
      totalMermas: Number(totalMermas.toDecimalPlaces(2)),
      rentabilidadNetaPorSucursal,
      rentabilidadNetaTotal: Number(rentabilidadNetaTotal.toDecimalPlaces(2)),
    });
  },
);
