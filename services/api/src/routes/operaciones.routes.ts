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
  anio: z
    .string()
    .regex(/^\d{4}$/, 'El año debe tener formato AAAA.')
    .optional(),
});

const createConceptoSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre del concepto debe tener al menos 2 caracteres.')
    .max(80, 'El nombre del concepto no puede superar los 80 caracteres.'),
});

const createGastoSchema = z
  .object({
    idConcepto: z.number().int().positive('El concepto indicado no es válido.').optional(),
    descripcion: z.string().trim().max(150).optional(),
    monto: z.number().positive('El monto debe ser mayor a cero.'),
    periodo: periodoSchema,
  })
  .refine(
    (data) =>
      data.idConcepto !== undefined || (data.descripcion !== undefined && data.descripcion.length > 0),
    { message: 'Debés seleccionar un concepto de gasto o indicar una descripción.' },
  );

const updateGastoSchema = z
  .object({
    idConcepto: z.number().int().positive('El concepto indicado no es válido.').nullable().optional(),
    descripcion: z.string().trim().min(1, 'La descripción no puede estar vacía.').max(150).optional(),
    monto: z.number().positive('El monto debe ser mayor a cero.').optional(),
    periodo: periodoSchema.optional(),
  })
  .refine(
    (data) =>
      data.idConcepto !== undefined ||
      data.descripcion !== undefined ||
      data.monto !== undefined ||
      data.periodo !== undefined,
    { message: 'Debés enviar al menos un campo para actualizar.' },
  );

export const DEFAULT_CONCEPTOS_GASTO = [
  'Alquiler',
  'Energía eléctrica',
  'Agua',
  'Internet / Teléfono',
  'Sueldos',
  'Impuestos / Monotributo',
  'Fletes / Envíos',
  'Mantenimiento',
  'Otros',
] as const;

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
  idConcepto: number | null;
  descripcion: string;
  monto: Prisma.Decimal;
  periodo: string;
  concepto?: { nombre: string } | null;
}) {
  return {
    idGasto: g.idGasto,
    idSucursal: g.idSucursal,
    idConcepto: g.idConcepto,
    conceptoNombre: g.concepto?.nombre ?? g.descripcion,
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

export const conceptosGastoRouter = Router();

// Nomenclador de conceptos de gasto por organización
conceptosGastoRouter.get('/', requireAuth, async (req, res) => {
  const { idOrganizacion } = req.auth!;
  let conceptos = await prisma.conceptoGasto.findMany({
    where: { idOrganizacion, activo: true },
    orderBy: { nombre: 'asc' },
    select: { idConcepto: true, nombre: true },
  });

  if (conceptos.length === 0) {
    await prisma.conceptoGasto.createMany({
      data: DEFAULT_CONCEPTOS_GASTO.map((nombre) => ({ idOrganizacion, nombre })),
      skipDuplicates: true,
    });
    conceptos = await prisma.conceptoGasto.findMany({
      where: { idOrganizacion, activo: true },
      orderBy: { nombre: 'asc' },
      select: { idConcepto: true, nombre: true },
    });
  }

  res.status(200).json(conceptos);
});

conceptosGastoRouter.post('/', requireAuth, async (req, res) => {
  const { idOrganizacion } = req.auth!;
  const { nombre } = createConceptoSchema.parse(req.body);

  const existentes = await prisma.conceptoGasto.findMany({
    where: { idOrganizacion },
    select: { idConcepto: true, nombre: true, activo: true },
  });
  const duplicado = existentes.find((c) => c.nombre.toLowerCase() === nombre.toLowerCase());
  if (duplicado) {
    if (!duplicado.activo) {
      const reactivado = await prisma.conceptoGasto.update({
        where: { idConcepto: duplicado.idConcepto },
        data: { activo: true },
        select: { idConcepto: true, nombre: true },
      });
      res.status(201).json(reactivado);
      return;
    }
    throw new HttpError(
      409,
      'CONCEPTO_DUPLICADO',
      `Ya existe el concepto de gasto "${duplicado.nombre}".`,
    );
  }

  const creado = await prisma.conceptoGasto.create({
    data: { idOrganizacion, nombre },
    select: { idConcepto: true, nombre: true },
  });

  res.status(201).json(creado);
});

export const operacionesRouter = Router();

// --- GASTOS FIJOS (CU-11) ---

operacionesRouter.get('/:idSucursal/gastos', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { periodo, anio } = listGastosQuerySchema.parse(req.query);
  await assertSucursalAccess(req.auth!, idSucursal);

  const gastos = await prisma.gastoFijo.findMany({
    where: {
      idSucursal,
      ...(periodo
        ? { periodo }
        : anio
          ? { periodo: { startsWith: `${anio}-` } }
          : {}),
    },
    include: { concepto: { select: { nombre: true } } },
    orderBy: [{ periodo: 'desc' }, { idGasto: 'desc' }],
  });

  res.status(200).json(gastos.map(serializeGasto));
});

operacionesRouter.post('/:idSucursal/gastos', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { idConcepto, descripcion, monto, periodo } = createGastoSchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  let conceptoNombre: string | null = null;
  if (idConcepto !== undefined) {
    const concepto = await prisma.conceptoGasto.findFirst({
      where: { idConcepto, idOrganizacion: auth.idOrganizacion, activo: true },
      select: { idConcepto: true, nombre: true },
    });
    if (!concepto) {
      throw new HttpError(
        404,
        'CONCEPTO_NO_ENCONTRADO',
        'El concepto de gasto indicado no existe en tu organización.',
      );
    }
    conceptoNombre = concepto.nombre;
  }

  const descFinal =
    descripcion && descripcion.length > 0 ? descripcion : (conceptoNombre ?? 'Gasto fijo');

  const creado = await prisma.gastoFijo.create({
    data: {
      idSucursal,
      idConcepto: idConcepto ?? null,
      descripcion: descFinal,
      monto: new Prisma.Decimal(monto).toDecimalPlaces(2),
      periodo,
    },
    include: { concepto: { select: { nombre: true } } },
  });

  const serialized = serializeGasto(creado);
  await publishDomainEvent({
    topic: KAFKA_TOPICS.GASTO_REGISTRADO,
    idOrganizacion: auth.idOrganizacion,
    idSucursal,
    payload: {
      idGasto: serialized.idGasto,
      idConcepto: serialized.idConcepto,
      monto: serialized.monto,
      periodo: serialized.periodo,
    },
  });

  res.status(201).json(serialized);
});

