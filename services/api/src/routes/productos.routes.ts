import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/errors';
import { requireAuth, requireRole } from '../middlewares/auth';
import { prisma } from '../prisma';

const idParamSchema = z.coerce.number().int().positive('El ID de producto no es válido.');

const createProductoSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(120),
  marca: z.string().trim().min(1, 'La marca es obligatoria.').max(60),
  categoria: z.string().trim().min(1, 'La categoría es obligatoria.').max(60),
  pesoBolsaKg: z.number().positive('El peso de bolsa debe ser mayor a cero.'),
});

const updateProductoSchema = createProductoSchema
  .partial()
  .refine(
    (d) =>
      d.nombre !== undefined ||
      d.marca !== undefined ||
      d.categoria !== undefined ||
      d.pesoBolsaKg !== undefined,
    { message: 'Debés enviar al menos un campo para actualizar.' },
  );

function serializeProducto(p: {
  idProducto: number;
  nombre: string;
  marca: string;
  categoria: string;
  pesoBolsaKg: Prisma.Decimal;
}) {
  return {
    idProducto: p.idProducto,
    nombre: p.nombre,
    marca: p.marca,
    categoria: p.categoria,
    pesoBolsaKg: Number(p.pesoBolsaKg),
  };
}

export const productosRouter = Router();

productosRouter.use(requireAuth);

productosRouter.get('/', async (req, res) => {
  const { idOrganizacion } = req.auth!;

  const productos = await prisma.producto.findMany({
    where: { idOrganizacion },
    select: {
      idProducto: true,
      nombre: true,
      marca: true,
      categoria: true,
      pesoBolsaKg: true,
    },
    orderBy: [{ nombre: 'asc' }, { pesoBolsaKg: 'asc' }],
  });

  res.status(200).json(productos.map(serializeProducto));
});

productosRouter.post('/', async (req, res) => {
  const { nombre, marca, categoria, pesoBolsaKg } = createProductoSchema.parse(req.body);
  const { idOrganizacion } = req.auth!;

  // Normalización case-insensitive de marca y categoría dentro de la organización
  const existentes = await prisma.producto.findMany({
    where: { idOrganizacion },
    select: { marca: true, categoria: true },
  });

  const marcaNorm =
    existentes.find((p) => p.marca.toLowerCase() === marca.toLowerCase())?.marca ?? marca;
  const categoriaNorm =
    existentes.find((p) => p.categoria.toLowerCase() === categoria.toLowerCase())?.categoria ??
    categoria;

  const creado = await prisma.producto.create({
    data: {
      idOrganizacion,
      nombre,
      marca: marcaNorm,
      categoria: categoriaNorm,
      pesoBolsaKg: new Prisma.Decimal(pesoBolsaKg).toDecimalPlaces(3),
    },
    select: {
      idProducto: true,
      nombre: true,
      marca: true,
      categoria: true,
      pesoBolsaKg: true,
    },
  });

  res.status(201).json(serializeProducto(creado));
});

productosRouter.patch('/:idProducto', requireRole('ADMINISTRADOR'), async (req, res) => {
  const idProducto = idParamSchema.parse(req.params.idProducto);
  const body = updateProductoSchema.parse(req.body);
  const { idOrganizacion } = req.auth!;

  const existente = await prisma.producto.findFirst({
    where: { idProducto, idOrganizacion },
    select: { idProducto: true },
  });
  if (!existente) {
    throw new HttpError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto no existe en tu organización.');
  }

  const otros = await prisma.producto.findMany({
    where: { idOrganizacion },
    select: { marca: true, categoria: true },
  });

  const marcaNorm =
    body.marca !== undefined
      ? (otros.find((p) => p.marca.toLowerCase() === body.marca!.toLowerCase())?.marca ?? body.marca)
      : undefined;
  const categoriaNorm =
    body.categoria !== undefined
      ? (otros.find((p) => p.categoria.toLowerCase() === body.categoria!.toLowerCase())?.categoria ??
        body.categoria)
      : undefined;

  const actualizado = await prisma.producto.update({
    where: { idProducto },
    data: {
      ...(body.nombre !== undefined ? { nombre: body.nombre } : {}),
      ...(marcaNorm !== undefined ? { marca: marcaNorm } : {}),
      ...(categoriaNorm !== undefined ? { categoria: categoriaNorm } : {}),
      ...(body.pesoBolsaKg !== undefined
        ? { pesoBolsaKg: new Prisma.Decimal(body.pesoBolsaKg).toDecimalPlaces(3) }
        : {}),
    },
    select: {
      idProducto: true,
      nombre: true,
      marca: true,
      categoria: true,
      pesoBolsaKg: true,
    },
  });

  res.status(200).json(serializeProducto(actualizado));
});
