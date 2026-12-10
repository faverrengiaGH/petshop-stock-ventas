import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { KAFKA_TOPICS, publishDomainEvent } from '../kafka/producer';
import { getArgentinaDateIso } from '../lib/dates';
import { HttpError } from '../lib/errors';
import { assertSucursalAccess, requireAuth } from '../middlewares/auth';
import { prisma } from '../prisma';

type EstadoStock = 'NORMAL' | 'BAJO' | 'AGOTADO' | 'INACTIVO';

const positiveIdSchema = z.coerce.number().int().positive('El ID indicado no es válido.');

const stockListQuerySchema = z.object({
  q: z.string().trim().optional(),
  categoria: z.string().trim().optional(),
  estado: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.enum(['NORMAL', 'BAJO', 'AGOTADO', 'INACTIVO']))
    .optional(),
});

const updatePreciosSchema = z
  .object({
    precioVentaBolsa: z.number().positive('El precio por bolsa debe ser mayor a cero.').nullable().optional(),
    precioVentaKg: z.number().positive('El precio por kg debe ser mayor a cero.').nullable().optional(),
    promocionPorcentaje: z
      .number()
      .min(0, 'La promoción debe estar entre 0% y 99%.')
      .max(99, 'La promoción debe estar entre 0% y 99%.')
      .nullable()
      .optional(),
    stockMinimoKg: z.number().min(0, 'El stock mínimo no puede ser negativo.').optional(),
  })
  .refine(
    (data) =>
      data.precioVentaBolsa !== undefined ||
      data.precioVentaKg !== undefined ||
      data.promocionPorcentaje !== undefined ||
      data.stockMinimoKg !== undefined,
    { message: 'Debés enviar al menos un campo para actualizar.' },
  );

const bajaSchema = z.object({
  confirmado: z.boolean(),
});

const createLoteSchema = z.object({
  idProducto: z.number().int().positive('Debés indicar un producto válido.'),
  unidadIngreso: z.enum(['BOLSA', 'KG']),
  cantidad: z.number().positive('La cantidad debe ser mayor a cero.'),
  precioCompraUnitario: z.number().positive('El precio de compra debe ser mayor a cero.'),
  esStockInicial: z.boolean().default(false),
  fechaIngreso: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD.')
    .optional(),
  fechaVencimiento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha de vencimiento inválido (usar AAAA-MM-DD).')
    .nullable()
    .optional(),
});

function computeEstadoStock(
  activo: boolean,
  cantidadDisponibleKg: Prisma.Decimal,
  stockMinimoKg: Prisma.Decimal,
): EstadoStock {
  if (!activo) return 'INACTIVO';
  if (cantidadDisponibleKg.lte(0)) return 'AGOTADO';
  if (cantidadDisponibleKg.lte(stockMinimoKg)) return 'BAJO';
  return 'NORMAL';
}

function serializeStockItem(row: {
  idSucursal: number;
  idProducto: number;
  cantidadDisponibleKg: Prisma.Decimal;
  precioVentaBolsa: Prisma.Decimal | null;
  precioVentaKg: Prisma.Decimal | null;
  promocionPorcentaje: Prisma.Decimal | null;
  stockMinimoKg: Prisma.Decimal;
  activo: boolean;
  producto: {
    nombre: string;
    marca: string;
    categoria: string;
    pesoBolsaKg: Prisma.Decimal;
  };
}) {
  const bolsasEquivalentes = Number(
    row.cantidadDisponibleKg.div(row.producto.pesoBolsaKg).toDecimalPlaces(3),
  );
  return {
    idSucursal: row.idSucursal,
    idProducto: row.idProducto,
    nombre: row.producto.nombre,
    marca: row.producto.marca,
    categoria: row.producto.categoria,
    pesoBolsaKg: Number(row.producto.pesoBolsaKg),
    cantidadDisponibleKg: Number(row.cantidadDisponibleKg),
    bolsasEquivalentes,
    precioVentaBolsa: row.precioVentaBolsa != null ? Number(row.precioVentaBolsa) : null,
    precioVentaKg: row.precioVentaKg != null ? Number(row.precioVentaKg) : null,
    promocionPorcentaje: row.promocionPorcentaje != null ? Number(row.promocionPorcentaje) : null,
    stockMinimoKg: Number(row.stockMinimoKg),
    activo: row.activo,
    estadoStock: computeEstadoStock(row.activo, row.cantidadDisponibleKg, row.stockMinimoKg),
  };
}

