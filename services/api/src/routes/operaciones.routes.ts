import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { KAFKA_TOPICS, publishDomainEvent } from '../kafka/producer';
import { HttpError } from '../lib/errors';
import { assertSucursalAccess, requireAuth } from '../middlewares/auth';
import { prisma } from '../prisma';

const positiveIdSchema = z.coerce.number().int().positive('El ID indicado no es válido.');
const periodoSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El período debe tener formato AAAA-MM (mes 01 a 12).');

const listGastosQuerySchema = z.object({
  periodo: periodoSchema.optional(),
});

const createGastoSchema = z.object({
  descripcion: z.string().trim().min(1, 'La descripción es obligatoria.').max(150),
  monto: z.number().positive('El monto debe ser mayor a cero.'),
  periodo: periodoSchema,
});

const updateGastoSchema = z
  .object({
    descripcion: z.string().trim().min(1, 'La descripción no puede estar vacía.').max(150).optional(),
    monto: z.number().positive('El monto debe ser mayor a cero.').optional(),
    periodo: periodoSchema.optional(),
  })
  .refine(
    (data) =>
      data.descripcion !== undefined || data.monto !== undefined || data.periodo !== undefined,
    { message: 'Debés enviar al menos un campo para actualizar.' },
  );

const anotacionBodySchema = z.object({
  contenido: z
    .string()
    .trim()
    .min(1, 'La anotación no puede estar vacía.')
    .max(2000, 'La anotación no puede superar los 2000 caracteres.'),
});

const createContactoSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(100),
  telefono: z.string().trim().min(1, 'El teléfono es obligatorio.').max(40),
  detalle: z.string().trim().max(150).optional(),
});

function serializeGasto(g: {
  idGasto: number;
  idSucursal: number;
  descripcion: string;
  monto: Prisma.Decimal;
  periodo: string;
}) {
  return {
    idGasto: g.idGasto,
    idSucursal: g.idSucursal,
    descripcion: g.descripcion,
    monto: Number(g.monto),
    periodo: g.periodo,
  };
}

function serializeAnotacion(a: {
  idAnotacion: number;
  idSucursal: number;
  contenido: string;
  fechaCreacion: Date;
  usuario: { nombre: string };
}) {
  return {
    idAnotacion: a.idAnotacion,
    idSucursal: a.idSucursal,
    autorNombre: a.usuario.nombre,
    contenido: a.contenido,
    fechaCreacion: a.fechaCreacion.toISOString(),
  };
}

function serializeContacto(c: {
  idContacto: number;
  idSucursal: number;
  nombre: string;
  telefono: string;
  detalle: string | null;
}) {
  return {
    idContacto: c.idContacto,
    idSucursal: c.idSucursal,
    nombre: c.nombre,
    telefono: c.telefono,
    ...(c.detalle ? { detalle: c.detalle } : {}),
  };
}

export const operacionesRouter = Router();

// --- GASTOS FIJOS (CU-11) ---

operacionesRouter.get('/:idSucursal/gastos', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { periodo } = listGastosQuerySchema.parse(req.query);
  await assertSucursalAccess(req.auth!, idSucursal);

  const gastos = await prisma.gastoFijo.findMany({
    where: {
      idSucursal,
      ...(periodo ? { periodo } : {}),
    },
    orderBy: { idGasto: 'desc' },
  });

  res.status(200).json(gastos.map(serializeGasto));
});

operacionesRouter.post('/:idSucursal/gastos', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { descripcion, monto, periodo } = createGastoSchema.parse(req.body);
  await assertSucursalAccess(req.auth!, idSucursal);

  const creado = await prisma.gastoFijo.create({
    data: {
      idSucursal,
      descripcion,
      monto: new Prisma.Decimal(monto).toDecimalPlaces(2),
      periodo,
    },
  });

  const serialized = serializeGasto(creado);
  await publishDomainEvent({
    topic: KAFKA_TOPICS.GASTO_REGISTRADO,
    idOrganizacion: req.auth!.idOrganizacion,
    idSucursal,
    payload: {
      idGasto: serialized.idGasto,
      monto: serialized.monto,
      periodo: serialized.periodo,
    },
  });

  res.status(201).json(serialized);
});

operacionesRouter.patch('/:idSucursal/gastos/:idGasto', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idGasto = positiveIdSchema.parse(req.params.idGasto);
  const { descripcion, monto, periodo } = updateGastoSchema.parse(req.body);
  await assertSucursalAccess(req.auth!, idSucursal);

  const existente = await prisma.gastoFijo.findFirst({
    where: { idGasto, idSucursal },
    select: { idGasto: true, periodo: true },
  });
  if (!existente) {
    throw new HttpError(404, 'GASTO_NO_ENCONTRADO', 'El gasto fijo indicado no existe en esta sucursal.');
  }

  const actualizado = await prisma.gastoFijo.update({
    where: { idGasto },
    data: {
      ...(descripcion !== undefined ? { descripcion } : {}),
      ...(monto !== undefined ? { monto: new Prisma.Decimal(monto).toDecimalPlaces(2) } : {}),
      ...(periodo !== undefined ? { periodo } : {}),
    },
  });

  const serialized = serializeGasto(actualizado);
  const periodosAfectados = Array.from(new Set([existente.periodo, serialized.periodo]));
  for (const p of periodosAfectados) {
    await publishDomainEvent({
      topic: KAFKA_TOPICS.GASTO_REGISTRADO,
      idOrganizacion: req.auth!.idOrganizacion,
      idSucursal,
      payload: {
        accion: 'ACTUALIZADO',
        idGasto: serialized.idGasto,
        monto: serialized.monto,
        periodo: p,
      },
    });
  }

  res.status(200).json(serialized);
});

