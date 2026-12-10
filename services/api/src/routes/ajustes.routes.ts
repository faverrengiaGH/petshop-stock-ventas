import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { KAFKA_TOPICS, publishDomainEvent } from '../kafka/producer';
import { getArgentinaDayEndUtc, getArgentinaDayStartUtc } from '../lib/dates';
import { HttpError } from '../lib/errors';
import { assertSucursalAccess, requireAuth } from '../middlewares/auth';
import { prisma } from '../prisma';

const positiveIdSchema = z.coerce.number().int().positive('El ID indicado no es válido.');

const motivoSchema = z
  .string()
  .trim()
  .min(3, 'El motivo es obligatorio (mín. 3 caracteres).')
  .max(255, 'El motivo no puede superar los 255 caracteres.');

const createAjusteSchema = z.discriminatedUnion('tipo', [
  z.object({
    idProducto: z.number().int().positive('Debés indicar un producto válido.'),
    tipo: z.literal('MERMA_CIERRE_BOLSA'),
    cantidadKg: z.number().positive('La cantidad a ajustar debe ser mayor a cero.'),
    motivo: motivoSchema,
    idLote: z.number().int().positive('El ID de lote indicado no es válido.').optional(),
  }),
  z.object({
    idProducto: z.number().int().positive('Debés indicar un producto válido.'),
    tipo: z.literal('AJUSTE_MANUAL'),
    cantidadKg: z.number().positive('La cantidad a ajustar debe ser mayor a cero.'),
    motivo: motivoSchema,
    idLote: z.number().int().positive('El ID de lote indicado no es válido.').optional(),
  }),
  z.object({
    idProducto: z.number().int().positive('Debés indicar un producto válido.'),
    tipo: z.literal('AUDITORIA_INVENTARIO'),
    stockFisicoKg: z.number().min(0, 'El stock físico no puede ser negativo.'),
    motivo: motivoSchema,
    idLote: z.number().int().positive('El ID de lote indicado no es válido.').optional(),
  }),
]);

