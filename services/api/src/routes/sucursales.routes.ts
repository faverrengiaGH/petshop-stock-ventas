import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/errors';
import { requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const idParamSchema = z.coerce.number().int().positive('El ID de sucursal no es válido.');

const listQuerySchema = z.object({
  activa: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
});

const createSucursalSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(80),
  direccion: z.string().trim().min(1, 'La dirección es obligatoria.').max(150),
});

const updateSucursalSchema = z
  .object({
    nombre: z.string().trim().min(1, 'El nombre no puede estar vacío.').max(80).optional(),
    direccion: z.string().trim().min(1, 'La dirección no puede estar vacía.').max(150).optional(),
  })
  .refine((data) => data.nombre !== undefined || data.direccion !== undefined, {
    message: 'Debés enviar al menos un campo para actualizar.',
  });

const bajaSchema = z.object({
  confirmado: z.boolean(),
});

export const sucursalesRouter = Router();

sucursalesRouter.get('/', requireAuth, requireRole('ADMINISTRADOR'), async (req, res) => {
  const { activa } = listQuerySchema.parse(req.query);
  const { idOrganizacion } = req.auth!;

  const sucursales = await prisma.sucursal.findMany({
    where: {
      idOrganizacion,
      ...(activa !== undefined ? { activa } : {}),
    },
    select: {
      idSucursal: true,
      nombre: true,
      direccion: true,
      activa: true,
    },
    orderBy: { idSucursal: 'asc' },
  });

  res.status(200).json(sucursales);
});

sucursalesRouter.post('/', requireAuth, requireRole('ADMINISTRADOR'), async (req, res) => {
  const { nombre, direccion } = createSucursalSchema.parse(req.body);
  const { idOrganizacion } = req.auth!;

  try {
    const creada = await prisma.sucursal.create({
      data: { idOrganizacion, nombre, direccion, activa: true },
      select: {
        idSucursal: true,
        nombre: true,
        direccion: true,
        activa: true,
      },
    });
    res.status(201).json(creada);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new HttpError(
        409,
        'SUCURSAL_DUPLICADA',
        'Ya existe una sucursal con ese nombre en tu organización.',
      );
    }
    throw err;
  }
});

sucursalesRouter.patch('/:idSucursal', requireAuth, requireRole('ADMINISTRADOR'), async (req, res) => {
  const idSucursal = idParamSchema.parse(req.params.idSucursal);
  const data = updateSucursalSchema.parse(req.body);
  const { idOrganizacion } = req.auth!;

  const existente = await prisma.sucursal.findFirst({
    where: { idSucursal, idOrganizacion },
    select: { idSucursal: true },
  });
  if (!existente) {
    throw new HttpError(404, 'SUCURSAL_NO_ENCONTRADA', 'La sucursal indicada no existe.');
  }

  try {
    const actualizada = await prisma.sucursal.update({
      where: { idSucursal },
      data,
      select: {
        idSucursal: true,
        nombre: true,
        direccion: true,
        activa: true,
      },
    });
    res.status(200).json(actualizada);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new HttpError(
        409,
        'SUCURSAL_DUPLICADA',
        'Ya existe una sucursal con ese nombre en tu organización.',
      );
    }
    throw err;
  }
});

sucursalesRouter.post('/:idSucursal/baja', requireAuth, requireRole('ADMINISTRADOR'), async (req, res) => {
  const idSucursal = idParamSchema.parse(req.params.idSucursal);
  const { confirmado } = bajaSchema.parse(req.body);
  const { idOrganizacion } = req.auth!;

  const sucursal = await prisma.sucursal.findFirst({
    where: { idSucursal, idOrganizacion },
    select: { idSucursal: true, nombre: true, direccion: true, activa: true },
  });
  if (!sucursal) {
    throw new HttpError(404, 'SUCURSAL_NO_ENCONTRADA', 'La sucursal indicada no existe.');
  }

  if (!confirmado) {
    const [encargadosActivos, productosConStock, ventasRegistradas] = await Promise.all([
      prisma.usuario.count({
        where: { idOrganizacion, idSucursal, rol: 'ENCARGADO', activo: true },
      }),
      prisma.stockSucursal.count({
        where: { idSucursal, activo: true, cantidadDisponibleKg: { gt: 0 } },
      }),
      prisma.venta.count({ where: { idSucursal } }),
    ]);

    if (encargadosActivos > 0 || productosConStock > 0 || ventasRegistradas > 0) {
      throw new HttpError(
        409,
        'CONFIRMACION_REQUERIDA',
        'La sucursal tiene datos o encargados activos. Confirmá la baja para desactivarla junto a sus encargados.',
        { encargadosActivos, productosConStock, ventasRegistradas },
      );
    }
  }

  const resultado = await prisma.$transaction(async (tx) => {
    const actualizada = await tx.sucursal.update({
      where: { idSucursal },
      data: { activa: false },
      select: {
        idSucursal: true,
        nombre: true,
        direccion: true,
        activa: true,
      },
    });

    const encargadosDesactivados = await tx.usuario.updateMany({
      where: { idOrganizacion, idSucursal, rol: 'ENCARGADO', activo: true },
      data: { activo: false },
    });

    return {
      sucursal: actualizada,
      encargadosDesactivados: encargadosDesactivados.count,
    };
  });

  res.status(200).json(resultado);
});