operacionesRouter.delete('/:idSucursal/gastos/:idGasto', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idGasto = positiveIdSchema.parse(req.params.idGasto);
  await assertSucursalAccess(req.auth!, idSucursal);

  const existente = await prisma.gastoFijo.findFirst({
    where: { idGasto, idSucursal },
    select: { idGasto: true, periodo: true },
  });
  if (!existente) {
    throw new HttpError(404, 'GASTO_NO_ENCONTRADO', 'El gasto fijo indicado no existe en esta sucursal.');
  }

  await prisma.gastoFijo.deleteMany({
    where: { idGasto, idSucursal },
  });

  await publishDomainEvent({
    topic: KAFKA_TOPICS.GASTO_REGISTRADO,
    idOrganizacion: req.auth!.idOrganizacion,
    idSucursal,
    payload: {
      accion: 'ELIMINADO',
      idGasto: existente.idGasto,
      periodo: existente.periodo,
    },
  });

  res.status(204).send();
});

// --- ANOTACIONES (CU-10, CU-15) ---

operacionesRouter.get('/:idSucursal/anotaciones', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  await assertSucursalAccess(req.auth!, idSucursal);

  const anotaciones = await prisma.anotacion.findMany({
    where: { idSucursal },
    include: { usuario: { select: { nombre: true } } },
    orderBy: [{ fechaCreacion: 'desc' }, { idAnotacion: 'desc' }],
  });

  res.status(200).json(anotaciones.map(serializeAnotacion));
});

operacionesRouter.post('/:idSucursal/anotaciones', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { contenido } = anotacionBodySchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const creada = await prisma.anotacion.create({
    data: {
      idSucursal,
      idUsuario: auth.idUsuario,
      contenido,
    },
    include: { usuario: { select: { nombre: true } } },
  });

  res.status(201).json(serializeAnotacion(creada));
});

operacionesRouter.patch('/:idSucursal/anotaciones/:idAnotacion', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idAnotacion = positiveIdSchema.parse(req.params.idAnotacion);
  const { contenido } = anotacionBodySchema.parse(req.body);
  await assertSucursalAccess(req.auth!, idSucursal);

  const existente = await prisma.anotacion.findFirst({
    where: { idAnotacion, idSucursal },
    select: { idAnotacion: true },
  });
  if (!existente) {
    throw new HttpError(
      404,
      'ANOTACION_NO_ENCONTRADA',
      'La anotación indicada no existe en esta sucursal.',
    );
  }

  const actualizada = await prisma.anotacion.update({
    where: { idAnotacion },
    data: { contenido },
    include: { usuario: { select: { nombre: true } } },
  });

  res.status(200).json(serializeAnotacion(actualizada));
});

operacionesRouter.delete('/:idSucursal/anotaciones/:idAnotacion', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idAnotacion = positiveIdSchema.parse(req.params.idAnotacion);
  await assertSucursalAccess(req.auth!, idSucursal);

  const deleted = await prisma.anotacion.deleteMany({
    where: { idAnotacion, idSucursal },
  });
  if (deleted.count === 0) {
    throw new HttpError(
      404,
      'ANOTACION_NO_ENCONTRADA',
      'La anotación indicada no existe en esta sucursal.',
    );
  }

  res.status(204).send();
});

// --- CONTACTOS DE SUCURSAL ---

operacionesRouter.get('/:idSucursal/contactos', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  await assertSucursalAccess(req.auth!, idSucursal);

  const contactos = await prisma.contactoSucursal.findMany({
    where: { idSucursal },
    orderBy: [{ nombre: 'asc' }, { idContacto: 'asc' }],
  });

  res.status(200).json(contactos.map(serializeContacto));
});

operacionesRouter.post('/:idSucursal/contactos', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { nombre, telefono, detalle } = createContactoSchema.parse(req.body);
  await assertSucursalAccess(req.auth!, idSucursal);

  const creado = await prisma.contactoSucursal.create({
    data: {
      idSucursal,
      nombre,
      telefono,
      detalle: detalle && detalle.length > 0 ? detalle : null,
    },
  });

  res.status(201).json(serializeContacto(creado));
});

operacionesRouter.delete('/:idSucursal/contactos/:idContacto', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idContacto = positiveIdSchema.parse(req.params.idContacto);
  await assertSucursalAccess(req.auth!, idSucursal);

  const deleted = await prisma.contactoSucursal.deleteMany({
    where: { idContacto, idSucursal },
  });
  if (deleted.count === 0) {
    throw new HttpError(
      404,
      'CONTACTO_NO_ENCONTRADO',
      'El contacto indicado no existe en esta sucursal.',
    );
  }

  res.status(204).send();
});
