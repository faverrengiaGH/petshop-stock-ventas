import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { ZodError, z } from 'zod';
import { env } from './env';
import { HttpError } from './lib/errors';
import { prisma } from './prisma';
import { ajustesRouter } from './routes/ajustes.routes';
import { alertasRouter, sucursalAlertasRouter } from './routes/alertas.routes';
import { authRouter } from './routes/auth.routes';
import { encargadosRouter } from './routes/encargados.routes';
import { conceptosGastoRouter, operacionesRouter } from './routes/operaciones.routes';
import { productosRouter } from './routes/productos.routes';
import { adminReportesRouter, sucursalReportesRouter } from './routes/reportes.routes';
import { adminOperacionesRouter } from './routes/admin-operaciones.routes';
import { stockRouter } from './routes/stock.routes';
import { sucursalesRouter } from './routes/sucursales.routes';
import { sucursalVentasRouter, ventasRouter } from './routes/ventas.routes';

export { HttpError };

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
  }),
);
app.use(express.json());

app.get('/api/v1/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ok',
      database: 'up',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      error: {
        code: 'BASE_DATOS_NO_DISPONIBLE',
        message: 'No se pudo conectar con la base de datos.',
      },
    });
  }
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/productos', productosRouter);
app.use('/api/v1/conceptos-gasto', conceptosGastoRouter);
app.use('/api/v1/ventas', ventasRouter);
app.use('/api/v1/sucursales', sucursalesRouter);
app.use('/api/v1/sucursales', stockRouter);
app.use('/api/v1/sucursales', ajustesRouter);
app.use('/api/v1/sucursales', sucursalVentasRouter);
app.use('/api/v1/sucursales', operacionesRouter);
app.use('/api/v1/sucursales', sucursalReportesRouter);
app.use('/api/v1/sucursales', sucursalAlertasRouter);
app.use('/api/v1/admin', adminReportesRouter);
app.use('/api/v1/admin', adminOperacionesRouter);
app.use('/api/v1/admin', alertasRouter);
app.use('/api/v1/encargados', encargadosRouter);

app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'RUTA_NO_ENCONTRADA',
      message: 'El recurso solicitado no existe.',
    },
  });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDACION_ERROR',
        message: 'Los datos enviados no son válidos.',
        details: z.flattenError(err).fieldErrors,
      },
    });
    return;
  }

  console.error('Error no controlado:', err);
  res.status(500).json({
    error: {
      code: 'ERROR_INTERNO',
      message: 'Ocurrió un error interno en el servidor.',
    },
  });
});