const listAjustesQuerySchema = z.object({
  tipo: z.enum(['MERMA_CIERRE_BOLSA', 'AJUSTE_MANUAL', 'AUDITORIA_INVENTARIO']).optional(),
  idProducto: z.coerce.number().int().positive().optional(),
  desde: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (usar AAAA-MM-DD).')
    .optional(),
  hasta: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (usar AAAA-MM-DD).')
    .optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

interface LockedAjusteStockRow {
  cantidadDisponibleKg: Prisma.Decimal | string;
  nombre: string;
}

interface LockedLoteRow {
  idLote: number;
  cantidadRestanteKg: Prisma.Decimal | string;
  precioCompraKg: Prisma.Decimal | string;
}

function serializeAjuste(a: {
  idAjuste: number;
  idSucursal: number;
  idProducto: number;
  idLote: number;
  tipo: 'MERMA_CIERRE_BOLSA' | 'AJUSTE_MANUAL' | 'AUDITORIA_INVENTARIO';
  cantidadKg: Prisma.Decimal;
  stockVirtualKg: Prisma.Decimal | null;
  stockFisicoKg: Prisma.Decimal | null;
  diferenciaKg: Prisma.Decimal | null;
  motivo: string;
  fechaHora: Date;
  producto: { nombre: string };
  usuario: { nombre: string };
  lote: { precioCompraKg: Prisma.Decimal };
}) {
  const diffDec = a.diferenciaKg ?? a.cantidadKg.negated();
  const esSobrante = diffDec.gt(0);
  const valorAbs = a.cantidadKg.mul(a.lote.precioCompraKg).toDecimalPlaces(2);

  return {
    idAjuste: a.idAjuste,
    idSucursal: a.idSucursal,
    idProducto: a.idProducto,
    productoNombre: a.producto.nombre,
    idLote: a.idLote,
    usuarioNombre: a.usuario.nombre,
    tipo: a.tipo,
    cantidadKg: Number(a.cantidadKg),
    stockVirtualKg: a.stockVirtualKg != null ? Number(a.stockVirtualKg) : null,
    stockFisicoKg: a.stockFisicoKg != null ? Number(a.stockFisicoKg) : null,
    diferenciaKg: Number(diffDec),
    costoMerma: esSobrante ? 0 : Number(valorAbs),
    impactoCosto: esSobrante ? Number(valorAbs) : Number(valorAbs.negated()),
    motivo: a.motivo,
    fechaHora: a.fechaHora.toISOString(),
  };
}

export const ajustesRouter = Router();

// Historial auditable de ajustes, cierres de bolsa y recuentos físicos
ajustesRouter.get('/:idSucursal/ajustes', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { tipo, idProducto, desde, hasta, limit } = listAjustesQuerySchema.parse(req.query);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const fechaFilter: Prisma.DateTimeFilter = {};
  if (desde) fechaFilter.gte = getArgentinaDayStartUtc(desde);
  if (hasta) fechaFilter.lte = getArgentinaDayEndUtc(hasta);

  const ajustes = await prisma.ajusteStock.findMany({
    where: {
      idSucursal,
      sucursal: { idOrganizacion: auth.idOrganizacion },
      ...(tipo ? { tipo } : {}),
      ...(idProducto ? { idProducto } : {}),
      ...(desde || hasta ? { fechaHora: fechaFilter } : {}),
    },
    include: {
      producto: { select: { nombre: true } },
      usuario: { select: { nombre: true } },
      lote: { select: { precioCompraKg: true } },
    },
    orderBy: [{ fechaHora: 'desc' }, { idAjuste: 'desc' }],
    take: limit,
  });

  res.status(200).json(ajustes.map(serializeAjuste));
});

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

// CU-24 + Auditoría de Stock: Registrar merma, ajuste manual o recuento físico en transacción ACID
ajustesRouter.post('/:idSucursal/ajustes', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const input = createAjusteSchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const resultado = await prisma.$transaction(async (tx) => {
    const usuario = await tx.usuario.findUnique({
      where: { idUsuario: auth.idUsuario },
      select: { nombre: true },
    });
    const usuarioNombre = usuario?.nombre ?? '';

    const [stockRow] = await tx.$queryRaw<LockedAjusteStockRow[]>(Prisma.sql`
      SELECT
        s.cantidad_disponible_kg AS cantidadDisponibleKg,
        p.nombre AS nombre
      FROM STOCK_SUCURSAL s
      INNER JOIN PRODUCTO p ON p.id_producto = s.id_producto
      WHERE s.id_sucursal = ${idSucursal}
        AND s.id_producto = ${input.idProducto}
        AND p.id_organizacion = ${auth.idOrganizacion}
      FOR UPDATE OF s
    `);

    if (!stockRow) {
      throw new HttpError(
        404,
        'PRODUCTO_NO_ENCONTRADO',
        'El producto indicado no existe en el stock de esta sucursal.',
      );
    }

    const stockVirtual = new Prisma.Decimal(stockRow.cantidadDisponibleKg).toDecimalPlaces(3);

    if (input.tipo !== 'AUDITORIA_INVENTARIO') {
      const cantidadDec = new Prisma.Decimal(input.cantidadKg).toDecimalPlaces(3);
      const [loteRow] = input.idLote
        ? await tx.$queryRaw<LockedLoteRow[]>(Prisma.sql`
            SELECT
              id_lote AS idLote,
              cantidad_restante_kg AS cantidadRestanteKg,
              precio_compra_kg AS precioCompraKg
            FROM LOTE
            WHERE id_lote = ${input.idLote}
              AND id_sucursal = ${idSucursal}
              AND id_producto = ${input.idProducto}
            FOR UPDATE
          `)
        : await tx.$queryRaw<LockedLoteRow[]>(Prisma.sql`
            SELECT
              id_lote AS idLote,
              cantidad_restante_kg AS cantidadRestanteKg,
              precio_compra_kg AS precioCompraKg
            FROM LOTE
            WHERE id_sucursal = ${idSucursal}
              AND id_producto = ${input.idProducto}
              AND cantidad_restante_kg > 0
            ORDER BY fecha_ingreso ASC, id_lote ASC
            LIMIT 1
            FOR UPDATE
          `);

      if (!loteRow) {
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
          'La cantidad a descontar supera el saldo restante del lote seleccionado.',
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
        stockVirtual.minus(cantidadDec),
      ).toDecimalPlaces(3);

      await tx.lote.update({
        where: { idLote: Number(loteRow.idLote) },
        data: { cantidadRestanteKg: nuevaRestanteLote },
      });

      await tx.stockSucursal.update({
        where: { idSucursal_idProducto: { idSucursal, idProducto: input.idProducto } },
        data: { cantidadDisponibleKg: nuevaDisponible },
      });

      const creado = await tx.ajusteStock.create({
        data: {
          idSucursal,
          idProducto: input.idProducto,
          idLote: Number(loteRow.idLote),
          idUsuario: auth.idUsuario,
          tipo: input.tipo,
          cantidadKg: cantidadDec,
          stockVirtualKg: stockVirtual,
          stockFisicoKg: nuevaDisponible,
          diferenciaKg: cantidadDec.negated(),
          motivo: input.motivo,
        },
      });

      const precioCompraKg = new Prisma.Decimal(loteRow.precioCompraKg);
      const costoMerma = Number(cantidadDec.mul(precioCompraKg).toDecimalPlaces(2));
      const serialized = {
        idAjuste: creado.idAjuste,
        idSucursal: creado.idSucursal,
        idProducto: creado.idProducto,
        productoNombre: stockRow.nombre,
        idLote: creado.idLote,
        usuarioNombre,
        tipo: creado.tipo,
        cantidadKg: Number(creado.cantidadKg),
        stockVirtualKg: Number(stockVirtual),
        stockFisicoKg: Number(nuevaDisponible),
        diferenciaKg: Number(cantidadDec.negated()),
        costoMerma,
        impactoCosto: -costoMerma,
        motivo: creado.motivo,
        fechaHora: creado.fechaHora.toISOString(),
      };

      return { response: serialized, events: [serialized] };
    }

    // AUDITORIA_INVENTARIO: compara stock físico contra virtual y ajusta lote(s) + stock
    const stockFisico = new Prisma.Decimal(input.stockFisicoKg).toDecimalPlaces(3);
    const diff = stockFisico.minus(stockVirtual).toDecimalPlaces(3);

    if (diff.eq(0)) {
      throw new HttpError(
        400,
        'SIN_DIFERENCIA_STOCK',
        'El stock físico coincide con el stock virtual; no hay diferencia para ajustar.',
      );
    }

    if (diff.lt(0)) {
      // Faltante de inventario -> descuenta del lote elegido o por FIFO estricto
      const faltanteTotal = diff.abs();
      const lotesLocked = input.idLote
        ? await tx.$queryRaw<LockedLoteRow[]>(Prisma.sql`
            SELECT
              id_lote AS idLote,
              cantidad_restante_kg AS cantidadRestanteKg,
              precio_compra_kg AS precioCompraKg
            FROM LOTE
            WHERE id_lote = ${input.idLote}
              AND id_sucursal = ${idSucursal}
              AND id_producto = ${input.idProducto}
            FOR UPDATE
          `)
        : await tx.$queryRaw<LockedLoteRow[]>(Prisma.sql`
            SELECT
              id_lote AS idLote,
              cantidad_restante_kg AS cantidadRestanteKg,
              precio_compra_kg AS precioCompraKg
            FROM LOTE
            WHERE id_sucursal = ${idSucursal}
              AND id_producto = ${input.idProducto}
              AND cantidad_restante_kg > 0
            ORDER BY fecha_ingreso ASC, id_lote ASC
            FOR UPDATE
          `);

      if (lotesLocked.length === 0) {
        throw new HttpError(
          404,
          'SIN_LOTE_ACTIVO',
          'No hay lotes activos con saldo disponible para cubrir el faltante de auditoría.',
        );
      }

      let porDescontar = faltanteTotal;
      let virtualCursor = stockVirtual;
      let costoTotalDec = new Prisma.Decimal(0);
      const creados: {
        idAjuste: number;
        idSucursal: number;
        idProducto: number;
        productoNombre: string;
        idLote: number;
        usuarioNombre: string;
        tipo: 'AUDITORIA_INVENTARIO';
        cantidadKg: number;
        stockVirtualKg: number;
        stockFisicoKg: number;
        diferenciaKg: number;
        costoMerma: number;
        impactoCosto: number;
        motivo: string;
        fechaHora: string;
      }[] = [];

      for (const lote of lotesLocked) {
        if (porDescontar.lte(0)) break;
        const restante = new Prisma.Decimal(lote.cantidadRestanteKg);
        if (restante.lte(0)) continue;

        const usado = Prisma.Decimal.min(restante, porDescontar).toDecimalPlaces(3);
        const nuevaRestante = restante.minus(usado).toDecimalPlaces(3);
        const nextVirtual = Prisma.Decimal.max(
          new Prisma.Decimal(0),
          virtualCursor.minus(usado),
        ).toDecimalPlaces(3);

        await tx.lote.update({
          where: { idLote: Number(lote.idLote) },
          data: { cantidadRestanteKg: nuevaRestante },
        });

        const creado = await tx.ajusteStock.create({
          data: {
            idSucursal,
            idProducto: input.idProducto,
            idLote: Number(lote.idLote),
            idUsuario: auth.idUsuario,
            tipo: 'AUDITORIA_INVENTARIO',
            cantidadKg: usado,
            stockVirtualKg: virtualCursor,
            stockFisicoKg: nextVirtual,
            diferenciaKg: usado.negated(),
            motivo: input.motivo,
          },
        });

        const costoParcial = usado.mul(new Prisma.Decimal(lote.precioCompraKg)).toDecimalPlaces(2);
        costoTotalDec = costoTotalDec.plus(costoParcial);
        creados.push({
          idAjuste: creado.idAjuste,
          idSucursal: creado.idSucursal,
          idProducto: creado.idProducto,
          productoNombre: stockRow.nombre,
          idLote: creado.idLote,
          usuarioNombre,
          tipo: 'AUDITORIA_INVENTARIO',
          cantidadKg: Number(usado),
          stockVirtualKg: Number(virtualCursor),
          stockFisicoKg: Number(nextVirtual),
          diferenciaKg: Number(usado.negated()),
          costoMerma: Number(costoParcial),
          impactoCosto: -Number(costoParcial),
          motivo: creado.motivo,
          fechaHora: creado.fechaHora.toISOString(),
        });

        virtualCursor = nextVirtual;
        porDescontar = porDescontar.minus(usado).toDecimalPlaces(3);
      }

      if (porDescontar.gt(0)) {
        throw new HttpError(
          409,
          'MERMA_SUPERA_LOTE',
          input.idLote
            ? 'El faltante supera el saldo restante del lote seleccionado.'
            : 'Los lotes activos no alcanzan a cubrir el faltante declarado en la auditoría.',
          { faltanteSinCubrirKg: Number(porDescontar) },
        );
      }

      await tx.stockSucursal.update({
        where: { idSucursal_idProducto: { idSucursal, idProducto: input.idProducto } },
        data: { cantidadDisponibleKg: stockFisico },
      });

      const primary = creados[0]!;
      const costoTotal = Number(costoTotalDec.toDecimalPlaces(2));
      return {
        response: {
          ...primary,
          cantidadKg: Number(faltanteTotal),
          stockVirtualKg: Number(stockVirtual),
          stockFisicoKg: Number(stockFisico),
          diferenciaKg: Number(diff),
          costoMerma: costoTotal,
          impactoCosto: -costoTotal,
          lotesAjustados: creados.map((c) => ({
            idAjuste: c.idAjuste,
            idLote: c.idLote,
            cantidadKg: c.cantidadKg,
            costoMerma: c.costoMerma,
          })),
        },
        events: creados,
      };
    }

    // Sobrante de inventario (diff > 0) -> suma al lote elegido o al lote más reciente
    const [targetLote] = input.idLote
      ? await tx.$queryRaw<LockedLoteRow[]>(Prisma.sql`
          SELECT
            id_lote AS idLote,
            cantidad_restante_kg AS cantidadRestanteKg,
            precio_compra_kg AS precioCompraKg
          FROM LOTE
          WHERE id_lote = ${input.idLote}
            AND id_sucursal = ${idSucursal}
            AND id_producto = ${input.idProducto}
          FOR UPDATE
        `)
      : await tx.$queryRaw<LockedLoteRow[]>(Prisma.sql`
          SELECT
            id_lote AS idLote,
            cantidad_restante_kg AS cantidadRestanteKg,
            precio_compra_kg AS precioCompraKg
          FROM LOTE
          WHERE id_sucursal = ${idSucursal}
            AND id_producto = ${input.idProducto}
          ORDER BY fecha_ingreso DESC, id_lote DESC
          LIMIT 1
          FOR UPDATE
        `);

    if (!targetLote) {
      throw new HttpError(
        404,
        'SIN_LOTE_ACTIVO',
        'No hay lotes registrados para este producto. Ingresá primero un lote con su precio de compra.',
      );
    }

    const nuevaRestante = new Prisma.Decimal(targetLote.cantidadRestanteKg)
      .plus(diff)
      .toDecimalPlaces(3);

    await tx.lote.update({
      where: { idLote: Number(targetLote.idLote) },
      data: { cantidadRestanteKg: nuevaRestante },
    });

    await tx.stockSucursal.update({
      where: { idSucursal_idProducto: { idSucursal, idProducto: input.idProducto } },
      data: { cantidadDisponibleKg: stockFisico },
    });

    const creado = await tx.ajusteStock.create({
      data: {
        idSucursal,
        idProducto: input.idProducto,
        idLote: Number(targetLote.idLote),
        idUsuario: auth.idUsuario,
        tipo: 'AUDITORIA_INVENTARIO',
        cantidadKg: diff,
        stockVirtualKg: stockVirtual,
        stockFisicoKg: stockFisico,
        diferenciaKg: diff,
        motivo: input.motivo,
      },
    });

    const impactoPositivo = Number(
      diff.mul(new Prisma.Decimal(targetLote.precioCompraKg)).toDecimalPlaces(2),
    );
    const serialized = {
      idAjuste: creado.idAjuste,
      idSucursal: creado.idSucursal,
      idProducto: creado.idProducto,
      productoNombre: stockRow.nombre,
      idLote: creado.idLote,
      usuarioNombre,
      tipo: creado.tipo,
      cantidadKg: Number(diff),
      stockVirtualKg: Number(stockVirtual),
      stockFisicoKg: Number(stockFisico),
      diferenciaKg: Number(diff),
      costoMerma: 0,
      impactoCosto: impactoPositivo,
      motivo: creado.motivo,
      fechaHora: creado.fechaHora.toISOString(),
      lotesAjustados: [
        {
          idAjuste: creado.idAjuste,
          idLote: creado.idLote,
          cantidadKg: Number(diff),
          costoMerma: 0,
        },
      ],
    };

    return { response: serialized, events: [serialized] };
  });

  for (const ev of resultado.events) {
    await publishDomainEvent({
      topic: KAFKA_TOPICS.STOCK_AJUSTADO,
      idOrganizacion: auth.idOrganizacion,
      idSucursal,
      payload: {
        idAjuste: ev.idAjuste,
        idProducto: ev.idProducto,
        idLote: ev.idLote,
        tipo: ev.tipo,
        cantidadKg: ev.cantidadKg,
        diferenciaKg: ev.diferenciaKg,
      },
    });
  }

  res.status(201).json(resultado.response);
});