export const stockRouter = Router();

// CU-05: Consultar stock de sucursal
stockRouter.get('/:idSucursal/stock', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { q, categoria, estado } = stockListQuerySchema.parse(req.query);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const rows = await prisma.stockSucursal.findMany({
    where: {
      idSucursal,
      producto: {
        idOrganizacion: auth.idOrganizacion,
        ...(categoria ? { categoria } : {}),
        ...(q
          ? {
              OR: [{ nombre: { contains: q } }, { marca: { contains: q } }],
            }
          : {}),
      },
    },
    include: {
      producto: {
        select: { nombre: true, marca: true, categoria: true, pesoBolsaKg: true },
      },
    },
    orderBy: [{ activo: 'desc' }, { producto: { nombre: 'asc' } }],
  });

  const serialized = rows.map(serializeStockItem);
  const filtered = estado ? serialized.filter((item) => item.estadoStock === estado) : serialized;

  res.status(200).json(filtered);
});

// CU-23: Consultar detalle de producto en sucursal
stockRouter.get('/:idSucursal/stock/:idProducto', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idProducto = positiveIdSchema.parse(req.params.idProducto);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const row = await prisma.stockSucursal.findFirst({
    where: {
      idSucursal,
      idProducto,
      producto: { idOrganizacion: auth.idOrganizacion },
    },
    include: {
      producto: {
        select: { nombre: true, marca: true, categoria: true, pesoBolsaKg: true },
      },
    },
  });

  if (!row) {
    throw new HttpError(404, 'STOCK_NO_ENCONTRADO', 'El producto no está configurado en esta sucursal.');
  }

  const [ultimoLote, loteFifo] = await Promise.all([
    prisma.lote.findFirst({
      where: { idSucursal, idProducto },
      orderBy: { idLote: 'desc' },
      select: { precioCompraKg: true },
    }),
    prisma.lote.findFirst({
      where: { idSucursal, idProducto, cantidadRestanteKg: { gt: 0 } },
      orderBy: [{ fechaIngreso: 'asc' }, { idLote: 'asc' }],
      select: { precioCompraKg: true },
    }),
  ]);

  const promo = row.promocionPorcentaje ?? new Prisma.Decimal(0);
  const factor = new Prisma.Decimal(1).minus(promo.div(100));
  const precioEfectivoKg =
    row.precioVentaKg != null
      ? row.precioVentaKg.mul(factor)
      : row.precioVentaBolsa != null
        ? row.precioVentaBolsa.mul(factor).div(row.producto.pesoBolsaKg)
        : null;

  const costoReferencia = loteFifo?.precioCompraKg ?? ultimoLote?.precioCompraKg ?? null;
  const margenPorcentaje =
    precioEfectivoKg != null && costoReferencia != null && costoReferencia.gt(0)
      ? Number(
          precioEfectivoKg
            .minus(costoReferencia)
            .div(costoReferencia)
            .mul(100)
            .toDecimalPlaces(2),
        )
      : null;

  res.status(200).json({
    ...serializeStockItem(row),
    ultimoPrecioCompraKg: ultimoLote ? Number(ultimoLote.precioCompraKg) : null,
    costoFifoKg: loteFifo ? Number(loteFifo.precioCompraKg) : null,
    margenPorcentaje,
  });
});

