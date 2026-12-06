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

  // Catálogo base alineado con apps/mobile-web/src/services/mockData.ts
  const catalogSeed = [
    { nombre: 'Dog Chow Adulto', marca: 'Purina', categoria: 'Perros', pesoBolsaKg: 20 },
    { nombre: 'Pro Plan Cachorro', marca: 'Purina', categoria: 'Perros', pesoBolsaKg: 15 },
    { nombre: 'Royal Canin Urinary', marca: 'Royal Canin', categoria: 'Especialidad', pesoBolsaKg: 3 },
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
          },
        });
        lotesCreados += 1;
      }
    });
  }

  console.log(
    `Seed completado: org="${org.nombre}" (#${org.idOrganizacion}), sucursales=[#${centro.idSucursal}, #${norte.idSucursal}], usuarios=${users.length}, productos=${catalogSeed.length}, lotesNuevos=${lotesCreados}`,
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
