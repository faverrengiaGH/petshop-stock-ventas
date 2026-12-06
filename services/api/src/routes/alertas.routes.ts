import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const listAlertasQuerySchema = z.object({
  resuelta: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
});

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

  res.status(200).json(
    alertas.map((a) => ({
      id: a.claveUnica,
      idAlerta: a.idAlerta,
      idSucursal: a.idSucursal,
      sucursalNombre: a.sucursal.nombre,
      idProducto: a.idProducto,
      tipo: a.tipo,
      mensaje: a.mensaje,
      resuelta: a.resuelta,
      fechaActualizacion: a.fechaActualizacion.toISOString(),
    })),
  );
});
