import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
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

  for (const user of users) {
    await prisma.usuario.upsert({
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
  }

  console.log(
    `Seed completado: org="${org.nombre}" (#${org.idOrganizacion}), sucursales=[#${centro.idSucursal}, #${norte.idSucursal}], usuarios=${users.length}`,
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