// CU-06: Actualizar precios, promoción y stock mínimo (con validación RN-06-2)
stockRouter.patch('/:idSucursal/stock/:idProducto/precios', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idProducto = positiveIdSchema.parse(req.params.idProducto);
  const body = updatePreciosSchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const producto = await prisma.producto.findFirst({
    where: { idProducto, idOrganizacion: auth.idOrganizacion },
    select: { idProducto: true, nombre: true, marca: true, categoria: true, pesoBolsaKg: true },
  });
  if (!producto) {
    throw new HttpError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto no existe en tu organización.');
  }

  const [actual, ultimoLote] = await Promise.all([
    prisma.stockSucursal.findUnique({
      where: { idSucursal_idProducto: { idSucursal, idProducto } },
    }),
    prisma.lote.findFirst({
      where: { idSucursal, idProducto },
      orderBy: { idLote: 'desc' },
      select: { precioCompraKg: true },
    }),
  ]);

  const finalBolsa =
    body.precioVentaBolsa !== undefined
      ? body.precioVentaBolsa === null
        ? null
        : new Prisma.Decimal(body.precioVentaBolsa).toDecimalPlaces(2)
      : (actual?.precioVentaBolsa ?? null);

  const finalKg =
    body.precioVentaKg !== undefined
      ? body.precioVentaKg === null
        ? null
        : new Prisma.Decimal(body.precioVentaKg).toDecimalPlaces(2)
      : (actual?.precioVentaKg ?? null);

  const finalPromo =
    body.promocionPorcentaje !== undefined
      ? body.promocionPorcentaje === null || body.promocionPorcentaje === 0
        ? null
        : new Prisma.Decimal(body.promocionPorcentaje).toDecimalPlaces(2)
      : (actual?.promocionPorcentaje ?? null);

  const finalStockMinimo =
    body.stockMinimoKg !== undefined
      ? new Prisma.Decimal(body.stockMinimoKg).toDecimalPlaces(3)
      : (actual?.stockMinimoKg ?? new Prisma.Decimal(0));

  // RN-06-2: el precio efectivo por kg (aplicando promo) no puede ser menor al último costo
  if (ultimoLote) {
    const promoVal = finalPromo ?? new Prisma.Decimal(0);
    const factor = new Prisma.Decimal(1).minus(promoVal.div(100));
    const minCostoKg = ultimoLote.precioCompraKg;

    if (finalKg != null) {
      const efectivoKg = finalKg.mul(factor).toDecimalPlaces(2);
      if (efectivoKg.lt(minCostoKg)) {
        throw new HttpError(
          409,
          'PRECIO_MENOR_AL_COSTO',
          'El precio efectivo por kg (con promoción) no puede ser menor al último costo de compra.',
          {
            formato: 'KG',
            precioEfectivoKg: Number(efectivoKg),
            ultimoPrecioCompraKg: Number(minCostoKg),
          },
        );
      }
    }

    if (finalBolsa != null) {
      const efectivoBolsaKg = finalBolsa.mul(factor).div(producto.pesoBolsaKg).toDecimalPlaces(2);
      if (efectivoBolsaKg.lt(minCostoKg)) {
        throw new HttpError(
          409,
          'PRECIO_MENOR_AL_COSTO',
          'El precio efectivo por bolsa equivale a menos que el último costo de compra por kg.',
          {
            formato: 'BOLSA',
            precioEfectivoKg: Number(efectivoBolsaKg),
            ultimoPrecioCompraKg: Number(minCostoKg),
          },
        );
      }
    }
  }

  const actualizado = await prisma.stockSucursal.upsert({
    where: { idSucursal_idProducto: { idSucursal, idProducto } },
    create: {
      idSucursal,
      idProducto,
      cantidadDisponibleKg: new Prisma.Decimal(0),
      precioVentaBolsa: finalBolsa,
      precioVentaKg: finalKg,
      promocionPorcentaje: finalPromo,
      stockMinimoKg: finalStockMinimo,
      activo: true,
    },
    update: {
      precioVentaBolsa: finalBolsa,
      precioVentaKg: finalKg,
      promocionPorcentaje: finalPromo,
      stockMinimoKg: finalStockMinimo,
    },
    include: {
      producto: {
        select: { nombre: true, marca: true, categoria: true, pesoBolsaKg: true },
      },
    },
  });

  const prevBolsa = actual?.precioVentaBolsa ?? null;
  const prevKg = actual?.precioVentaKg ?? null;
  const bolsaChanged =
    (prevBolsa == null ? null : Number(prevBolsa)) !==
    (finalBolsa == null ? null : Number(finalBolsa));
  const kgChanged =
    (prevKg == null ? null : Number(prevKg)) !== (finalKg == null ? null : Number(finalKg));

  if (bolsaChanged || kgChanged) {
    const varBolsa =
      prevBolsa != null && prevBolsa.gt(0) && finalBolsa != null
        ? finalBolsa.minus(prevBolsa).div(prevBolsa).mul(100).toDecimalPlaces(2)
        : null;
    const varKg =
      prevKg != null && prevKg.gt(0) && finalKg != null
        ? finalKg.minus(prevKg).div(prevKg).mul(100).toDecimalPlaces(2)
        : null;

    await prisma.historialPrecio.create({
      data: {
        idOrganizacion: auth.idOrganizacion,
        idSucursal,
        idProducto,
        idUsuario: auth.idUsuario,
        precioBolsaAnterior: prevBolsa,
        precioBolsaNuevo: finalBolsa,
        precioKgAnterior: prevKg,
        precioKgNuevo: finalKg,
        variacionBolsaPct: varBolsa,
        variacionKgPct: varKg,
      },
    });
  }

  const serialized = serializeStockItem(actualizado);
  await publishDomainEvent({
    topic: KAFKA_TOPICS.PRECIO_ACTUALIZADO,
    idOrganizacion: auth.idOrganizacion,
    idSucursal,
    payload: {
      idProducto,
      precioVentaBolsa: serialized.precioVentaBolsa,
      precioVentaKg: serialized.precioVentaKg,
      promocionPorcentaje: serialized.promocionPorcentaje,
      stockMinimoKg: serialized.stockMinimoKg,
    },
  });

  res.status(200).json(serialized);
});

