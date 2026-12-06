import type { Rol } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/errors';
import { type AuthPayload, verifyAccessToken } from '../lib/jwt';
import { prisma } from '../prisma';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new HttpError(401, 'NO_AUTENTICADO', 'Token de autenticación ausente o inválido.');
  }

  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAccessToken(token);
  if (!payload) {
    throw new HttpError(401, 'NO_AUTENTICADO', 'Tu sesión expiró o el token no es válido.');
  }

  // Valida en vivo que cuenta, organización y sucursal sigan activas (revoca bajas al instante)
  const usuario = await prisma.usuario.findFirst({
    where: {
      idUsuario: payload.idUsuario,
      idOrganizacion: payload.idOrganizacion,
    },
    select: {
      idUsuario: true,
      idOrganizacion: true,
      idSucursal: true,
      rol: true,
      activo: true,
      organizacion: { select: { activa: true } },
      sucursal: { select: { activa: true } },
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

  req.auth = {
    idUsuario: usuario.idUsuario,
    idOrganizacion: usuario.idOrganizacion,
    idSucursal: usuario.idSucursal,
    rol: usuario.rol,
  };
  next();
}

export function requireRole(...roles: Rol[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      throw new HttpError(401, 'NO_AUTENTICADO', 'Token de autenticación ausente o inválido.');
    }
    if (!roles.includes(req.auth.rol)) {
      throw new HttpError(403, 'SIN_PERMISO', 'No tenés permiso para realizar esta acción.');
    }
    next();
  };
}

/**
 * Valida aislamiento multi-tenant por sucursal:
 * - ENCARGADO: solo puede operar sobre la sucursal de su JWT.
 * - ADMINISTRADOR: la sucursal solicitada debe pertenecer a su ORGANIZACION.
 */
export async function assertSucursalAccess(auth: AuthPayload, idSucursal: number): Promise<void> {
  if (auth.rol === 'ENCARGADO') {
    if (auth.idSucursal !== idSucursal) {
      throw new HttpError(
        403,
        'SUCURSAL_NO_AUTORIZADA',
        'Solo podés acceder a datos de tu propia sucursal.',
      );
    }
    return;
  }

  const sucursal = await prisma.sucursal.findFirst({
    where: {
      idSucursal,
      idOrganizacion: auth.idOrganizacion,
    },
    select: { idSucursal: true },
  });

  if (!sucursal) {
    throw new HttpError(
      403,
      'SUCURSAL_NO_AUTORIZADA',
      'La sucursal indicada no pertenece a tu organización.',
    );
  }
}
