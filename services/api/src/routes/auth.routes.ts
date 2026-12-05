import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/errors';
import { signAccessToken } from '../lib/jwt';
import { verifyPassword } from '../lib/password';
import { requireAuth } from '../middlewares/auth';
import { prisma } from '../prisma';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

const loginBodySchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'El email es obligatorio.')
    .email('Ingresá un email válido.')
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, 'La contraseña es obligatoria.'),
});

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  const { email, password } = loginBodySchema.parse(req.body);

  const usuario = await prisma.usuario.findUnique({
    where: { email },
    include: {
      organizacion: { select: { idOrganizacion: true, nombre: true, activa: true } },
      sucursal: { select: { idSucursal: true, nombre: true, activa: true } },
    },
  });

  if (!usuario) {
    throw new HttpError(401, 'CREDENCIALES_INVALIDAS', 'Email o contraseña incorrectos.');
  }

  const now = new Date();
  if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > now) {
    throw new HttpError(
      423,
      'CUENTA_BLOQUEADA_15_MIN',
      'Cuenta bloqueada temporalmente por demasiados intentos fallidos. Reintentá en 15 minutos.',
      { bloqueadoHasta: usuario.bloqueadoHasta.toISOString() },
    );
  }

  const passwordValid = await verifyPassword(password, usuario.passwordHash);
  if (!passwordValid) {
    // Si un bloqueo previo ya venció, el contador reinicia desde este intento.
    const previousAttempts =
      usuario.bloqueadoHasta && usuario.bloqueadoHasta <= now ? 0 : usuario.intentosFallidos;
    const nextAttempts = previousAttempts + 1;
    const lockedUntil =
      nextAttempts >= MAX_FAILED_ATTEMPTS ? new Date(now.getTime() + LOCK_DURATION_MS) : null;

    await prisma.usuario.update({
      where: { idUsuario: usuario.idUsuario },
      data: {
        intentosFallidos: nextAttempts,
        bloqueadoHasta: lockedUntil,
      },
    });

    if (lockedUntil) {
      throw new HttpError(
        423,
        'CUENTA_BLOQUEADA_15_MIN',
        'Cuenta bloqueada temporalmente por demasiados intentos fallidos. Reintentá en 15 minutos.',
        { bloqueadoHasta: lockedUntil.toISOString() },
      );
    }

    throw new HttpError(401, 'CREDENCIALES_INVALIDAS', 'Email o contraseña incorrectos.');
  }

  const sucursalInactiva =
    usuario.rol === 'ENCARGADO' && (!usuario.sucursal || !usuario.sucursal.activa);
  if (!usuario.activo || !usuario.organizacion.activa || sucursalInactiva) {
    throw new HttpError(
      403,
      'CUENTA_INACTIVA',
      'Tu cuenta, sucursal u organización se encuentra inactiva.',
    );
  }

  if (usuario.intentosFallidos > 0 || usuario.bloqueadoHasta !== null) {
    await prisma.usuario.update({
      where: { idUsuario: usuario.idUsuario },
      data: { intentosFallidos: 0, bloqueadoHasta: null },
    });
  }

  const token = signAccessToken({
    idUsuario: usuario.idUsuario,
    idOrganizacion: usuario.idOrganizacion,
    idSucursal: usuario.idSucursal,
    rol: usuario.rol,
  });

  res.status(200).json({
    token,
    usuario: {
      idUsuario: usuario.idUsuario,
      idOrganizacion: usuario.idOrganizacion,
      idSucursal: usuario.idSucursal,
      ...(usuario.sucursal ? { sucursalNombre: usuario.sucursal.nombre } : {}),
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      activo: usuario.activo,
    },
  });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const auth = req.auth!;

  const usuario = await prisma.usuario.findFirst({
    where: {
      idUsuario: auth.idUsuario,
      idOrganizacion: auth.idOrganizacion,
    },
    include: {
      organizacion: { select: { idOrganizacion: true, nombre: true, activa: true } },
      sucursal: { select: { idSucursal: true, nombre: true, direccion: true, activa: true } },
    },
  });

  const sucursalInactiva =
    usuario?.rol === 'ENCARGADO' && (!usuario.sucursal || !usuario.sucursal.activa);
  if (!usuario || !usuario.activo || !usuario.organizacion.activa || sucursalInactiva) {
    throw new HttpError(
      403,
      'CUENTA_INACTIVA',
      'Tu cuenta, sucursal u organización se encuentra inactiva.',
    );
  }

  res.status(200).json({
    usuario: {
      idUsuario: usuario.idUsuario,
      idOrganizacion: usuario.idOrganizacion,
      idSucursal: usuario.idSucursal,
      ...(usuario.sucursal ? { sucursalNombre: usuario.sucursal.nombre } : {}),
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      activo: usuario.activo,
    },
    organizacion: usuario.organizacion,
    sucursal: usuario.sucursal,
  });
});