// CU-09: Baja lógica de producto en sucursal
stockRouter.post('/:idSucursal/stock/:idProducto/baja', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idProducto = positiveIdSchema.parse(req.params.idProducto);
  const { confirmado } = bajaSchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const actual = await prisma.stockSucursal.findFirst({
    where: {
      idSucursal,
      idProducto,
      producto: { idOrganizacion: auth.idOrganizacion },
    },
    select: { cantidadDisponibleKg: true },
  });

  if (!actual) {
    throw new HttpError(404, 'STOCK_NO_ENCONTRADO', 'El producto no está configurado en esta sucursal.');
  }

  if (!confirmado && actual.cantidadDisponibleKg.gt(0)) {
    throw new HttpError(
      409,
      'CONFIRMACION_REQUERIDA',
      'El producto todavía tiene stock disponible en esta sucursal. Confirmá la baja para desactivarlo.',
      { cantidadDisponibleKg: Number(actual.cantidadDisponibleKg) },
    );
  }

  const actualizado = await prisma.stockSucursal.update({
    where: { idSucursal_idProducto: { idSucursal, idProducto } },
    data: { activo: false },
    include: {
      producto: {
        select: { nombre: true, marca: true, categoria: true, pesoBolsaKg: true },
      },
    },
  });

  res.status(200).json(serializeStockItem(actualizado));
});

// CU-09: Reactivación de producto en sucursal
stockRouter.post('/:idSucursal/stock/:idProducto/reactivar', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idProducto = positiveIdSchema.parse(req.params.idProducto);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const actual = await prisma.stockSucursal.findFirst({
    where: {
      idSucursal,
      idProducto,
      producto: { idOrganizacion: auth.idOrganizacion },
    },
    select: { idProducto: true },
  });

  if (!actual) {
    throw new HttpError(404, 'STOCK_NO_ENCONTRADO', 'El producto no está configurado en esta sucursal.');
  }

  const actualizado = await prisma.stockSucursal.update({
    where: { idSucursal_idProducto: { idSucursal, idProducto } },
    data: { activo: true },
    include: {
      producto: {
        select: { nombre: true, marca: true, categoria: true, pesoBolsaKg: true },
      },
    },
  });

  const serialized = serializeStockItem(actualizado);
  await publishDomainEvent({
    topic: KAFKA_TOPICS.PRECIO_ACTUALIZADO,
    idOrganizacion: auth.idOrganizacion,
    idSucursal,
    payload: {
      accion: 'REACTIVADO',
      idProducto,
      precioVentaBolsa: serialized.precioVentaBolsa,
      precioVentaKg: serialized.precioVentaKg,
      promocionPorcentaje: serialized.promocionPorcentaje,
      stockMinimoKg: serialized.stockMinimoKg,
    },
  });

  res.status(200).json(serialized);
});

