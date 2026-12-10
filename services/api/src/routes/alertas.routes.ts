import { Router } from 'express';
import { z } from 'zod';
import { assertSucursalAccess, requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const positiveIdSchema = z.coerce.number().int().positive('El ID indicado no es válido.');

const listAlertasQuerySchema = z.object({
  resuelta: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
});

function serializeAlerta(a: {
  idAlerta: number;
  claveUnica: string;
  idSucursal: number;
  idProducto: number | null;
  tipo: 'STOCK_BAJO' | 'RENTABILIDAD_NEGATIVA';
  mensaje: string;
  resuelta: boolean;
  fechaActualizacion: Date;
  sucursal: { nombre: string };
}) {
  return {
    id: a.claveUnica,
    idAlerta: a.idAlerta,
    idSucursal: a.idSucursal,
    sucursalNombre: a.sucursal.nombre,
    idProducto: a.idProducto,
    tipo: a.tipo,
    mensaje: a.mensaje,
    resuelta: a.resuelta,
    fechaActualizacion: a.fechaActualizacion.toISOString(),
  };
}

export const alertasRouter = Router();

alertasRouter.get('/alertas', requireAuth, requireRole('ADMINISTRADOR'), async (req, res) => {
  const { resuelta } = listAlertasQuerySchema.parse(req.query);
  const { idOrganizacion } = req.auth!;

  const alertas = await prisma.alerta.findMany({
    where: {
      idOrganizacion,
      ...(resuelta !== undefined ? { resuelta } : {}),
    },
    include: {
      sucursal: { select: { nombre: true } },
    },
    orderBy: [{ resuelta: 'asc' }, { fechaActualizacion: 'desc' }],
  });

  res.status(200).json(alertas.map(serializeAlerta));
});

export const sucursalAlertasRouter = Router();

// Alertas activas por sucursal (accesible para Encargado de esa sucursal y Administrador)
sucursalAlertasRouter.get('/:idSucursal/alertas', requireAuth, async (req, res) => {
  const idSucursal = positiveIdSchema.parse(req.params.idSucursal);
  const { resuelta } = listAlertasQuerySchema.parse(req.query);
  await assertSucursalAccess(req.auth!, idSucursal);

  const alertas = await prisma.alerta.findMany({
    where: {
      idOrganizacion: req.auth!.idOrganizacion,
      idSucursal,
      ...(resuelta !== undefined ? { resuelta } : {}),
    },
    include: {
      sucursal: { select: { nombre: true } },
    },
    orderBy: [{ resuelta: 'asc' }, { fechaActualizacion: 'desc' }],
  });

  res.status(200).json(alertas.map(serializeAlerta));
});
