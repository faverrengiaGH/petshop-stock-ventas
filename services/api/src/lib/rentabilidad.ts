import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { getArgentinaMonthRangeUtc } from './dates';

export interface SucursalMetrics {
  cantidadVentas: number;
  totalFacturado: Prisma.Decimal;
  totalDescuentosPromocion: Prisma.Decimal;
  costoFifoTotal: Prisma.Decimal;
  totalMermas: Prisma.Decimal;
  totalGastosFijos: Prisma.Decimal;
}

export interface ProductAgg {
  idProducto: number;
  nombre: string;
  cantidadKg: Prisma.Decimal;
  monto: Prisma.Decimal;
  descuentoPromocion: Prisma.Decimal;
  porSucursal: Map<number, { cantidadKg: Prisma.Decimal; monto: Prisma.Decimal }>;
}

export function emptyMetrics(): SucursalMetrics {
  return {
    cantidadVentas: 0,
    totalFacturado: new Prisma.Decimal(0),
    totalDescuentosPromocion: new Prisma.Decimal(0),
    costoFifoTotal: new Prisma.Decimal(0),
    totalMermas: new Prisma.Decimal(0),
    totalGastosFijos: new Prisma.Decimal(0),
  };
}

export async function aggregatePeriodo(idSucursales: number[], periodo: string) {
  const bySucursal = new Map<number, SucursalMetrics>();
  for (const id of idSucursales) {
    bySucursal.set(id, emptyMetrics());
  }
  const byProducto = new Map<number, ProductAgg>();

  if (idSucursales.length === 0) {
    return { bySucursal, byProducto };
  }

  const { start, endExclusive } = getArgentinaMonthRangeUtc(periodo);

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
    // Solo faltantes/mermas suman a totalMermas; sobrantes de auditoría (diferenciaKg > 0) no son pérdida
    if (a.diferenciaKg == null || a.diferenciaKg.lt(0)) {
      m.totalMermas = m.totalMermas.plus(a.cantidadKg.mul(a.lote.precioCompraKg));
    }
  }

  for (const g of gastos) {
    const m = bySucursal.get(g.idSucursal);
    if (!m) continue;
    m.totalGastosFijos = m.totalGastosFijos.plus(g.monto);
  }

  return { bySucursal, byProducto };
}

export function summarizeBranchMetrics(m: SucursalMetrics) {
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