// CU-04: Ingreso de mercadería / stock inicial en transacción ACID
stockRouter.post('/:idSucursal/lotes', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const body = createLoteSchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const producto = await prisma.producto.findFirst({
    where: { idProducto: body.idProducto, idOrganizacion: auth.idOrganizacion },
    select: { idProducto: true, pesoBolsaKg: true },
  });
  if (!producto) {
    throw new HttpError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto no existe en tu organización.');
  }

  const cantidadIngresadaKg =
    body.unidadIngreso === 'BOLSA'
      ? new Prisma.Decimal(body.cantidad).mul(producto.pesoBolsaKg).toDecimalPlaces(3)
      : new Prisma.Decimal(body.cantidad).toDecimalPlaces(3);

  const precioCompraKg =
    body.unidadIngreso === 'BOLSA'
      ? new Prisma.Decimal(body.precioCompraUnitario).div(producto.pesoBolsaKg).toDecimalPlaces(2)
      : new Prisma.Decimal(body.precioCompraUnitario).toDecimalPlaces(2);

  if (precioCompraKg.lte(0)) {
    throw new HttpError(
      400,
      'COSTO_INVALIDO',
      'El costo de compra equivalente por kg debe ser mayor a cero.',
    );
  }

  const fechaIso = body.fechaIngreso ?? getArgentinaDateIso();
  const fechaIngreso = new Date(`${fechaIso}T00:00:00.000Z`);
  const fechaVencimiento = body.fechaVencimiento
    ? new Date(`${body.fechaVencimiento}T00:00:00.000Z`)
    : null;

  const resultado = await prisma.$transaction(async (tx) => {
    const lote = await tx.lote.create({
      data: {
        idProducto: body.idProducto,
        idSucursal,
        idUsuario: auth.idUsuario,
        cantidadIngresadaKg,
        cantidadRestanteKg: cantidadIngresadaKg,
        precioCompraKg,
        esStockInicial: body.esStockInicial,
        fechaIngreso,
        fechaVencimiento,
      },
    });

    const stock = await tx.stockSucursal.upsert({
      where: { idSucursal_idProducto: { idSucursal, idProducto: body.idProducto } },
      create: {
        idSucursal,
        idProducto: body.idProducto,
        cantidadDisponibleKg: cantidadIngresadaKg,
        stockMinimoKg: new Prisma.Decimal(0),
        activo: true,
      },
      update: {
        cantidadDisponibleKg: { increment: cantidadIngresadaKg },
      },
      include: {
        producto: {
          select: { nombre: true, marca: true, categoria: true, pesoBolsaKg: true },
        },
      },
    });

    return { lote, stock };
  });

  const responseBody = {
    lote: {
      idLote: resultado.lote.idLote,
      idSucursal: resultado.lote.idSucursal,
      idProducto: resultado.lote.idProducto,
      cantidadIngresadaKg: Number(resultado.lote.cantidadIngresadaKg),
      cantidadRestanteKg: Number(resultado.lote.cantidadRestanteKg),
      precioCompraKg: Number(resultado.lote.precioCompraKg),
      esStockInicial: resultado.lote.esStockInicial,
      fechaIngreso: resultado.lote.fechaIngreso.toISOString().slice(0, 10),
      fechaVencimiento: resultado.lote.fechaVencimiento
        ? resultado.lote.fechaVencimiento.toISOString().slice(0, 10)
        : null,
    },
    stock: serializeStockItem(resultado.stock),
  };

  await publishDomainEvent({
    topic: KAFKA_TOPICS.STOCK_INGRESADO,
    idOrganizacion: auth.idOrganizacion,
    idSucursal,
    payload: {
      idLote: responseBody.lote.idLote,
      idProducto: responseBody.lote.idProducto,
      cantidadIngresadaKg: responseBody.lote.cantidadIngresadaKg,
      precioCompraKg: responseBody.lote.precioCompraKg,
      esStockInicial: responseBody.lote.esStockInicial,
    },
  });

  res.status(201).json(responseBody);
});

