import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { KAFKA_TOPICS, publishDomainEvent } from '../kafka/producer';
import { getArgentinaDayEndUtc, getArgentinaDayStartUtc } from '../lib/dates';
import { HttpError } from '../lib/errors';
import { assertSucursalAccess, requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const positiveIdSchema = z.coerce.number().int().positive('El ID indicado no es válido.');

const ventaItemSchema = z.object({
  idProducto: z.number().int().positive('Debés indicar un producto válido.'),
  formato: z.enum(['BOLSA', 'KG']),
  cantidad: z.number().positive('La cantidad debe ser mayor a cero.'),
  subtotalManual: z
    .number()
    .positive('El subtotal manual debe ser mayor a cero.')
    .optional(),
  terminarBolsa: z.boolean().optional(),
  motivoCierreBolsa: z
    .string()
    .trim()
    .min(3, 'El motivo de cierre de bolsa debe tener al menos 3 caracteres.')
    .max(255)
    .optional(),
});

const createVentaSchema = z.object({
  metodoPago: z.enum(['EFECTIVO', 'TRANSFERENCIA', 'DEBITO', 'CREDITO']).default('EFECTIVO'),
  items: z.array(ventaItemSchema).min(1, 'Agregá al menos un producto a la venta.'),
});

const anularVentaSchema = z.object({
  motivo: z
    .string()
    .trim()
    .min(3, 'El motivo de anulación es obligatorio (mín. 3 caracteres).')
    .max(255),
});

const editVentaSchema = z
  .object({
    metodoPago: z.enum(['EFECTIVO', 'TRANSFERENCIA', 'DEBITO', 'CREDITO']).optional(),
    totalManual: z.number().positive('El total debe ser mayor a cero.').optional(),
    motivo: z
      .string()
      .trim()
      .min(3, 'El motivo de edición es obligatorio (mín. 3 caracteres).')
      .max(255),
  })
  .refine((d) => d.metodoPago !== undefined || d.totalManual !== undefined, {
    message: 'Debés modificar el método de pago o el total de la venta.',
  });

const listVentasQuerySchema = z.object({
  desde: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (usar AAAA-MM-DD).')
    .optional(),
  hasta: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (usar AAAA-MM-DD).')
    .optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

interface LockedStockRow {
  idSucursal: number;
  idProducto: number;
  cantidadDisponibleKg: Prisma.Decimal | string;
  precioVentaBolsa: Prisma.Decimal | string | null;
  precioVentaKg: Prisma.Decimal | string | null;
  promocionPorcentaje: Prisma.Decimal | string | null;
  activo: number | boolean;
  nombre: string;
  pesoBolsaKg: Prisma.Decimal | string;
}

interface LockedLoteRow {
  idLote: number;
  idProducto: number;
  cantidadRestanteKg: Prisma.Decimal | string;
  precioCompraKg: Prisma.Decimal | string;
}

interface WorkingStock {
  idProducto: number;
  nombre: string;
  pesoBolsaKg: Prisma.Decimal;
  cantidadDisponibleKg: Prisma.Decimal;
  precioVentaBolsa: Prisma.Decimal | null;
  precioVentaKg: Prisma.Decimal | null;
  promocionPorcentaje: Prisma.Decimal | null;
  activo: boolean;
  dirty: boolean;
}

interface WorkingLote {
  idLote: number;
  idProducto: number;
  cantidadRestanteKg: Prisma.Decimal;
  precioCompraKg: Prisma.Decimal;
  dirty: boolean;
}

function serializeVenta(v: {
  idVenta: number;
  idSucursal: number;
  fechaHora: Date;
  total: Prisma.Decimal;
  metodoPago: 'EFECTIVO' | 'TRANSFERENCIA' | 'DEBITO' | 'CREDITO';
  anulada: boolean;
  fechaAnulacion: Date | null;
  motivoAnulacion: string | null;
  usuario: { nombre: string };
  usuarioAnulacion?: { nombre: string } | null;
  detalles: {
    idProducto: number;
    formato: 'BOLSA' | 'KG';
    cantidad: Prisma.Decimal;
    kgDescontados: Prisma.Decimal;
    precioAplicado: Prisma.Decimal;
    descuentoPromocion: Prisma.Decimal;
    subtotal: Prisma.Decimal;
    producto: { nombre: string; pesoBolsaKg: Prisma.Decimal };
    consumos: { cantidadConsumidaKg: Prisma.Decimal; costoUnitarioKg: Prisma.Decimal }[];
  }[];
}) {
  let costoFifoTotal = new Prisma.Decimal(0);
  const items = v.detalles.map((d) => {
    for (const c of d.consumos) {
      costoFifoTotal = costoFifoTotal.plus(c.cantidadConsumidaKg.mul(c.costoUnitarioKg));
    }
    return {
      idProducto: d.idProducto,
      productoNombre: `${d.producto.nombre} (${Number(d.producto.pesoBolsaKg)} kg)`,
      formato: d.formato,
      cantidad: Number(d.cantidad),
      kgDescontados: Number(d.kgDescontados),
      precioAplicado: Number(d.precioAplicado),
      descuentoPromocion: Number(d.descuentoPromocion),
      subtotal: Number(d.subtotal),
    };
  });

  return {
    idVenta: v.idVenta,
    idSucursal: v.idSucursal,
    fechaHora: v.fechaHora.toISOString(),
    vendedorNombre: v.usuario.nombre,
    total: Number(v.total),
    metodoPago: v.metodoPago,
    anulada: v.anulada,
    fechaAnulacion: v.fechaAnulacion ? v.fechaAnulacion.toISOString() : null,
    motivoAnulacion: v.motivoAnulacion ?? null,
    usuarioAnulacionNombre: v.usuarioAnulacion?.nombre ?? null,
    costoFifoTotal: Number(costoFifoTotal.toDecimalPlaces(2)),
    items,
  };
}

export const ventasRouter = Router();

// CU-03: Registrar venta en transacción ACID con consumo FIFO estricto (exclusivo ENCARGADO)
ventasRouter.post('/', requireAuth, requireRole('ENCARGADO'), async (req, res) => {
  const { metodoPago, items } = createVentaSchema.parse(req.body);
  const auth = req.auth!;
  if (auth.idSucursal == null) {
    throw new HttpError(403, 'SIN_SUCURSAL', 'Tu cuenta no tiene una sucursal asignada.');
  }
  const idSucursal = auth.idSucursal;

  for (const item of items) {
    if (item.terminarBolsa && item.formato !== 'KG') {
      throw new HttpError(
        400,
        'TERMINAR_BOLSA_SOLO_KG',
        'La opción "Terminar bolsa" solo aplica a ventas en formato KG.',
      );
    }
  }

  // Orden ascendente de idProducto para bloquear filas de forma determinística y evitar deadlocks
  const uniqueProductIds = Array.from(new Set(items.map((i) => i.idProducto))).sort((a, b) => a - b);

  const resultado = await prisma.$transaction(async (tx) => {
    const vendedor = await tx.usuario.findUnique({
      where: { idUsuario: auth.idUsuario },
      select: { nombre: true },
    });

    const lockedStocks = await tx.$queryRaw<LockedStockRow[]>(Prisma.sql`
      SELECT
        s.id_sucursal AS idSucursal,
        s.id_producto AS idProducto,
        s.cantidad_disponible_kg AS cantidadDisponibleKg,
        s.precio_venta_bolsa AS precioVentaBolsa,
        s.precio_venta_kg AS precioVentaKg,
        s.promocion_porcentaje AS promocionPorcentaje,
        s.activo AS activo,
        p.nombre AS nombre,
        p.peso_bolsa_kg AS pesoBolsaKg
      FROM STOCK_SUCURSAL s
      INNER JOIN PRODUCTO p ON p.id_producto = s.id_producto
      WHERE s.id_sucursal = ${idSucursal}
        AND p.id_organizacion = ${auth.idOrganizacion}
        AND s.id_producto IN (${Prisma.join(uniqueProductIds)})
      ORDER BY s.id_producto ASC
      FOR UPDATE OF s
    `);

    const stockByProd = new Map<number, WorkingStock>();
    for (const row of lockedStocks) {
      stockByProd.set(Number(row.idProducto), {
        idProducto: Number(row.idProducto),
        nombre: row.nombre,
        pesoBolsaKg: new Prisma.Decimal(row.pesoBolsaKg),
        cantidadDisponibleKg: new Prisma.Decimal(row.cantidadDisponibleKg),
        precioVentaBolsa: row.precioVentaBolsa != null ? new Prisma.Decimal(row.precioVentaBolsa) : null,
        precioVentaKg: row.precioVentaKg != null ? new Prisma.Decimal(row.precioVentaKg) : null,
        promocionPorcentaje:
          row.promocionPorcentaje != null ? new Prisma.Decimal(row.promocionPorcentaje) : null,
        activo: Boolean(row.activo),
        dirty: false,
      });
    }

    const lockedLotes = await tx.$queryRaw<LockedLoteRow[]>(Prisma.sql`
      SELECT
        id_lote AS idLote,
        id_producto AS idProducto,
        cantidad_restante_kg AS cantidadRestanteKg,
        precio_compra_kg AS precioCompraKg
      FROM LOTE
      WHERE id_sucursal = ${idSucursal}
        AND id_producto IN (${Prisma.join(uniqueProductIds)})
        AND cantidad_restante_kg > 0
      ORDER BY id_producto ASC, fecha_ingreso ASC, id_lote ASC
      FOR UPDATE
    `);

    const lotesByProd = new Map<number, WorkingLote[]>();
    for (const row of lockedLotes) {
      const idProd = Number(row.idProducto);
      const list = lotesByProd.get(idProd) ?? [];
      list.push({
        idLote: Number(row.idLote),
        idProducto: idProd,
        cantidadRestanteKg: new Prisma.Decimal(row.cantidadRestanteKg),
        precioCompraKg: new Prisma.Decimal(row.precioCompraKg),
        dirty: false,
      });
      lotesByProd.set(idProd, list);
    }

    let totalVenta = new Prisma.Decimal(0);
    let costoFifoTotal = new Prisma.Decimal(0);

    const preparedDetalles: {
      idProducto: number;
      productoNombre: string;
      formato: 'BOLSA' | 'KG';
      cantidad: Prisma.Decimal;
      kgDescontados: Prisma.Decimal;
      precioAplicado: Prisma.Decimal;
      descuentoPromocion: Prisma.Decimal;
      subtotal: Prisma.Decimal;
      consumos: {
        idLote: number;
        cantidadConsumidaKg: Prisma.Decimal;
        costoUnitarioKg: Prisma.Decimal;
      }[];
    }[] = [];

    const pendingAjustes: {
      idProducto: number;
      productoNombre: string;
      idLote: number;
      cantidadKg: Prisma.Decimal;
      stockVirtualKg: Prisma.Decimal;
      stockFisicoKg: Prisma.Decimal;
      costoMerma: Prisma.Decimal;
      motivo: string;
    }[] = [];

    for (const item of items) {
      const stock = stockByProd.get(item.idProducto);
      if (!stock || !stock.activo) {
        throw new HttpError(
          404,
          'PRODUCTO_NO_DISPONIBLE',
          'Uno de los productos no existe o está inactivo en tu sucursal.',
          { idProducto: item.idProducto },
        );
      }

      const precioBase =
        item.formato === 'BOLSA' ? stock.precioVentaBolsa : stock.precioVentaKg;
      if (precioBase == null) {
        throw new HttpError(
          409,
          'PRECIO_NO_CONFIGURADO',
          `${stock.nombre} no tiene precio configurado para formato ${item.formato}.`,
          { idProducto: item.idProducto, formato: item.formato },
        );
      }

      const cantidadDec = new Prisma.Decimal(item.cantidad).toDecimalPlaces(3);
      const kgDescontados =
        item.formato === 'BOLSA'
          ? cantidadDec.mul(stock.pesoBolsaKg).toDecimalPlaces(3)
          : cantidadDec;

      if (stock.cantidadDisponibleKg.lt(kgDescontados)) {
        throw new HttpError(
          409,
          'STOCK_INSUFICIENTE',
          `Stock insuficiente para ${stock.nombre}.`,
          {
            idProducto: item.idProducto,
            disponibleKg: Number(stock.cantidadDisponibleKg),
            solicitadoKg: Number(kgDescontados),
          },
        );
      }

      const promo = stock.promocionPorcentaje ?? new Prisma.Decimal(0);
      const factor = new Prisma.Decimal(1).minus(promo.div(100));
      const precioConPromo = precioBase.mul(factor).toDecimalPlaces(2);
      const subtotalLista = precioBase.mul(cantidadDec).toDecimalPlaces(2);
      const subtotalCalculado = precioConPromo.mul(cantidadDec).toDecimalPlaces(2);
      const subtotalFinal =
        item.subtotalManual !== undefined
          ? new Prisma.Decimal(item.subtotalManual).toDecimalPlaces(2)
          : subtotalCalculado;
      const precioAplicado = subtotalFinal.div(cantidadDec).toDecimalPlaces(2);
      const descuentoRaw = subtotalLista.minus(subtotalFinal).toDecimalPlaces(2);
      const descuentoPromocion = descuentoRaw.gt(0) ? descuentoRaw : new Prisma.Decimal(0);

      // Consumo estricto FIFO sobre lotes bloqueados
      let porDescontar = kgDescontados;
      const prodLotes = lotesByProd.get(item.idProducto) ?? [];
      const consumos: {
        idLote: number;
        cantidadConsumidaKg: Prisma.Decimal;
        costoUnitarioKg: Prisma.Decimal;
      }[] = [];

      for (const lote of prodLotes) {
        if (porDescontar.lte(0)) break;
        if (lote.cantidadRestanteKg.lte(0)) continue;

        const usado = Prisma.Decimal.min(lote.cantidadRestanteKg, porDescontar).toDecimalPlaces(3);
        lote.cantidadRestanteKg = lote.cantidadRestanteKg.minus(usado).toDecimalPlaces(3);
        lote.dirty = true;
        porDescontar = porDescontar.minus(usado).toDecimalPlaces(3);

        consumos.push({
          idLote: lote.idLote,
          cantidadConsumidaKg: usado,
          costoUnitarioKg: lote.precioCompraKg,
        });
        costoFifoTotal = costoFifoTotal.plus(usado.mul(lote.precioCompraKg));
      }

      if (porDescontar.gt(0)) {
        throw new HttpError(
          409,
          'STOCK_INSUFICIENTE',
          `Los lotes activos de ${stock.nombre} no cubren la cantidad solicitada.`,
          {
            idProducto: item.idProducto,
            faltanteKg: Number(porDescontar),
          },
        );
      }

      stock.cantidadDisponibleKg = stock.cantidadDisponibleKg.minus(kgDescontados).toDecimalPlaces(3);
      stock.dirty = true;

      // Toggle "Terminar bolsa" (CU-24 integrado en venta por KG)
      if (item.formato === 'KG' && item.terminarBolsa) {
        const loteAbierto = prodLotes.find((l) => l.cantidadRestanteKg.gt(0));
        if (loteAbierto) {
          const rem = loteAbierto.cantidadRestanteKg.mod(stock.pesoBolsaKg).toDecimalPlaces(3);
          const mermaKg = rem.gt(0)
            ? rem
            : Prisma.Decimal.min(loteAbierto.cantidadRestanteKg, stock.pesoBolsaKg).toDecimalPlaces(3);

          if (mermaKg.gt(0)) {
            const stockAntesMerma = stock.cantidadDisponibleKg;
            loteAbierto.cantidadRestanteKg = loteAbierto.cantidadRestanteKg
              .minus(mermaKg)
              .toDecimalPlaces(3);
            loteAbierto.dirty = true;
            stock.cantidadDisponibleKg = Prisma.Decimal.max(
              new Prisma.Decimal(0),
              stock.cantidadDisponibleKg.minus(mermaKg),
            ).toDecimalPlaces(3);
            pendingAjustes.push({
              idProducto: item.idProducto,
              productoNombre: stock.nombre,
              idLote: loteAbierto.idLote,
              cantidadKg: mermaKg,
              stockVirtualKg: stockAntesMerma,
              stockFisicoKg: stock.cantidadDisponibleKg,
              costoMerma: mermaKg.mul(loteAbierto.precioCompraKg).toDecimalPlaces(2),
              motivo: item.motivoCierreBolsa?.trim() || 'Cierre físico de bolsa al vender',
            });
          }
        }
      }

      totalVenta = totalVenta.plus(subtotalFinal).toDecimalPlaces(2);
      preparedDetalles.push({
        idProducto: item.idProducto,
        productoNombre: `${stock.nombre} (${Number(stock.pesoBolsaKg)} kg)`,
        formato: item.formato,
        cantidad: cantidadDec,
        kgDescontados,
        precioAplicado,
        descuentoPromocion,
        subtotal: subtotalFinal,
        consumos,
      });
    }

    const venta = await tx.venta.create({
      data: {
        idSucursal,
        idUsuario: auth.idUsuario,
        total: totalVenta,
        metodoPago,
      },
    });

    for (const det of preparedDetalles) {
      const detalleRow = await tx.detalleVenta.create({
        data: {
          idVenta: venta.idVenta,
          idProducto: det.idProducto,
          formato: det.formato,
          cantidad: det.cantidad,
          kgDescontados: det.kgDescontados,
          precioAplicado: det.precioAplicado,
          descuentoPromocion: det.descuentoPromocion,
          subtotal: det.subtotal,
        },
      });

      await tx.consumoLote.createMany({
        data: det.consumos.map((c) => ({
          idDetalle: detalleRow.idDetalle,
          idLote: c.idLote,
          cantidadConsumidaKg: c.cantidadConsumidaKg,
          costoUnitarioKg: c.costoUnitarioKg,
        })),
      });
    }

    for (const lotes of lotesByProd.values()) {
      for (const lote of lotes) {
        if (!lote.dirty) continue;
        await tx.lote.update({
          where: { idLote: lote.idLote },
          data: { cantidadRestanteKg: lote.cantidadRestanteKg },
        });
      }
    }

    for (const stock of stockByProd.values()) {
      if (!stock.dirty) continue;
      await tx.stockSucursal.update({
        where: { idSucursal_idProducto: { idSucursal, idProducto: stock.idProducto } },
        data: { cantidadDisponibleKg: stock.cantidadDisponibleKg },
      });
    }

    const ajustesCreados = [];
    for (const aj of pendingAjustes) {
      const created = await tx.ajusteStock.create({
        data: {
          idSucursal,
          idProducto: aj.idProducto,
          idLote: aj.idLote,
          idUsuario: auth.idUsuario,
          tipo: 'MERMA_CIERRE_BOLSA',
          cantidadKg: aj.cantidadKg,
          stockVirtualKg: aj.stockVirtualKg,
          stockFisicoKg: aj.stockFisicoKg,
          diferenciaKg: aj.cantidadKg.negated(),
          motivo: aj.motivo,
        },
      });
      ajustesCreados.push({
        idAjuste: created.idAjuste,
        idSucursal: created.idSucursal,
        idProducto: created.idProducto,
        productoNombre: aj.productoNombre,
        idLote: created.idLote,
        usuarioNombre: vendedor?.nombre ?? '',
        tipo: created.tipo,
        cantidadKg: Number(created.cantidadKg),
        stockVirtualKg: Number(aj.stockVirtualKg),
        stockFisicoKg: Number(aj.stockFisicoKg),
        diferenciaKg: Number(aj.cantidadKg.negated()),
        costoMerma: Number(aj.costoMerma),
        impactoCosto: -Number(aj.costoMerma),
        motivo: created.motivo,
        fechaHora: created.fechaHora.toISOString(),
      });
    }

    return {
      idVenta: venta.idVenta,
      idSucursal: venta.idSucursal,
      fechaHora: venta.fechaHora.toISOString(),
      vendedorNombre: vendedor?.nombre ?? '',
      total: Number(venta.total),
      metodoPago: venta.metodoPago,
      anulada: venta.anulada,
      fechaAnulacion: null,
      motivoAnulacion: null,
      usuarioAnulacionNombre: null,
      costoFifoTotal: Number(costoFifoTotal.toDecimalPlaces(2)),
      items: preparedDetalles.map((d) => ({
        idProducto: d.idProducto,
        productoNombre: d.productoNombre,
        formato: d.formato,
        cantidad: Number(d.cantidad),
        kgDescontados: Number(d.kgDescontados),
        precioAplicado: Number(d.precioAplicado),
        descuentoPromocion: Number(d.descuentoPromocion),
        subtotal: Number(d.subtotal),
      })),
      ajustes: ajustesCreados,
    };
  });

  await publishDomainEvent({
    topic: KAFKA_TOPICS.VENTA_REGISTRADA,
    idOrganizacion: auth.idOrganizacion,
    idSucursal,
    payload: {
      idVenta: resultado.idVenta,
      total: resultado.total,
      costoFifoTotal: resultado.costoFifoTotal,
      items: resultado.items.map((it) => ({
        idProducto: it.idProducto,
        kgDescontados: it.kgDescontados,
        subtotal: it.subtotal,
      })),
    },
  });

  for (const ajuste of resultado.ajustes) {
    await publishDomainEvent({
      topic: KAFKA_TOPICS.STOCK_AJUSTADO,
      idOrganizacion: auth.idOrganizacion,
      idSucursal,
      payload: {
        idAjuste: ajuste.idAjuste,
        idProducto: ajuste.idProducto,
        idLote: ajuste.idLote,
        tipo: ajuste.tipo,
        cantidadKg: ajuste.cantidadKg,
      },
    });
  }

  res.status(201).json(resultado);
});

export const sucursalVentasRouter = Router();

// CU-25: Consultar historial de ventas de una sucursal
sucursalVentasRouter.get('/:idSucursal/ventas', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { desde, hasta, page, limit } = listVentasQuerySchema.parse(req.query);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const fechaFilter: Prisma.DateTimeFilter = {};
  if (desde) fechaFilter.gte = getArgentinaDayStartUtc(desde);
  if (hasta) fechaFilter.lte = getArgentinaDayEndUtc(hasta);

  const where: Prisma.VentaWhereInput = {
    idSucursal,
    sucursal: { idOrganizacion: auth.idOrganizacion },
    ...(desde || hasta ? { fechaHora: fechaFilter } : {}),
  };

  const [total, ventas] = await Promise.all([
    prisma.venta.count({ where }),
    prisma.venta.findMany({
      where,
      include: {
        usuario: { select: { nombre: true } },
        usuarioAnulacion: { select: { nombre: true } },
        detalles: {
          include: {
            producto: { select: { nombre: true, pesoBolsaKg: true } },
            consumos: { select: { cantidadConsumidaKg: true, costoUnitarioKg: true } },
          },
          orderBy: { idDetalle: 'asc' },
        },
      },
      orderBy: [{ fechaHora: 'desc' }, { idVenta: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  res.status(200).json({
    data: ventas.map(serializeVenta),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

// CU-25: Detalle de una venta específica
sucursalVentasRouter.get('/:idSucursal/ventas/:idVenta', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idVenta = positiveIdSchema.parse(req.params.idVenta);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const venta = await prisma.venta.findFirst({
    where: {
      idVenta,
      idSucursal,
      sucursal: { idOrganizacion: auth.idOrganizacion },
    },
    include: {
      usuario: { select: { nombre: true } },
      usuarioAnulacion: { select: { nombre: true } },
      detalles: {
        include: {
          producto: { select: { nombre: true, pesoBolsaKg: true } },
          consumos: { select: { cantidadConsumidaKg: true, costoUnitarioKg: true } },
        },
        orderBy: { idDetalle: 'asc' },
      },
    },
  });

  if (!venta) {
    throw new HttpError(404, 'VENTA_NO_ENCONTRADA', 'La venta indicada no existe en esta sucursal.');
  }

  res.status(200).json(serializeVenta(venta));
});

// Anulación de venta en transacción ACID (restaura lotes FIFO y stock sucursal con motivo obligatorio)
sucursalVentasRouter.post('/:idSucursal/ventas/:idVenta/anular', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idVenta = positiveIdSchema.parse(req.params.idVenta);
  const { motivo } = anularVentaSchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const anulada = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      { idVenta: number; anulada: number | boolean; total: Prisma.Decimal | string; metodoPago: string }[]
    >(Prisma.sql`
      SELECT v.id_venta AS idVenta, v.anulada AS anulada, v.total AS total, v.metodo_pago AS metodoPago
      FROM VENTA v
      INNER JOIN SUCURSAL s ON s.id_sucursal = v.id_sucursal
      WHERE v.id_venta = ${idVenta}
        AND v.id_sucursal = ${idSucursal}
        AND s.id_organizacion = ${auth.idOrganizacion}
      FOR UPDATE
    `);

    if (locked.length === 0) {
      throw new HttpError(404, 'VENTA_NO_ENCONTRADA', 'La venta indicada no existe en esta sucursal.');
    }
    if (Boolean(locked[0]!.anulada)) {
      throw new HttpError(409, 'VENTA_YA_ANULADA', 'Esta venta ya fue anulada previamente.');
    }

    const detalles = await tx.detalleVenta.findMany({
      where: { idVenta },
      include: {
        consumos: { select: { idLote: true, cantidadConsumidaKg: true } },
      },
    });

    const restoreByLote = new Map<number, Prisma.Decimal>();
    const restoreByProducto = new Map<number, Prisma.Decimal>();
    for (const det of detalles) {
      for (const c of det.consumos) {
        restoreByLote.set(
          c.idLote,
          (restoreByLote.get(c.idLote) ?? new Prisma.Decimal(0)).plus(c.cantidadConsumidaKg),
        );
        restoreByProducto.set(
          det.idProducto,
          (restoreByProducto.get(det.idProducto) ?? new Prisma.Decimal(0)).plus(
            c.cantidadConsumidaKg,
          ),
        );
      }
    }

    for (const [idLote, kg] of restoreByLote.entries()) {
      await tx.lote.update({
        where: { idLote },
        data: { cantidadRestanteKg: { increment: kg } },
      });
    }

    for (const [idProducto, kg] of restoreByProducto.entries()) {
      await tx.stockSucursal.update({
        where: { idSucursal_idProducto: { idSucursal, idProducto } },
        data: { cantidadDisponibleKg: { increment: kg } },
      });
    }

    const updated = await tx.venta.update({
      where: { idVenta },
      data: {
        anulada: true,
        fechaAnulacion: new Date(),
        motivoAnulacion: motivo,
        idUsuarioAnulacion: auth.idUsuario,
      },
      include: {
        usuario: { select: { nombre: true } },
        usuarioAnulacion: { select: { nombre: true } },
        detalles: {
          include: {
            producto: { select: { nombre: true, pesoBolsaKg: true } },
            consumos: { select: { cantidadConsumidaKg: true, costoUnitarioKg: true } },
          },
          orderBy: { idDetalle: 'asc' },
        },
      },
    });

    await tx.auditoriaVenta.create({
      data: {
        idSucursal,
        idVenta,
        idUsuario: auth.idUsuario,
        accion: 'ANULACION',
        motivo,
        resumenAnterior: `${locked[0]!.metodoPago} · $${Number(locked[0]!.total).toLocaleString('es-AR')}`,
        resumenNuevo: 'ANULADA',
      },
    });

    return updated;
  });

  res.status(200).json(serializeVenta(anulada));
});

// Edición auditable de venta (método de pago y/o total manual con motivo obligatorio)
sucursalVentasRouter.patch('/:idSucursal/ventas/:idVenta', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idVenta = positiveIdSchema.parse(req.params.idVenta);
  const { metodoPago, totalManual, motivo } = editVentaSchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const editada = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      { idVenta: number; anulada: number | boolean; total: Prisma.Decimal | string; metodoPago: string }[]
    >(Prisma.sql`
      SELECT v.id_venta AS idVenta, v.anulada AS anulada, v.total AS total, v.metodo_pago AS metodoPago
      FROM VENTA v
      INNER JOIN SUCURSAL s ON s.id_sucursal = v.id_sucursal
      WHERE v.id_venta = ${idVenta}
        AND v.id_sucursal = ${idSucursal}
        AND s.id_organizacion = ${auth.idOrganizacion}
      FOR UPDATE
    `);

    if (locked.length === 0) {
      throw new HttpError(404, 'VENTA_NO_ENCONTRADA', 'La venta indicada no existe en esta sucursal.');
    }
    if (Boolean(locked[0]!.anulada)) {
      throw new HttpError(409, 'VENTA_ANULADA_NO_EDITABLE', 'No se puede editar una venta anulada.');
    }

    const oldTotal = new Prisma.Decimal(locked[0]!.total);
    const newTotal =
      totalManual !== undefined ? new Prisma.Decimal(totalManual).toDecimalPlaces(2) : oldTotal;
    const newMetodo = (metodoPago ?? locked[0]!.metodoPago) as
      | 'EFECTIVO'
      | 'TRANSFERENCIA'
      | 'DEBITO'
      | 'CREDITO';

    if (totalManual !== undefined && !newTotal.equals(oldTotal)) {
      const primerDetalle = await tx.detalleVenta.findFirst({
        where: { idVenta },
        orderBy: { idDetalle: 'asc' },
      });
      if (primerDetalle) {
        const delta = newTotal.minus(oldTotal);
        await tx.detalleVenta.update({
          where: { idDetalle: primerDetalle.idDetalle },
          data: {
            subtotal: Prisma.Decimal.max(
              new Prisma.Decimal(0.01),
              primerDetalle.subtotal.plus(delta).toDecimalPlaces(2),
            ),
          },
        });
      }
    }

    const updated = await tx.venta.update({
      where: { idVenta },
      data: {
        metodoPago: newMetodo,
        total: newTotal,
      },
      include: {
        usuario: { select: { nombre: true } },
        usuarioAnulacion: { select: { nombre: true } },
        detalles: {
          include: {
            producto: { select: { nombre: true, pesoBolsaKg: true } },
            consumos: { select: { cantidadConsumidaKg: true, costoUnitarioKg: true } },
          },
          orderBy: { idDetalle: 'asc' },
        },
      },
    });

    await tx.auditoriaVenta.create({
      data: {
        idSucursal,
        idVenta,
        idUsuario: auth.idUsuario,
        accion: 'EDICION',
        motivo,
        resumenAnterior: `${locked[0]!.metodoPago} · $${Number(oldTotal).toLocaleString('es-AR')}`,
        resumenNuevo: `${newMetodo} · $${Number(newTotal).toLocaleString('es-AR')}`,
      },
    });

    return updated;
  });

  res.status(200).json(serializeVenta(editada));
});

// Log auditable de ediciones y anulaciones de ventas por sucursal
sucursalVentasRouter.get('/:idSucursal/auditoria-ventas', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const rows = await prisma.auditoriaVenta.findMany({
    where: {
      idSucursal,
      sucursal: { idOrganizacion: auth.idOrganizacion },
    },
    include: {
      usuario: { select: { nombre: true } },
    },
    orderBy: [{ fechaHora: 'desc' }, { idAuditoria: 'desc' }],
    take: 150,
  });

  res.status(200).json(
    rows.map((r) => ({
      idAuditoria: r.idAuditoria,
      idSucursal: r.idSucursal,
      idVenta: r.idVenta,
      usuarioNombre: r.usuario.nombre,
      accion: r.accion,
      motivo: r.motivo,
      resumenAnterior: r.resumenAnterior,
      resumenNuevo: r.resumenNuevo,
      fechaHora: r.fechaHora.toISOString(),
    })),
  );
});
