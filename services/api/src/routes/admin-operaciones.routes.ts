import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/errors';
import { requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const createTransferenciaSchema = z
  .object({
    idSucursalOrigen: z.number().int().positive('Indicá una sucursal de origen válida.'),
    idSucursalDestino: z.number().int().positive('Indicá una sucursal de destino válida.'),
    idProducto: z.number().int().positive('Indicá un producto válido.'),
    cantidadKg: z.number().positive('La cantidad en kg debe ser mayor a cero.'),
    motivo: z.string().trim().max(255).optional(),
  })
  .refine((d) => d.idSucursalOrigen !== d.idSucursalDestino, {
    message: 'La sucursal de origen y destino deben ser distintas.',
    path: ['idSucursalDestino'],
  });

const historialPreciosQuerySchema = z.object({
  idSucursal: z.coerce.number().int().positive().optional(),
});

interface LockedOriginStock {
  cantidadDisponibleKg: Prisma.Decimal | string;
  precioVentaBolsa: Prisma.Decimal | string | null;
  precioVentaKg: Prisma.Decimal | string | null;
  promocionPorcentaje: Prisma.Decimal | string | null;
  stockMinimoKg: Prisma.Decimal | string;
}

interface LockedOriginLote {
  idLote: number;
  cantidadRestanteKg: Prisma.Decimal | string;
  precioCompraKg: Prisma.Decimal | string;
  fechaIngreso: Date;
  fechaVencimiento: Date | null;
}

export const adminOperacionesRouter = Router();

// Historial global de cambios de precios (Admin)
adminOperacionesRouter.get('/historial-precios', requireAuth, requireRole('ADMINISTRADOR'), async (req, res) => {
  const { idSucursal } = historialPreciosQuerySchema.parse(req.query);
  const auth = req.auth!;

  const rows = await prisma.historialPrecio.findMany({
    where: {
      idOrganizacion: auth.idOrganizacion,
      ...(idSucursal ? { idSucursal } : {}),
    },
    include: {
      sucursal: { select: { nombre: true } },
      producto: { select: { nombre: true, pesoBolsaKg: true } },
      usuario: { select: { nombre: true } },
    },
    orderBy: [{ fechaHora: 'desc' }, { idHistorial: 'desc' }],
    take: 250,
  });

  res.status(200).json(
    rows.map((r) => ({
      idHistorial: r.idHistorial,
      idSucursal: r.idSucursal,
      sucursalNombre: r.sucursal.nombre,
      idProducto: r.idProducto,
      productoNombre: r.producto.nombre,
      pesoBolsaKg: Number(r.producto.pesoBolsaKg),
      usuarioNombre: r.usuario.nombre,
      precioBolsaAnterior: r.precioBolsaAnterior != null ? Number(r.precioBolsaAnterior) : null,
      precioBolsaNuevo: r.precioBolsaNuevo != null ? Number(r.precioBolsaNuevo) : null,
      precioKgAnterior: r.precioKgAnterior != null ? Number(r.precioKgAnterior) : null,
      precioKgNuevo: r.precioKgNuevo != null ? Number(r.precioKgNuevo) : null,
      variacionBolsaPct: r.variacionBolsaPct != null ? Number(r.variacionBolsaPct) : null,
      variacionKgPct: r.variacionKgPct != null ? Number(r.variacionKgPct) : null,
      fechaHora: r.fechaHora.toISOString(),
    })),
  );
});

// Listado auditable de transferencias entre sucursales (Admin)
adminOperacionesRouter.get('/transferencias', requireAuth, requireRole('ADMINISTRADOR'), async (req, res) => {
  const auth = req.auth!;
  const rows = await prisma.transferenciaStock.findMany({
    where: { idOrganizacion: auth.idOrganizacion },
    include: {
      sucursalOrigen: { select: { nombre: true } },
      sucursalDestino: { select: { nombre: true } },
      producto: { select: { nombre: true, pesoBolsaKg: true } },
      usuario: { select: { nombre: true } },
    },
    orderBy: [{ fechaHora: 'desc' }, { idTransferencia: 'desc' }],
    take: 150,
  });

  res.status(200).json(
    rows.map((t) => ({
      idTransferencia: t.idTransferencia,
      idSucursalOrigen: t.idSucursalOrigen,
      sucursalOrigenNombre: t.sucursalOrigen.nombre,
      idSucursalDestino: t.idSucursalDestino,
      sucursalDestinoNombre: t.sucursalDestino.nombre,
      idProducto: t.idProducto,
      productoNombre: t.producto.nombre,
      pesoBolsaKg: Number(t.producto.pesoBolsaKg),
      usuarioNombre: t.usuario.nombre,
      cantidadKg: Number(t.cantidadKg),
      costoFifoTotal: Number(t.costoFifoTotal),
      motivo: t.motivo,
      fechaHora: t.fechaHora.toISOString(),
    })),
  );
});

// Transferencia FIFO ACID entre sucursales (exclusivo ADMINISTRADOR, motivo opcional)
adminOperacionesRouter.post('/transferencias', requireAuth, requireRole('ADMINISTRADOR'), async (req, res) => {
  const body = createTransferenciaSchema.parse(req.body);
  const auth = req.auth!;
  const cantidadReq = new Prisma.Decimal(body.cantidadKg).toDecimalPlaces(3);

  const created = await prisma.$transaction(async (tx) => {
    const [origen, destino, producto] = await Promise.all([
      tx.sucursal.findFirst({
        where: { idSucursal: body.idSucursalOrigen, idOrganizacion: auth.idOrganizacion },
        select: { idSucursal: true, activa: true, nombre: true },
      }),
      tx.sucursal.findFirst({
        where: { idSucursal: body.idSucursalDestino, idOrganizacion: auth.idOrganizacion },
        select: { idSucursal: true, activa: true, nombre: true },
      }),
      tx.producto.findFirst({
        where: { idProducto: body.idProducto, idOrganizacion: auth.idOrganizacion },
        select: { idProducto: true, nombre: true, pesoBolsaKg: true },
      }),
    ]);

    if (!origen || !destino) {
      throw new HttpError(404, 'SUCURSAL_NO_ENCONTRADA', 'Alguna de las sucursales indicadas no existe.');
    }
    if (!origen.activa || !destino.activa) {
      throw new HttpError(409, 'SUCURSAL_INACTIVA', 'Ambas sucursales deben estar activas para transferir stock.');
    }
    if (!producto) {
      throw new HttpError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto no existe en tu organización.');
    }

    const lockedStock = await tx.$queryRaw<LockedOriginStock[]>(Prisma.sql`
      SELECT
        cantidad_disponible_kg AS cantidadDisponibleKg,
        precio_venta_bolsa AS precioVentaBolsa,
        precio_venta_kg AS precioVentaKg,
        promocion_porcentaje AS promocionPorcentaje,
        stock_minimo_kg AS stockMinimoKg
      FROM STOCK_SUCURSAL
      WHERE id_sucursal = ${body.idSucursalOrigen}
        AND id_producto = ${body.idProducto}
      FOR UPDATE
    `);

    if (lockedStock.length === 0) {
      throw new HttpError(409, 'STOCK_INSUFICIENTE', 'La sucursal de origen no tiene stock de este producto.');
    }

    const disponible = new Prisma.Decimal(lockedStock[0]!.cantidadDisponibleKg);
    if (disponible.lt(cantidadReq)) {
      throw new HttpError(
        409,
        'STOCK_INSUFICIENTE',
        `Stock insuficiente en ${origen.nombre}. Disponible: ${Number(disponible)} kg.`,
      );
    }

    const lotesOrigen = await tx.$queryRaw<LockedOriginLote[]>(Prisma.sql`
      SELECT
        id_lote AS idLote,
        cantidad_restante_kg AS cantidadRestanteKg,
        precio_compra_kg AS precioCompraKg,
        fecha_ingreso AS fechaIngreso,
        fecha_vencimiento AS fechaVencimiento
      FROM LOTE
      WHERE id_sucursal = ${body.idSucursalOrigen}
        AND id_producto = ${body.idProducto}
        AND cantidad_restante_kg > 0
      ORDER BY fecha_ingreso ASC, id_lote ASC
      FOR UPDATE
    `);

    let porMover = cantidadReq;
    let costoFifoTotal = new Prisma.Decimal(0);
    const tramos: {
      cantidadKg: Prisma.Decimal;
      precioCompraKg: Prisma.Decimal;
      fechaIngreso: Date;
      fechaVencimiento: Date | null;
    }[] = [];

    for (const lote of lotesOrigen) {
      if (porMover.lte(0)) break;
      const restante = new Prisma.Decimal(lote.cantidadRestanteKg);
      if (restante.lte(0)) continue;
      const toma = Prisma.Decimal.min(restante, porMover);
      const costoKg = new Prisma.Decimal(lote.precioCompraKg);

      await tx.lote.update({
        where: { idLote: lote.idLote },
        data: { cantidadRestanteKg: restante.minus(toma).toDecimalPlaces(3) },
      });

      tramos.push({
        cantidadKg: toma,
        precioCompraKg: costoKg,
        fechaIngreso: lote.fechaIngreso,
        fechaVencimiento: lote.fechaVencimiento,
      });
      costoFifoTotal = costoFifoTotal.plus(toma.mul(costoKg));
      porMover = porMover.minus(toma);
    }

    if (porMover.gt(0)) {
      throw new HttpError(409, 'STOCK_INSUFICIENTE', 'No hay saldo suficiente en lotes FIFO de origen.');
    }

    await tx.stockSucursal.update({
      where: {
        idSucursal_idProducto: {
          idSucursal: body.idSucursalOrigen,
          idProducto: body.idProducto,
        },
      },
      data: {
        cantidadDisponibleKg: disponible.minus(cantidadReq).toDecimalPlaces(3),
      },
    });

    const origMeta = lockedStock[0]!;
    await tx.stockSucursal.upsert({
      where: {
        idSucursal_idProducto: {
          idSucursal: body.idSucursalDestino,
          idProducto: body.idProducto,
        },
      },
      create: {
        idSucursal: body.idSucursalDestino,
        idProducto: body.idProducto,
        cantidadDisponibleKg: cantidadReq,
        precioVentaBolsa:
          origMeta.precioVentaBolsa != null ? new Prisma.Decimal(origMeta.precioVentaBolsa) : null,
        precioVentaKg:
          origMeta.precioVentaKg != null ? new Prisma.Decimal(origMeta.precioVentaKg) : null,
        promocionPorcentaje:
          origMeta.promocionPorcentaje != null
            ? new Prisma.Decimal(origMeta.promocionPorcentaje)
            : null,
        stockMinimoKg: new Prisma.Decimal(origMeta.stockMinimoKg),
        activo: true,
      },
      update: {
        cantidadDisponibleKg: { increment: cantidadReq },
      },
    });

    for (const tramo of tramos) {
      await tx.lote.create({
        data: {
          idProducto: body.idProducto,
          idSucursal: body.idSucursalDestino,
          idUsuario: auth.idUsuario,
          cantidadIngresadaKg: tramo.cantidadKg,
          cantidadRestanteKg: tramo.cantidadKg,
          precioCompraKg: tramo.precioCompraKg,
          esStockInicial: false,
          fechaIngreso: tramo.fechaIngreso,
          fechaVencimiento: tramo.fechaVencimiento,
        },
      });
    }

    return tx.transferenciaStock.create({
      data: {
        idOrganizacion: auth.idOrganizacion,
        idSucursalOrigen: body.idSucursalOrigen,
        idSucursalDestino: body.idSucursalDestino,
        idProducto: body.idProducto,
        idUsuario: auth.idUsuario,
        cantidadKg: cantidadReq,
        costoFifoTotal: costoFifoTotal.toDecimalPlaces(2),
        motivo: body.motivo?.trim() || null,
      },
      include: {
        sucursalOrigen: { select: { nombre: true } },
        sucursalDestino: { select: { nombre: true } },
        producto: { select: { nombre: true, pesoBolsaKg: true } },
        usuario: { select: { nombre: true } },
      },
    });
  });

  res.status(201).json({
    idTransferencia: created.idTransferencia,
    idSucursalOrigen: created.idSucursalOrigen,
    sucursalOrigenNombre: created.sucursalOrigen.nombre,
    idSucursalDestino: created.idSucursalDestino,
    sucursalDestinoNombre: created.sucursalDestino.nombre,
    idProducto: created.idProducto,
    productoNombre: created.producto.nombre,
    pesoBolsaKg: Number(created.producto.pesoBolsaKg),
    usuarioNombre: created.usuario.nombre,
    cantidadKg: Number(created.cantidadKg),
    costoFifoTotal: Number(created.costoFifoTotal),
    motivo: created.motivo,
    fechaHora: created.fechaHora.toISOString(),
  });
});