// CU-08: Valorización FIFO de stock restante
stockRouter.get('/:idSucursal/valorizacion', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const lotes = await prisma.lote.findMany({
    where: {
      idSucursal,
      cantidadRestanteKg: { gt: 0 },
      producto: { idOrganizacion: auth.idOrganizacion },
    },
    include: {
      producto: {
        select: { nombre: true, marca: true, categoria: true, pesoBolsaKg: true },
      },
    },
    orderBy: [{ fechaIngreso: 'asc' }, { idLote: 'asc' }],
  });

  const porProducto = new Map<
    number,
    {
      idProducto: number;
      nombre: string;
      marca: string;
      categoria: string;
      pesoBolsaKg: number;
      cantidadKg: Prisma.Decimal;
      valorTotal: Prisma.Decimal;
      lotes: {
        idLote: number;
        cantidadIngresadaKg: number;
        cantidadRestanteKg: number;
        precioCompraKg: number;
        esStockInicial: boolean;
        fechaIngreso: string;
        fechaVencimiento: string | null;
      }[];
    }
  >();

  for (const l of lotes) {
    let entry = porProducto.get(l.idProducto);
    if (!entry) {
      entry = {
        idProducto: l.idProducto,
        nombre: l.producto.nombre,
        marca: l.producto.marca,
        categoria: l.producto.categoria,
        pesoBolsaKg: Number(l.producto.pesoBolsaKg),
        cantidadKg: new Prisma.Decimal(0),
        valorTotal: new Prisma.Decimal(0),
        lotes: [],
      };
      porProducto.set(l.idProducto, entry);
    }

    entry.cantidadKg = entry.cantidadKg.plus(l.cantidadRestanteKg);
    entry.valorTotal = entry.valorTotal.plus(l.cantidadRestanteKg.mul(l.precioCompraKg));
    entry.lotes.push({
      idLote: l.idLote,
      cantidadIngresadaKg: Number(l.cantidadIngresadaKg),
      cantidadRestanteKg: Number(l.cantidadRestanteKg),
      precioCompraKg: Number(l.precioCompraKg),
      esStockInicial: l.esStockInicial,
      fechaIngreso: l.fechaIngreso.toISOString().slice(0, 10),
      fechaVencimiento: l.fechaVencimiento ? l.fechaVencimiento.toISOString().slice(0, 10) : null,
    });
  }

  const valorizacion = Array.from(porProducto.values()).map((entry) => ({
    idProducto: entry.idProducto,
    nombre: entry.nombre,
    marca: entry.marca,
    categoria: entry.categoria,
    pesoBolsaKg: entry.pesoBolsaKg,
    cantidadDisponibleKg: Number(entry.cantidadKg.toDecimalPlaces(3)),
    costoPromedioKg: Number(entry.valorTotal.div(entry.cantidadKg).toDecimalPlaces(2)),
    valorTotalStock: Number(entry.valorTotal.toDecimalPlaces(2)),
    lotes: entry.lotes,
  }));

  res.status(200).json(valorizacion);
});

// Historial de cambios de precios y aumentos por sucursal
stockRouter.get('/:idSucursal/historial-precios', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const rows = await prisma.historialPrecio.findMany({
    where: {
      idOrganizacion: auth.idOrganizacion,
      idSucursal,
    },
    include: {
      sucursal: { select: { nombre: true } },
      producto: { select: { nombre: true, pesoBolsaKg: true } },
      usuario: { select: { nombre: true } },
    },
    orderBy: [{ fechaHora: 'desc' }, { idHistorial: 'desc' }],
    take: 150,
  });

  res.status(200).json(
    rows.map((r) => ({
      idHistorial: r.idHistorial,
      idSucursal: r.idSucursal,
      sucursalNombre: r.sucursal.nombre,
      idProducto: r.idProducto,
      productoNombre: r.producto.nombre,
      pesoBolsaKg: Number(r.producto.pesoBolsaKg),
      usuarioNombre: r.usuario.nombre,
      precioBolsaAnterior: r.precioBolsaAnterior != null ? Number(r.precioBolsaAnterior) : null,
      precioBolsaNuevo: r.precioBolsaNuevo != null ? Number(r.precioBolsaNuevo) : null,
      precioKgAnterior: r.precioKgAnterior != null ? Number(r.precioKgAnterior) : null,
      precioKgNuevo: r.precioKgNuevo != null ? Number(r.precioKgNuevo) : null,
      variacionBolsaPct: r.variacionBolsaPct != null ? Number(r.variacionBolsaPct) : null,
      variacionKgPct: r.variacionKgPct != null ? Number(r.variacionKgPct) : null,
      fechaHora: r.fechaHora.toISOString(),
    })),
  );
});
