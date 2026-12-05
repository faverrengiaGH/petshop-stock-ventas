import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/errors';
import { hashPassword } from '../lib/password';
import { requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const idParamSchema = z.coerce.number().int().positive('El ID de usuario no es válido.');

const listQuerySchema = z.object({
  idSucursal: z.coerce.number().int().positive().optional(),
});

const createEncargadoSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(100),
  email: z
    .string()
    .trim()
    .min(1, 'El email es obligatorio.')
    .max(120)
    .email('Ingresá un email válido.')
    .transform((v) => v.toLowerCase()),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(128),
  idSucursal: z.number().int().positive('Debés indicar una sucursal válida.'),
});

const updateEncargadoSchema = z
  .object({
    nombre: z.string().trim().min(1, 'El nombre no puede estar vacío.').max(100).optional(),
    email: z
      .string()
      .trim()
      .max(120)
      .email('Ingresá un email válido.')
      .transform((v) => v.toLowerCase())
      .optional(),
    idSucursal: z.number().int().positive('Debés indicar una sucursal válida.').optional(),
    password: z
      .string()
      .min(8, 'La contraseña debe tener al menos 8 caracteres.')
      .max(128)
      .optional(),
  })
  .refine(
    (data) =>
      data.nombre !== undefined ||
      data.email !== undefined ||
      data.idSucursal !== undefined ||
      data.password !== undefined,
    { message: 'Debés enviar al menos un campo para actualizar.' },
  );

const bajaSchema = z.object({
  confirmado: z.boolean(),
});

function serializeEncargado(u: {
  idUsuario: number;
  idOrganizacion: number;
  idSucursal: number | null;
  nombre: string;
  email: string;
  rol: 'ENCARGADO' | 'ADMINISTRADOR';
  activo: boolean;
  sucursal: { nombre: string } | null;
}) {
  return {
    idUsuario: u.idUsuario,
    idOrganizacion: u.idOrganizacion,
    idSucursal: u.idSucursal,
    ...(u.sucursal ? { sucursalNombre: u.sucursal.nombre } : {}),
    nombre: u.nombre,
    email: u.email,
    rol: u.rol,
    activo: u.activo,
  };
}

async function assertSucursalActivaEnOrg(idOrganizacion: number, idSucursal: number) {
  const sucursal = await prisma.sucursal.findFirst({
    where: { idSucursal, idOrganizacion },
    select: { idSucursal: true, activa: true },
  });
  if (!sucursal) {
    throw new HttpError(404, 'SUCURSAL_NO_ENCONTRADA', 'La sucursal indicada no existe.');
  }
  if (!sucursal.activa) {
    throw new HttpError(
      409,
      'SUCURSAL_INACTIVA',
      'No se puede asignar un encargado a una sucursal inactiva.',
    );
  }
}

export const encargadosRouter = Router();

encargadosRouter.use(requireAuth, requireRole('ADMINISTRADOR'));

encargadosRouter.get('/', async (req, res) => {
  const { idSucursal } = listQuerySchema.parse(req.query);
  const { idOrganizacion } = req.auth!;

  const encargados = await prisma.usuario.findMany({
    where: {
      idOrganizacion,
      rol: 'ENCARGADO',
      ...(idSucursal !== undefined ? { idSucursal } : {}),
    },
    select: {
      idUsuario: true,
      idOrganizacion: true,
      idSucursal: true,
      nombre: true,
      email: true,
      rol: true,
      activo: true,
      sucursal: { select: { nombre: true } },
    },
    orderBy: { idUsuario: 'asc' },
  });

  res.status(200).json(encargados.map(serializeEncargado));
});

encargadosRouter.post('/', async (req, res) => {
  const { nombre, email, password, idSucursal } = createEncargadoSchema.parse(req.body);
  const { idOrganizacion } = req.auth!;

  await assertSucursalActivaEnOrg(idOrganizacion, idSucursal);
  const passwordHash = await hashPassword(password);

  try {
    const creado = await prisma.usuario.create({
      data: {
        idOrganizacion,
        idSucursal,
        nombre,
        email,
        passwordHash,
        rol: 'ENCARGADO',
        activo: true,
      },
      select: {
        idUsuario: true,
        idOrganizacion: true,
        idSucursal: true,
        nombre: true,
        email: true,
        rol: true,
        activo: true,
        sucursal: { select: { nombre: true } },
      },
    });
    res.status(201).json(serializeEncargado(creado));
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new HttpError(409, 'EMAIL_DUPLICADO', 'Ya existe una cuenta registrada con ese email.');
    }
    throw err;
  }
});

encargadosRouter.patch('/:idUsuario', async (req, res) => {
  const idUsuario = idParamSchema.parse(req.params.idUsuario);
  const { nombre, email, idSucursal, password } = updateEncargadoSchema.parse(req.body);
  const { idOrganizacion } = req.auth!;

  const existente = await prisma.usuario.findFirst({
    where: { idUsuario, idOrganizacion, rol: 'ENCARGADO' },
    select: { idUsuario: true },
  });
  if (!existente) {
    throw new HttpError(404, 'ENCARGADO_NO_ENCONTRADO', 'El encargado indicado no existe.');
  }

  if (idSucursal !== undefined) {
    await assertSucursalActivaEnOrg(idOrganizacion, idSucursal);
  }

  const updateData: Prisma.UsuarioUncheckedUpdateInput = {
    ...(nombre !== undefined ? { nombre } : {}),
    ...(email !== undefined ? { email } : {}),
    ...(idSucursal !== undefined ? { idSucursal } : {}),
    ...(password !== undefined
      ? {
          passwordHash: await hashPassword(password),
          intentosFallidos: 0,
          bloqueadoHasta: null,
        }
      : {}),
  };

  try {
    const actualizado = await prisma.usuario.update({
      where: { idUsuario },
      data: updateData,
      select: {
        idUsuario: true,
        idOrganizacion: true,
        idSucursal: true,
        nombre: true,
        email: true,
        rol: true,
        activo: true,
        sucursal: { select: { nombre: true } },
      },
    });
    res.status(200).json(serializeEncargado(actualizado));
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new HttpError(409, 'EMAIL_DUPLICADO', 'Ya existe una cuenta registrada con ese email.');
    }
    throw err;
  }
});

encargadosRouter.post('/:idUsuario/baja', async (req, res) => {
  const idUsuario = idParamSchema.parse(req.params.idUsuario);
  const { confirmado } = bajaSchema.parse(req.body);
  const { idOrganizacion } = req.auth!;

  if (!confirmado) {
    throw new HttpError(
      409,
      'CONFIRMACION_REQUERIDA',
      'Confirmá la baja lógica para desactivar la cuenta del encargado.',
    );
  }

  const existente = await prisma.usuario.findFirst({
    where: { idUsuario, idOrganizacion, rol: 'ENCARGADO' },
    select: { idUsuario: true },
  });
  if (!existente) {
    throw new HttpError(404, 'ENCARGADO_NO_ENCONTRADO', 'El encargado indicado no existe.');
  }

  const actualizado = await prisma.usuario.update({
    where: { idUsuario },
    data: { activo: false },
    select: {
      idUsuario: true,
      idOrganizacion: true,
      idSucursal: true,
      nombre: true,
      email: true,
      rol: true,
      activo: true,
      sucursal: { select: { nombre: true } },
    },
  });

  res.status(200).json(serializeEncargado(actualizado));
});
