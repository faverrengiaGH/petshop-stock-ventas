import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password';

const prisma = new PrismaClient();

async function main() {
  const existingOrg = await prisma.organizacion.findFirst({
    where: { nombre: 'PetShop Demo' },
  });

  const org =
    existingOrg ??
    (await prisma.organizacion.create({
      data: { nombre: 'PetShop Demo', activa: true },
    }));

  const centro = await prisma.sucursal.upsert({
    where: {
      idOrganizacion_nombre: {
        idOrganizacion: org.idOrganizacion,
        nombre: 'Sucursal Centro',
      },
    },
    update: { direccion: 'Av. Freyre 2410', activa: true },
    create: {
      idOrganizacion: org.idOrganizacion,
      nombre: 'Sucursal Centro',
      direccion: 'Av. Freyre 2410',
      activa: true,
    },
  });

  const norte = await prisma.sucursal.upsert({
    where: {
      idOrganizacion_nombre: {
        idOrganizacion: org.idOrganizacion,
        nombre: 'Sucursal Norte',
      },
    },
    update: { direccion: 'Aristóbulo del Valle 6100', activa: true },
    create: {
      idOrganizacion: org.idOrganizacion,
      nombre: 'Sucursal Norte',
      direccion: 'Aristóbulo del Valle 6100',
      activa: true,
    },
  });

  const devPasswordHash = await hashPassword('password123');

  const users = [
    {
      email: 'admin@tienda.com',
      nombre: 'Fausto Verrengia',
      rol: 'ADMINISTRADOR' as const,
      idSucursal: null,
    },
    {
      email: 'encargado@tienda.com',
      nombre: 'Alberto Verrengia',
      rol: 'ENCARGADO' as const,
      idSucursal: centro.idSucursal,
    },
    {
      email: 'norte@tienda.com',
      nombre: 'Sofía Martínez',
      rol: 'ENCARGADO' as const,
      idSucursal: norte.idSucursal,
    },
  ];

  const userByEmail = new Map<string, number>();
  for (const user of users) {
    const row = await prisma.usuario.upsert({
      where: { email: user.email },
      update: {
        nombre: user.nombre,
        rol: user.rol,
        idSucursal: user.idSucursal,
        activo: true,
        intentosFallidos: 0,
        bloqueadoHasta: null,
      },
      create: {
        idOrganizacion: org.idOrganizacion,
        idSucursal: user.idSucursal,
        nombre: user.nombre,
        email: user.email,
        passwordHash: devPasswordHash,
        rol: user.rol,
        activo: true,
      },
    });
    userByEmail.set(user.email, row.idUsuario);
  }

  // Catálogo base (20 productos realistas para probar scroll, filtros y búsqueda)
  const catalogSeed = [
    { nombre: 'Dog Chow Adulto', marca: 'Purina', categoria: 'Perros', pesoBolsaKg: 20 },
    { nombre: 'Pro Plan Cachorro', marca: 'Purina', categoria: 'Perros', pesoBolsaKg: 15 },
    { nombre: 'Royal Canin Urinary', marca: 'Royal Canin', categoria: 'Especialidad', pesoBolsaKg: 3 },
    { nombre: 'Dog Chow Cachorro', marca: 'Purina', categoria: 'Perros', pesoBolsaKg: 15 },
    { nombre: 'Cat Chow Adulto Pescado', marca: 'Purina', categoria: 'Gatos', pesoBolsaKg: 8 },
    { nombre: 'Cat Chow Gatitos', marca: 'Purina', categoria: 'Gatos', pesoBolsaKg: 3 },
    { nombre: 'Excellent Adulto Raza Mediana', marca: 'Purina', categoria: 'Perros', pesoBolsaKg: 20 },
    { nombre: 'Excellent Gato Esterilizado', marca: 'Purina', categoria: 'Gatos', pesoBolsaKg: 7.5 },
    { nombre: 'Royal Canin Mini Adulto', marca: 'Royal Canin', categoria: 'Perros', pesoBolsaKg: 7.5 },
    { nombre: 'Royal Canin Maxi Adulto', marca: 'Royal Canin', categoria: 'Perros', pesoBolsaKg: 15 },
    { nombre: 'Royal Canin Fit 32', marca: 'Royal Canin', categoria: 'Gatos', pesoBolsaKg: 7.5 },
    { nombre: 'Sieger Criadores Adulto', marca: 'Sieger', categoria: 'Perros', pesoBolsaKg: 20 },
    { nombre: 'Sieger Cachorro Mordida Chica', marca: 'Sieger', categoria: 'Perros', pesoBolsaKg: 12 },
    { nombre: 'Old Prince Cordero y Arroz', marca: 'Old Prince', categoria: 'Perros', pesoBolsaKg: 15 },
    { nombre: 'Old Prince Equilibrium Gato', marca: 'Old Prince', categoria: 'Gatos', pesoBolsaKg: 7.5 },
    { nombre: 'VitalCan Complete Perro Adulto', marca: 'VitalCan', categoria: 'Perros', pesoBolsaKg: 20 },
    { nombre: 'VitalCan Balanced Gato Adulto', marca: 'VitalCan', categoria: 'Gatos', pesoBolsaKg: 7.5 },
    { nombre: 'Sabrositos Mix Carne y Pollo', marca: 'Sabrositos', categoria: 'Perros', pesoBolsaKg: 20 },
    { nombre: 'Mezcla Canarios y Jilgueros', marca: 'Nelsoni', categoria: 'Aves', pesoBolsaKg: 5 },
    { nombre: 'Alimento Cobayos y Hamsters', marca: 'Nelsoni', categoria: 'Roedores', pesoBolsaKg: 5 },
  ];

  const prodByName = new Map<string, number>();
  for (const item of catalogSeed) {
    const existing = await prisma.producto.findFirst({
      where: {
        idOrganizacion: org.idOrganizacion,
        nombre: item.nombre,
        pesoBolsaKg: new Prisma.Decimal(item.pesoBolsaKg),
      },
    });
    const prod =
      existing ??
      (await prisma.producto.create({
        data: {
          idOrganizacion: org.idOrganizacion,
          nombre: item.nombre,
          marca: item.marca,
          categoria: item.categoria,
          pesoBolsaKg: new Prisma.Decimal(item.pesoBolsaKg).toDecimalPlaces(3),
        },
      }));
    prodByName.set(item.nombre, prod.idProducto);
  }

  // Stock y lotes iniciales por sucursal (idempotente: solo carga si esa sucursal aún no tiene lotes de ese producto)
  const encCentroId = userByEmail.get('encargado@tienda.com')!;
  const encNorteId = userByEmail.get('norte@tienda.com')!;

  const branchInventorySeed = [
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Dog Chow Adulto',
      precioVentaBolsa: 60000,
      precioVentaKg: 3200,
      stockMinimoKg: 20,
      lotes: [
        { ingresada: 40, restante: 5.5, costoKg: 2000, inicial: true, fecha: '2026-12-01' },
        { ingresada: 40, restante: 40, costoKg: 2150, inicial: false, fecha: '2026-12-02' },
      ],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Pro Plan Cachorro',
      precioVentaBolsa: 72000,
      precioVentaKg: 5100,
      stockMinimoKg: 15,
      lotes: [{ ingresada: 15, restante: 8, costoKg: 3400, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Royal Canin Urinary',
      precioVentaBolsa: 38500,
      precioVentaKg: null,
      stockMinimoKg: 6,
      lotes: [{ ingresada: 12, restante: 12, costoKg: 9500, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: norte.idSucursal,
      idUsuario: encNorteId,
      producto: 'Dog Chow Adulto',
      precioVentaBolsa: 61000,
      precioVentaKg: 3250,
      stockMinimoKg: 20,
      lotes: [{ ingresada: 60, restante: 60, costoKg: 2100, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: norte.idSucursal,
      idUsuario: encNorteId,
      producto: 'Pro Plan Cachorro',
      precioVentaBolsa: 73000,
      precioVentaKg: 5200,
      stockMinimoKg: 15,
      lotes: [{ ingresada: 30, restante: 22, costoKg: 3450, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: norte.idSucursal,
      idUsuario: encNorteId,
      producto: 'Cat Chow Adulto Pescado',
      precioVentaBolsa: 32500,
      precioVentaKg: 4350,
      stockMinimoKg: 8,
      lotes: [{ ingresada: 24, restante: 16, costoKg: 2950, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: norte.idSucursal,
      idUsuario: encNorteId,
      producto: 'Royal Canin Mini Adulto',
      precioVentaBolsa: 53000,
      precioVentaKg: 7300,
      stockMinimoKg: 10,
      lotes: [{ ingresada: 15, restante: 6, costoKg: 4950, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: norte.idSucursal,
      idUsuario: encNorteId,
      producto: 'Sabrositos Mix Carne y Pollo',
      precioVentaBolsa: 36500,
      precioVentaKg: 2000,
      stockMinimoKg: 20,
      lotes: [{ ingresada: 40, restante: 30, costoKg: 1320, inicial: true, fecha: '2026-12-01' }],
    },
    // 17 productos adicionales en Sucursal Centro para pruebas de navegación
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Dog Chow Cachorro',
      precioVentaBolsa: 49500,
      precioVentaKg: 3500,
      stockMinimoKg: 15,
      lotes: [{ ingresada: 30, restante: 30, costoKg: 2350, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Cat Chow Adulto Pescado',
      precioVentaBolsa: 32000,
      precioVentaKg: 4300,
      stockMinimoKg: 8,
      lotes: [{ ingresada: 24, restante: 18.5, costoKg: 2900, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Cat Chow Gatitos',
      precioVentaBolsa: 14500,
      precioVentaKg: null,
      stockMinimoKg: 6,
      lotes: [{ ingresada: 12, restante: 9, costoKg: 3300, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Excellent Adulto Raza Mediana',
      precioVentaBolsa: 68000,
      precioVentaKg: 3650,
      stockMinimoKg: 20,
      lotes: [{ ingresada: 40, restante: 26, costoKg: 2450, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Excellent Gato Esterilizado',
      precioVentaBolsa: 39000,
      precioVentaKg: 5400,
      stockMinimoKg: 10,
      lotes: [{ ingresada: 15, restante: 7.5, costoKg: 3700, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Royal Canin Mini Adulto',
      precioVentaBolsa: 52000,
      precioVentaKg: 7200,
      stockMinimoKg: 7.5,
      lotes: [{ ingresada: 15, restante: 11, costoKg: 4900, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Royal Canin Maxi Adulto',
      precioVentaBolsa: 89000,
      precioVentaKg: 6200,
      stockMinimoKg: 15,
      lotes: [{ ingresada: 30, restante: 22.5, costoKg: 4300, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Royal Canin Fit 32',
      precioVentaBolsa: 54000,
      precioVentaKg: 7500,
      stockMinimoKg: 7.5,
      lotes: [{ ingresada: 15, restante: 6, costoKg: 5100, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Sieger Criadores Adulto',
      precioVentaBolsa: 64000,
      precioVentaKg: 3400,
      stockMinimoKg: 20,
      lotes: [{ ingresada: 40, restante: 35, costoKg: 2300, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Sieger Cachorro Mordida Chica',
      precioVentaBolsa: 46000,
      precioVentaKg: 4000,
      stockMinimoKg: 12,
      lotes: [{ ingresada: 24, restante: 16, costoKg: 2700, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Old Prince Cordero y Arroz',
      precioVentaBolsa: 58000,
      precioVentaKg: 4100,
      stockMinimoKg: 15,
      lotes: [{ ingresada: 30, restante: 19, costoKg: 2800, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Old Prince Equilibrium Gato',
      precioVentaBolsa: 36500,
      precioVentaKg: 5100,
      stockMinimoKg: 7.5,
      lotes: [{ ingresada: 15, restante: 12, costoKg: 3500, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'VitalCan Complete Perro Adulto',
      precioVentaBolsa: 48000,
      precioVentaKg: 2600,
      stockMinimoKg: 20,
      lotes: [{ ingresada: 60, restante: 42, costoKg: 1750, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'VitalCan Balanced Gato Adulto',
      precioVentaBolsa: 33000,
      precioVentaKg: 4600,
      stockMinimoKg: 7.5,
      lotes: [{ ingresada: 15, restante: 10.5, costoKg: 3150, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Sabrositos Mix Carne y Pollo',
      precioVentaBolsa: 36000,
      precioVentaKg: 1950,
      stockMinimoKg: 20,
      lotes: [{ ingresada: 40, restante: 28, costoKg: 1300, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Mezcla Canarios y Jilgueros',
      precioVentaBolsa: 12500,
      precioVentaKg: 2700,
      stockMinimoKg: 5,
      lotes: [{ ingresada: 10, restante: 7.5, costoKg: 1800, inicial: true, fecha: '2026-12-01' }],
    },
    {
      idSucursal: centro.idSucursal,
      idUsuario: encCentroId,
      producto: 'Alimento Cobayos y Hamsters',
      precioVentaBolsa: 13800,
      precioVentaKg: 2950,
      stockMinimoKg: 5,
      lotes: [{ ingresada: 10, restante: 4, costoKg: 1950, inicial: true, fecha: '2026-12-01' }],
    },
  ];

  let lotesCreados = 0;
  for (const entry of branchInventorySeed) {
    const idProducto = prodByName.get(entry.producto)!;
    const existingLotes = await prisma.lote.count({
      where: { idSucursal: entry.idSucursal, idProducto },
    });
    if (existingLotes > 0) continue;

    const totalDisponible = entry.lotes.reduce(
      (acc, l) => acc.plus(l.restante),
      new Prisma.Decimal(0),
    );

    await prisma.$transaction(async (tx) => {
      await tx.stockSucursal.upsert({
        where: { idSucursal_idProducto: { idSucursal: entry.idSucursal, idProducto } },
        create: {
          idSucursal: entry.idSucursal,
          idProducto,
          cantidadDisponibleKg: totalDisponible.toDecimalPlaces(3),
          precioVentaBolsa: new Prisma.Decimal(entry.precioVentaBolsa).toDecimalPlaces(2),
          precioVentaKg:
            entry.precioVentaKg != null
              ? new Prisma.Decimal(entry.precioVentaKg).toDecimalPlaces(2)
              : null,
          stockMinimoKg: new Prisma.Decimal(entry.stockMinimoKg).toDecimalPlaces(3),
          activo: true,
        },
        update: {},
      });

      for (const l of entry.lotes) {
        const expDate = new Date(`${l.fecha}T00:00:00.000Z`);
        expDate.setMonth(expDate.getMonth() + 6);
        await tx.lote.create({
          data: {
            idProducto,
            idSucursal: entry.idSucursal,
            idUsuario: entry.idUsuario,
            cantidadIngresadaKg: new Prisma.Decimal(l.ingresada).toDecimalPlaces(3),
            cantidadRestanteKg: new Prisma.Decimal(l.restante).toDecimalPlaces(3),
            precioCompraKg: new Prisma.Decimal(l.costoKg).toDecimalPlaces(2),
            esStockInicial: l.inicial,
            fechaIngreso: new Date(`${l.fecha}T00:00:00.000Z`),
            fechaVencimiento: expDate,
          },
        });
        lotesCreados += 1;
      }
    });
  }

  // Nomenclador estándar de conceptos de gasto (idempotente)
  const conceptosBase = [
    'Alquiler',
    'Energía eléctrica',
    'Agua',
    'Internet / Teléfono',
    'Sueldos',
    'Impuestos / Monotributo',
    'Fletes / Envíos',
    'Mantenimiento',
    'Otros',
  ];
  await prisma.conceptoGasto.createMany({
    data: conceptosBase.map((nombre) => ({ idOrganizacion: org.idOrganizacion, nombre })),
    skipDuplicates: true,
  });
  const conceptosRows = await prisma.conceptoGasto.findMany({
    where: { idOrganizacion: org.idOrganizacion },
  });
  const conceptoByName = new Map(conceptosRows.map((c) => [c.nombre, c.idConcepto]));

  // Ventas históricas (2026-11 y 2026-12) con CONSUMO_LOTE FIFO para reportes y estadísticas
  async function seedVentasSucursal(
    idSucursal: number,
    idUsuario: number,
    plan: {
      fecha: string;
      producto: string;
      formato: 'BOLSA' | 'KG';
      cantidad: number;
      kg: number;
      precioAplicado: number;
      descuento: number;
    }[],
  ) {
    let count = 0;
    for (const v of plan) {
      const fechaDate = new Date(v.fecha);
      const alreadyExists = await prisma.venta.findFirst({
        where: { idSucursal, fechaHora: fechaDate },
        select: { idVenta: true },
      });
      if (alreadyExists) continue;

      const idProducto = prodByName.get(v.producto);
      if (!idProducto) continue;
      const lote = await prisma.lote.findFirst({
        where: { idSucursal, idProducto },
        orderBy: [{ fechaIngreso: 'asc' }, { idLote: 'asc' }],
      });
      if (!lote) continue;

      const subtotal = new Prisma.Decimal(v.precioAplicado).mul(v.cantidad).toDecimalPlaces(2);
      const venta = await prisma.venta.create({
        data: {
          idSucursal,
          idUsuario,
          fechaHora: fechaDate,
          total: subtotal,
        },
      });
      const det = await prisma.detalleVenta.create({
        data: {
          idVenta: venta.idVenta,
          idProducto,
          formato: v.formato,
          cantidad: new Prisma.Decimal(v.cantidad).toDecimalPlaces(3),
          kgDescontados: new Prisma.Decimal(v.kg).toDecimalPlaces(3),
          precioAplicado: new Prisma.Decimal(v.precioAplicado).toDecimalPlaces(2),
          descuentoPromocion: new Prisma.Decimal(v.descuento).toDecimalPlaces(2),
          subtotal,
        },
      });
      await prisma.consumoLote.create({
        data: {
          idDetalle: det.idDetalle,
          idLote: lote.idLote,
          cantidadConsumidaKg: new Prisma.Decimal(v.kg).toDecimalPlaces(3),
          costoUnitarioKg: lote.precioCompraKg,
        },
      });
      count += 1;
    }
    return count;
  }

  const ventasCentroCreadas = await seedVentasSucursal(centro.idSucursal, encCentroId, [
    { fecha: '2026-11-06T14:20:00-03:00', producto: 'Dog Chow Adulto', formato: 'BOLSA', cantidad: 4, kg: 80, precioAplicado: 58000, descuento: 8000 },
    { fecha: '2026-11-14T11:15:00-03:00', producto: 'Pro Plan Cachorro', formato: 'BOLSA', cantidad: 3, kg: 45, precioAplicado: 71000, descuento: 3000 },
    { fecha: '2026-11-23T18:05:00-03:00', producto: 'Royal Canin Maxi Adulto', formato: 'BOLSA', cantidad: 3, kg: 45, precioAplicado: 89000, descuento: 0 },
    { fecha: '2026-11-28T16:40:00-03:00', producto: 'Cat Chow Adulto Pescado', formato: 'KG', cantidad: 12, kg: 12, precioAplicado: 4300, descuento: 0 },
    { fecha: '2026-12-02T10:30:00-03:00', producto: 'Dog Chow Adulto', formato: 'BOLSA', cantidad: 5, kg: 100, precioAplicado: 60000, descuento: 0 },
    { fecha: '2026-12-04T15:10:00-03:00', producto: 'Pro Plan Cachorro', formato: 'KG', cantidad: 10, kg: 10, precioAplicado: 5000, descuento: 1000 },
    { fecha: '2026-12-06T12:45:00-03:00', producto: 'Royal Canin Urinary', formato: 'BOLSA', cantidad: 6, kg: 18, precioAplicado: 38500, descuento: 0 },
    { fecha: '2026-12-08T17:25:00-03:00', producto: 'Excellent Adulto Raza Mediana', formato: 'BOLSA', cantidad: 4, kg: 80, precioAplicado: 68000, descuento: 0 },
    { fecha: '2026-12-09T11:50:00-03:00', producto: 'Sieger Criadores Adulto', formato: 'BOLSA', cantidad: 3, kg: 60, precioAplicado: 64000, descuento: 0 },
  ]);

  const ventasNorteCreadas = await seedVentasSucursal(norte.idSucursal, encNorteId, [
    { fecha: '2026-11-09T10:15:00-03:00', producto: 'Dog Chow Adulto', formato: 'BOLSA', cantidad: 3, kg: 60, precioAplicado: 60000, descuento: 3000 },
    { fecha: '2026-11-19T16:30:00-03:00', producto: 'Pro Plan Cachorro', formato: 'BOLSA', cantidad: 2, kg: 30, precioAplicado: 73000, descuento: 0 },
    { fecha: '2026-11-26T12:00:00-03:00', producto: 'Sabrositos Mix Carne y Pollo', formato: 'BOLSA', cantidad: 4, kg: 80, precioAplicado: 36500, descuento: 0 },
    { fecha: '2026-12-03T11:20:00-03:00', producto: 'Dog Chow Adulto', formato: 'BOLSA', cantidad: 4, kg: 80, precioAplicado: 61000, descuento: 0 },
    { fecha: '2026-12-05T17:40:00-03:00', producto: 'Royal Canin Mini Adulto', formato: 'BOLSA', cantidad: 3, kg: 22.5, precioAplicado: 53000, descuento: 0 },
    { fecha: '2026-12-08T14:05:00-03:00', producto: 'Cat Chow Adulto Pescado', formato: 'KG', cantidad: 14, kg: 14, precioAplicado: 4350, descuento: 0 },
  ]);

  // Gastos fijos nomenclados (2026-11 y 2026-12)
  async function seedGastosSucursal(
    idSucursal: number,
    items: { concepto: string; descripcion: string; monto: number; periodo: string }[],
  ) {
    const existing = await prisma.gastoFijo.count({ where: { idSucursal } });
    if (existing > 0) return 0;
    for (const g of items) {
      await prisma.gastoFijo.create({
        data: {
          idSucursal,
          idConcepto: conceptoByName.get(g.concepto) ?? null,
          descripcion: g.descripcion,
          monto: new Prisma.Decimal(g.monto).toDecimalPlaces(2),
          periodo: g.periodo,
        },
      });
    }
    return items.length;
  }

  const gastosCentroCreados = await seedGastosSucursal(centro.idSucursal, [
    { concepto: 'Alquiler', descripcion: 'Alquiler local Av. Freyre', monto: 180000, periodo: '2026-11' },
    { concepto: 'Energía eléctrica', descripcion: 'Factura EPE noviembre', monto: 42000, periodo: '2026-11' },
    { concepto: 'Internet / Teléfono', descripcion: 'Fibra óptica + POS', monto: 22000, periodo: '2026-11' },
    { concepto: 'Impuestos / Monotributo', descripcion: 'Monotributo y tasa municipal', monto: 38000, periodo: '2026-11' },
    { concepto: 'Alquiler', descripcion: 'Alquiler local Av. Freyre', monto: 180000, periodo: '2026-12' },
    { concepto: 'Energía eléctrica', descripcion: 'Factura EPE diciembre', monto: 48500, periodo: '2026-12' },
    { concepto: 'Internet / Teléfono', descripcion: 'Fibra óptica + POS', monto: 22000, periodo: '2026-12' },
    { concepto: 'Fletes / Envíos', descripcion: 'Reparto distribuidora Purina', monto: 31000, periodo: '2026-12' },
    { concepto: 'Impuestos / Monotributo', descripcion: 'Monotributo y tasa municipal', monto: 38000, periodo: '2026-12' },
  ]);

  const gastosNorteCreados = await seedGastosSucursal(norte.idSucursal, [
    { concepto: 'Alquiler', descripcion: 'Alquiler sucursal Norte', monto: 145000, periodo: '2026-11' },
    { concepto: 'Energía eléctrica', descripcion: 'Factura EPE noviembre', monto: 34000, periodo: '2026-11' },
    { concepto: 'Alquiler', descripcion: 'Alquiler sucursal Norte', monto: 145000, periodo: '2026-12' },
    { concepto: 'Energía eléctrica', descripcion: 'Factura EPE diciembre', monto: 36500, periodo: '2026-12' },
    { concepto: 'Fletes / Envíos', descripcion: 'Flete semanal depósito Norte', monto: 19500, periodo: '2026-12' },
  ]);

  // Auditorías y cierres de bolsa de muestra
  if ((await prisma.ajusteStock.count({ where: { idSucursal: centro.idSucursal } })) === 0) {
    const dogChowId = prodByName.get('Dog Chow Adulto')!;
    const loteDog = await prisma.lote.findFirst({
      where: { idSucursal: centro.idSucursal, idProducto: dogChowId },
      orderBy: [{ fechaIngreso: 'asc' }, { idLote: 'asc' }],
    });
    if (loteDog) {
      await prisma.ajusteStock.createMany({
        data: [
          {
            idSucursal: centro.idSucursal,
            idProducto: dogChowId,
            idLote: loteDog.idLote,
            idUsuario: encCentroId,
            tipo: 'MERMA_CIERRE_BOLSA',
            cantidadKg: new Prisma.Decimal(0.35),
            stockVirtualKg: new Prisma.Decimal(46.35),
            stockFisicoKg: new Prisma.Decimal(46.0),
            diferenciaKg: new Prisma.Decimal(-0.35),
            motivo: 'Bolsa vacía con resto de polvo al finalizar venta suelta',
            fechaHora: new Date('2026-12-05T19:10:00-03:00'),
          },
          {
            idSucursal: centro.idSucursal,
            idProducto: dogChowId,
            idLote: loteDog.idLote,
            idUsuario: encCentroId,
            tipo: 'AUDITORIA_INVENTARIO',
            cantidadKg: new Prisma.Decimal(0.5),
            stockVirtualKg: new Prisma.Decimal(46.0),
            stockFisicoKg: new Prisma.Decimal(45.5),
            diferenciaKg: new Prisma.Decimal(-0.5),
            motivo: 'Recuento físico semanal depósito',
            fechaHora: new Date('2026-12-08T09:30:00-03:00'),
          },
        ],
      });
    }
  }

  // Anotaciones y contactos iniciales en Sucursal Centro
  if ((await prisma.anotacion.count({ where: { idSucursal: centro.idSucursal } })) === 0) {
    await prisma.anotacion.createMany({
      data: [
        {
          idSucursal: centro.idSucursal,
          idUsuario: encCentroId,
          contenido: 'Llamar a Distribuidora Sur el martes temprano para pedir Pro Plan Cachorro.',
        },
        {
          idSucursal: centro.idSucursal,
          idUsuario: encCentroId,
          contenido: 'Revisar balanza del mostrador principal antes del cierre del viernes.',
        },
      ],
    });
  }
  if ((await prisma.contactoSucursal.count({ where: { idSucursal: centro.idSucursal } })) === 0) {
    await prisma.contactoSucursal.createMany({
      data: [
        {
          idSucursal: centro.idSucursal,
          nombre: 'Distribuidora Sur (Juan)',
          telefono: '342-555-0142',
          detalle: 'Pedidos Purina y Royal Canin los martes',
        },
        {
          idSucursal: centro.idSucursal,
          nombre: 'Flete Express',
          telefono: '342-555-0199',
          detalle: 'Entregas en el día',
        },
      ],
    });
  }

  // Alertas activas de bajo stock consistentes con el inventario sembrado
  const lowStockRows = await prisma.stockSucursal.findMany({
    where: {
      idSucursal: { in: [centro.idSucursal, norte.idSucursal] },
      activo: true,
    },
    include: { producto: { select: { nombre: true } } },
  });
  for (const s of lowStockRows) {
    if (s.cantidadDisponibleKg.lte(s.stockMinimoKg)) {
      const claveUnica = `STOCK_BAJO:${s.idSucursal}:${s.idProducto}`;
      await prisma.alerta.upsert({
        where: { claveUnica },
        create: {
          idOrganizacion: org.idOrganizacion,
          idSucursal: s.idSucursal,
          idProducto: s.idProducto,
          tipo: 'STOCK_BAJO',
          claveUnica,
          mensaje: `${s.producto.nombre} tiene ${Number(s.cantidadDisponibleKg)} kg disponibles (mínimo ${Number(s.stockMinimoKg)} kg).`,
          resuelta: false,
        },
        update: {},
      });
    }
  }

  // Backfill de fechaVencimiento para todos los lotes existentes (idempotente) + uno próximo a vencer
  const lotesSinVenc = await prisma.lote.findMany({
    where: {
      sucursal: { idOrganizacion: org.idOrganizacion },
      fechaVencimiento: null,
    },
    orderBy: [{ fechaIngreso: 'asc' }, { idLote: 'asc' }],
  });
  for (let idx = 0; idx < lotesSinVenc.length; idx++) {
    const lote = lotesSinVenc[idx]!;
    const vto = new Date(lote.fechaIngreso);
    vto.setMonth(vto.getMonth() + 6 + (idx % 4));
    await prisma.lote.update({
      where: { idLote: lote.idLote },
      data: { fechaVencimiento: vto },
    });
  }

  // Asegurar al menos 2 productos con lotes activos próximos a vencer en Sucursal Centro
  const lotesActivosCentro = await prisma.lote.findMany({
    where: {
      idSucursal: centro.idSucursal,
      cantidadRestanteKg: { gt: 0 },
    },
    orderBy: [{ fechaIngreso: 'asc' }, { idLote: 'asc' }],
  });
  const productosMarcados = new Set<number>();
  const fechasCercanas = ['2026-12-22T00:00:00.000Z', '2026-12-26T00:00:00.000Z'];
  for (const lote of lotesActivosCentro) {
    if (productosMarcados.has(lote.idProducto)) continue;
    const fechaTarget = fechasCercanas[productosMarcados.size];
    if (!fechaTarget) break;
    await prisma.lote.update({
      where: { idLote: lote.idLote },
      data: { fechaVencimiento: new Date(fechaTarget) },
    });
    productosMarcados.add(lote.idProducto);
  }

  // Historial inicial de cambios de precios (idempotente)
  const adminUser = await prisma.usuario.findFirst({
    where: { idOrganizacion: org.idOrganizacion, rol: 'ADMINISTRADOR' },
    select: { idUsuario: true },
  });
  if (
    adminUser &&
    (await prisma.historialPrecio.count({ where: { idOrganizacion: org.idOrganizacion } })) === 0
  ) {
    const dogChowId = prodByName.get('Dog Chow Adulto');
    const proPlanId = prodByName.get('Pro Plan Cachorro');
    const histRows = [
      dogChowId
        ? {
            idOrganizacion: org.idOrganizacion,
            idSucursal: centro.idSucursal,
            idProducto: dogChowId,
            idUsuario: adminUser.idUsuario,
            precioBolsaAnterior: new Prisma.Decimal(54000),
            precioBolsaNuevo: new Prisma.Decimal(60000),
            precioKgAnterior: new Prisma.Decimal(3100),
            precioKgNuevo: new Prisma.Decimal(3450),
            variacionBolsaPct: new Prisma.Decimal(11.11),
            variacionKgPct: new Prisma.Decimal(11.29),
            fechaHora: new Date('2026-12-03T14:20:00.000Z'),
          }
        : null,
      proPlanId
        ? {
            idOrganizacion: org.idOrganizacion,
            idSucursal: centro.idSucursal,
            idProducto: proPlanId,
            idUsuario: adminUser.idUsuario,
            precioBolsaAnterior: new Prisma.Decimal(66000),
            precioBolsaNuevo: new Prisma.Decimal(72000),
            precioKgAnterior: new Prisma.Decimal(4700),
            precioKgNuevo: new Prisma.Decimal(5100),
            variacionBolsaPct: new Prisma.Decimal(9.09),
            variacionKgPct: new Prisma.Decimal(8.51),
            fechaHora: new Date('2026-12-06T11:05:00.000Z'),
          }
        : null,
    ].filter((r): r is NonNullable<typeof r> => r !== null);

    if (histRows.length > 0) {
      await prisma.historialPrecio.createMany({ data: histRows });
    }
  }

  console.log(
    `Seed completado: org="${org.nombre}" (#${org.idOrganizacion}), sucursales=[#${centro.idSucursal}, #${norte.idSucursal}], usuarios=${users.length}, productos=${catalogSeed.length}, lotesNuevos=${lotesCreados}, ventasNuevas=${ventasCentroCreadas + ventasNorteCreadas}, gastosNuevos=${gastosCentroCreados + gastosNorteCreados}`,
  );
}

main()
  .catch((err) => {
    console.error('Error ejecutando seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
