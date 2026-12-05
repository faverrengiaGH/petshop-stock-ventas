import type { Rol } from '@prisma/client';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../env';

export interface AuthPayload {
  idUsuario: number;
  idOrganizacion: number;
  idSucursal: number | null;
  rol: Rol;
}

const authPayloadSchema = z.object({
  idUsuario: z.number().int().positive(),
  idOrganizacion: z.number().int().positive(),
  idSucursal: z.number().int().positive().nullable(),
  rol: z.enum(['ENCARGADO', 'ADMINISTRADOR']),
});

export function signAccessToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AuthPayload | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    const parsed = authPayloadSchema.safeParse(decoded);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