operacionesRouter.patch('/:idSucursal/gastos/:idGasto', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const idGasto = positiveIdSchema.parse(req.params.idGasto);
  const { idConcepto, descripcion, monto, periodo } = updateGastoSchema.parse(req.body);
  const auth = req.auth!;
  await assertSucursalAccess(auth, idSucursal);

  const existente = await prisma.gastoFijo.findFirst({
    where: { idGasto, idSucursal },
    select: { idGasto: true, periodo: true },
  });
  if (!existente) {
    throw new HttpError(404, 'GASTO_NO_ENCONTRADO', 'El gasto fijo indicado no existe en esta sucursal.');
  }

  let conceptoNombre: string | null = null;
  if (idConcepto !== undefined && idConcepto !== null) {
    const concepto = await prisma.conceptoGasto.findFirst({
      where: { idConcepto, idOrganizacion: auth.idOrganizacion, activo: true },
      select: { idConcepto: true, nombre: true },
    });
    if (!concepto) {
      throw new HttpError(
        404,
        'CONCEPTO_NO_ENCONTRADO',
        'El concepto de gasto indicado no existe en tu organización.',
      );
    }
    conceptoNombre = concepto.nombre;
  }

  const actualizado = await prisma.gastoFijo.update({
    where: { idGasto },
    data: {
      ...(idConcepto !== undefined ? { idConcepto } : {}),
      ...(descripcion !== undefined
        ? { descripcion }
        : conceptoNombre != null
          ? { descripcion: conceptoNombre }
          : {}),
      ...(monto !== undefined ? { monto: new Prisma.Decimal(monto).toDecimalPlaces(2) } : {}),
      ...(periodo !== undefined ? { periodo } : {}),
    },
    include: { concepto: { select: { nombre: true } } },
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
