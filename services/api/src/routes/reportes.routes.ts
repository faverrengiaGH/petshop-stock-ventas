import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/errors';
import { assertSucursalAccess, requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const positiveIdSchema = z.coerce.number().int().positive('El ID indicado no es válido.');

const periodoQuerySchema = z.object({
  periodo: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El período debe tener formato AAAA-MM (mes 01 a 12).'),
});

function assertPeriodoNoFuturo(periodo: string): void {
  const currentPeriodo = new Date().toISOString().slice(0, 7);
  if (periodo > currentPeriodo) {
    throw new HttpError(
      400,
      'PERIODO_FUTURO',
      'No se pueden generar reportes para períodos futuros.',
      { periodoSolicitado: periodo, periodoActual: currentPeriodo },
    );
  }
}

function getMonthRange(periodo: string): { start: Date; endExclusive: Date } {
  const [yearStr, monthStr] = periodo.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  return {
    start: new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0)),
    endExclusive: new Date(Date.UTC(year, month, 1, 0, 0, 0, 0)),
  };
}

function getPreviousPeriodo(periodo: string): string {
  const [yearStr, monthStr] = periodo.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (month === 1) return `${year - 1}-12`;
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

interface SucursalMetrics {
  cantidadVentas: number;
  totalFacturado: Prisma.Decimal;
  totalDescuentosPromocion: Prisma.Decimal;
  costoFifoTotal: Prisma.Decimal;
  totalMermas: Prisma.Decimal;
  totalGastosFijos: Prisma.Decimal;
}

interface ProductAgg {
  idProducto: number;
  nombre: string;
  cantidadKg: Prisma.Decimal;
  monto: Prisma.Decimal;
  descuentoPromocion: Prisma.Decimal;
  porSucursal: Map<number, { cantidadKg: Prisma.Decimal; monto: Prisma.Decimal }>;
}

function emptyMetrics(): SucursalMetrics {
  return {
    cantidadVentas: 0,
    totalFacturado: new Prisma.Decimal(0),
    totalDescuentosPromocion: new Prisma.Decimal(0),
    costoFifoTotal: new Prisma.Decimal(0),
    totalMermas: new Prisma.Decimal(0),
    totalGastosFijos: new Prisma.Decimal(0),
  };
}

async function aggregatePeriodo(idSucursales: number[], periodo: string) {
  const bySucursal = new Map<number, SucursalMetrics>();
  for (const id of idSucursales) {
    bySucursal.set(id, emptyMetrics());
  }
  const byProducto = new Map<number, ProductAgg>();

  if (idSucursales.length === 0) {
    return { bySucursal, byProducto };
  }

  const { start, endExclusive } = getMonthRange(periodo);

  const [ventas, ajustes, gastos] = await Promise.all([
    prisma.venta.findMany({
      where: {
        idSucursal: { in: idSucursales },
        fechaHora: { gte: start, lt: endExclusive },
      },
      include: {
        detalles: {
          include: {
            producto: { select: { idProducto: true, nombre: true, pesoBolsaKg: true } },
            consumos: { select: { cantidadConsumidaKg: true, costoUnitarioKg: true } },
          },
        },
      },
    }),
    prisma.ajusteStock.findMany({
      where: {
        idSucursal: { in: idSucursales },
        fechaHora: { gte: start, lt: endExclusive },
      },
      include: {
        lote: { select: { precioCompraKg: true } },
      },
    }),
    prisma.gastoFijo.findMany({
      where: {
        idSucursal: { in: idSucursales },
        periodo,
      },
    }),
  ]);

  for (const v of ventas) {
    const m = bySucursal.get(v.idSucursal);
    if (!m) continue;
    m.cantidadVentas += 1;
    m.totalFacturado = m.totalFacturado.plus(v.total);

    for (const d of v.detalles) {
      m.totalDescuentosPromocion = m.totalDescuentosPromocion.plus(d.descuentoPromocion);
      for (const c of d.consumos) {
        m.costoFifoTotal = m.costoFifoTotal.plus(c.cantidadConsumidaKg.mul(c.costoUnitarioKg));
      }

      let pAgg = byProducto.get(d.idProducto);
      if (!pAgg) {
        pAgg = {
          idProducto: d.idProducto,
          nombre: `${d.producto.nombre} (${Number(d.producto.pesoBolsaKg)} kg)`,
          cantidadKg: new Prisma.Decimal(0),
          monto: new Prisma.Decimal(0),
          descuentoPromocion: new Prisma.Decimal(0),
          porSucursal: new Map(),
        };
        byProducto.set(d.idProducto, pAgg);
      }

      pAgg.cantidadKg = pAgg.cantidadKg.plus(d.kgDescontados);
      pAgg.monto = pAgg.monto.plus(d.subtotal);
      pAgg.descuentoPromocion = pAgg.descuentoPromocion.plus(d.descuentoPromocion);

      const sucBreak = pAgg.porSucursal.get(v.idSucursal) ?? {
        cantidadKg: new Prisma.Decimal(0),
        monto: new Prisma.Decimal(0),
      };
      sucBreak.cantidadKg = sucBreak.cantidadKg.plus(d.kgDescontados);
      sucBreak.monto = sucBreak.monto.plus(d.subtotal);
      pAgg.porSucursal.set(v.idSucursal, sucBreak);
    }
  }

  for (const a of ajustes) {
    const m = bySucursal.get(a.idSucursal);
    if (!m) continue;
    m.totalMermas = m.totalMermas.plus(a.cantidadKg.mul(a.lote.precioCompraKg));
  }

  for (const g of gastos) {
    const m = bySucursal.get(g.idSucursal);
    if (!m) continue;
    m.totalGastosFijos = m.totalGastosFijos.plus(g.monto);
  }

  return { bySucursal, byProducto };
}

function summarizeBranchMetrics(m: SucursalMetrics) {
  const totalFacturado = m.totalFacturado.toDecimalPlaces(2);
  const totalDescuentosPromocion = m.totalDescuentosPromocion.toDecimalPlaces(2);
  const costoFifoTotal = m.costoFifoTotal.toDecimalPlaces(2);
  const gananciaBrutaFifo = totalFacturado.minus(costoFifoTotal).toDecimalPlaces(2);
  const totalMermas = m.totalMermas.toDecimalPlaces(2);
  const totalGastosFijos = m.totalGastosFijos.toDecimalPlaces(2);
  const rentabilidadNeta = gananciaBrutaFifo
    .minus(totalMermas)
    .minus(totalGastosFijos)
    .toDecimalPlaces(2);

  return {
    cantidadVentas: m.cantidadVentas,
    totalFacturado: Number(totalFacturado),
    totalDescuentosPromocion: Number(totalDescuentosPromocion),
    costoFifoTotal: Number(costoFifoTotal),
    gananciaBrutaFifo: Number(gananciaBrutaFifo),
    totalMermas: Number(totalMermas),
    totalGastosFijos: Number(totalGastosFijos),
    rentabilidadNeta: Number(rentabilidadNeta),
    _raw: {
      totalFacturado,
      totalDescuentosPromocion,
      costoFifoTotal,
      gananciaBrutaFifo,
      totalMermas,
      totalGastosFijos,
      rentabilidadNeta,
    },
  };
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
