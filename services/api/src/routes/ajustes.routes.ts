import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { KAFKA_TOPICS, publishDomainEvent } from '../kafka/producer';
import { HttpError } from '../lib/errors';
import { assertSucursalAccess, requireAuth } from '../middlewares/auth';
import { prisma } from '../prisma';

const positiveIdSchema = z.coerce.number().int().positive('El ID indicado no es válido.');

const createAjusteSchema = z.object({
  idProducto: z.number().int().positive('Debés indicar un producto válido.'),
  tipo: z.enum(['MERMA_CIERRE_BOLSA', 'AJUSTE_MANUAL']),
  cantidadKg: z.number().positive('La cantidad a ajustar debe ser mayor a cero.'),
  motivo: z.string().trim().min(1, 'El motivo es obligatorio.').max(255),
});

interface LockedAjusteStockRow {
  cantidadDisponibleKg: Prisma.Decimal | string;
  nombre: string;
}

interface LockedOldestLoteRow {
  idLote: number;
  cantidadRestanteKg: Prisma.Decimal | string;
  precioCompraKg: Prisma.Decimal | string;
}

export const ajustesRouter = Router();

// CU-24: Sugerir remanente de bolsa abierta del lote FIFO más antiguo
ajustesRouter.get(
  '/:idSucursal/stock/:idProducto/remanente-bolsa',
  requireAuth,
  async (req, res) => {
    const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
    const idProducto = positiveIdSchema.parse(req.params.idProducto);
    const auth = req.auth!;
    await assertSucursalAccess(auth, idSucursal);

    const stock = await prisma.stockSucursal.findFirst({
      where: {
        idSucursal,
        idProducto,
        producto: { idOrganizacion: auth.idOrganizacion },
      },
      include: { producto: { select: { pesoBolsaKg: true } } },
    });

    const oldest = await prisma.lote.findFirst({
      where: {
        idSucursal,
        idProducto,
        cantidadRestanteKg: { gt: 0 },
        producto: { idOrganizacion: auth.idOrganizacion },
      },
      orderBy: [{ fechaIngreso: 'asc' }, { idLote: 'asc' }],
      select: { idLote: true, cantidadRestanteKg: true },
    });

    if (!stock || !oldest) {
      throw new HttpError(
        404,
        'SIN_LOTE_ACTIVO',
        'El producto no tiene lotes activos con saldo disponible para cerrar bolsa.',
      );
    }

    const rem = oldest.cantidadRestanteKg.mod(stock.producto.pesoBolsaKg).toDecimalPlaces(3);
    const cantidadSugeridaKg = rem.gt(0)
      ? rem
      : Prisma.Decimal.min(oldest.cantidadRestanteKg, stock.producto.pesoBolsaKg).toDecimalPlaces(3);

    res.status(200).json({
      idLote: oldest.idLote,
      cantidadRestanteLoteKg: Number(oldest.cantidadRestanteKg),
      cantidadSugeridaKg: Number(cantidadSugeridaKg),
    });
  },
);

// CU-24: Registrar ajuste / merma de stock en transacción ACID con bloqueo FIFO
ajustesRouter.post('/:idSucursal/ajustes', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { idProducto, tipo, cantidadKg, motivo } = createAjusteSchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const cantidadDec = new Prisma.Decimal(cantidadKg).toDecimalPlaces(3);

  const ajuste = await prisma.$transaction(async (tx) => {
    const [stockRow] = await tx.$queryRaw<LockedAjusteStockRow[]>(Prisma.sql`
      SELECT
        s.cantidad_disponible_kg AS cantidadDisponibleKg,
        p.nombre AS nombre
      FROM STOCK_SUCURSAL s
      INNER JOIN PRODUCTO p ON p.id_producto = s.id_producto
      WHERE s.id_sucursal = ${idSucursal}
        AND s.id_producto = ${idProducto}
        AND p.id_organizacion = ${auth.idOrganizacion}
      FOR UPDATE OF s
    `);

    const [loteRow] = await tx.$queryRaw<LockedOldestLoteRow[]>(Prisma.sql`
      SELECT
        id_lote AS idLote,
        cantidad_restante_kg AS cantidadRestanteKg,
        precio_compra_kg AS precioCompraKg
      FROM LOTE
      WHERE id_sucursal = ${idSucursal}
        AND id_producto = ${idProducto}
        AND cantidad_restante_kg > 0
      ORDER BY fecha_ingreso ASC, id_lote ASC
      LIMIT 1
      FOR UPDATE
    `);

    if (!stockRow || !loteRow) {
      throw new HttpError(
        404,
        'SIN_LOTE_ACTIVO',
        'No hay lotes activos con saldo disponible para ajustar.',
      );
    }

    const restanteLote = new Prisma.Decimal(loteRow.cantidadRestanteKg);
    if (cantidadDec.gt(restanteLote)) {
      throw new HttpError(
        409,
        'MERMA_SUPERA_LOTE',
        'La cantidad a descontar supera el saldo restante del lote FIFO más antiguo.',
        {
          idLote: Number(loteRow.idLote),
          cantidadRestanteLoteKg: Number(restanteLote),
          solicitadoKg: Number(cantidadDec),
        },
      );
    }

    const nuevaRestanteLote = restanteLote.minus(cantidadDec).toDecimalPlaces(3);
    const nuevaDisponible = Prisma.Decimal.max(
      new Prisma.Decimal(0),
      new Prisma.Decimal(stockRow.cantidadDisponibleKg).minus(cantidadDec),
    ).toDecimalPlaces(3);

    await tx.lote.update({
      where: { idLote: Number(loteRow.idLote) },
      data: { cantidadRestanteKg: nuevaRestanteLote },
    });

    await tx.stockSucursal.update({
      where: { idSucursal_idProducto: { idSucursal, idProducto } },
      data: { cantidadDisponibleKg: nuevaDisponible },
    });

    const creado = await tx.ajusteStock.create({
      data: {
        idSucursal,
        idProducto,
        idLote: Number(loteRow.idLote),
        idUsuario: auth.idUsuario,
        tipo,
        cantidadKg: cantidadDec,
        motivo,
      },
    });

    const precioCompraKg = new Prisma.Decimal(loteRow.precioCompraKg);
    return {
      idAjuste: creado.idAjuste,
      idSucursal: creado.idSucursal,
      idProducto: creado.idProducto,
      productoNombre: stockRow.nombre,
      idLote: creado.idLote,
      tipo: creado.tipo,
      cantidadKg: Number(creado.cantidadKg),
      costoMerma: Number(cantidadDec.mul(precioCompraKg).toDecimalPlaces(2)),
      motivo: creado.motivo,
      fechaHora: creado.fechaHora.toISOString(),
    };
  });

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

  res.status(201).json(ajuste);
});
