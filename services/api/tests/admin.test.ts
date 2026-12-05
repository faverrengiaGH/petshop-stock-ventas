import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { app } from '../src/app';
import { signAccessToken } from '../src/lib/jwt';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/prisma';

const RUN = `admin-${Date.now()}`;

describe('Administración: Sucursales (CU-12/16/17) y Encargados (CU-13/18/19)', () => {
  let server: Server;
  let baseUrl: string;
  let orgAId: number;
  let orgBId: number;
  let adminAToken: string;
  let adminBToken: string;
  let encargadoAToken: string;
  let sucAInicialId: number;
  let sucBId: number;

  before(async () => {
    const orgA = await prisma.organizacion.create({ data: { nombre: `OrgA ${RUN}` } });
    const orgB = await prisma.organizacion.create({ data: { nombre: `OrgB ${RUN}` } });
    orgAId = orgA.idOrganizacion;
    orgBId = orgB.idOrganizacion;

    const sucA = await prisma.sucursal.create({
      data: { idOrganizacion: orgAId, nombre: 'Base A', direccion: 'Av. A 100' },
    });
    const sucB = await prisma.sucursal.create({
      data: { idOrganizacion: orgBId, nombre: 'Base B', direccion: 'Av. B 200' },
    });
    sucAInicialId = sucA.idSucursal;
    sucBId = sucB.idSucursal;

    const passHash = await hashPassword('AdminPass123!');
    const [adminA, adminB, encargadoA] = await Promise.all([
      prisma.usuario.create({
        data: {
          idOrganizacion: orgAId,
          idSucursal: null,
          nombre: 'Admin A',
          email: `admin-a.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ADMINISTRADOR',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgBId,
          idSucursal: null,
          nombre: 'Admin B',
          email: `admin-b.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ADMINISTRADOR',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgAId,
          idSucursal: sucAInicialId,
          nombre: 'Encargado Base A',
          email: `enc-a.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ENCARGADO',
        },
      }),
    ]);

    adminAToken = signAccessToken({
      idUsuario: adminA.idUsuario,
      idOrganizacion: orgAId,
      idSucursal: null,
      rol: 'ADMINISTRADOR',
    });
    adminBToken = signAccessToken({
      idUsuario: adminB.idUsuario,
      idOrganizacion: orgBId,
      idSucursal: null,
      rol: 'ADMINISTRADOR',
    });
    encargadoAToken = signAccessToken({
      idUsuario: encargadoA.idUsuario,
      idOrganizacion: orgAId,
      idSucursal: sucAInicialId,
      rol: 'ENCARGADO',
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.usuario.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.sucursal.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.organizacion.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.$disconnect();
  });

  it('bloquea a ENCARGADO en /sucursales y /encargados con 403', async () => {
    const r1 = await fetch(`${baseUrl}/sucursales`, {
      headers: { Authorization: `Bearer ${encargadoAToken}` },
    });
    const r2 = await fetch(`${baseUrl}/encargados`, {
      headers: { Authorization: `Bearer ${encargadoAToken}` },
    });
    assert.equal(r1.status, 403);
    assert.equal(r2.status, 403);
  });

  it('CU-12/16: crea, lista, edita sucursal y rechaza nombre duplicado en la misma org', async () => {
    const createRes = await fetch(`${baseUrl}/sucursales`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nombre: 'Sucursal Este', direccion: 'Bv. Gálvez 1200' }),
    });
    assert.equal(createRes.status, 201);
    const creada = (await createRes.json()) as { idSucursal: number; nombre: string; activa: boolean };
    assert.equal(creada.nombre, 'Sucursal Este');
    assert.equal(creada.activa, true);

    // Duplicada en la misma org -> 409
    const dupRes = await fetch(`${baseUrl}/sucursales`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nombre: 'Sucursal Este', direccion: 'Otra dirección' }),
    });
    assert.equal(dupRes.status, 409);
    assert.equal(((await dupRes.json()) as { error: { code: string } }).error.code, 'SUCURSAL_DUPLICADA');

    // Mismo nombre en otra org -> permitido (multi-tenant)
    const otherOrgRes = await fetch(`${baseUrl}/sucursales`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminBToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nombre: 'Sucursal Este', direccion: 'Dir Org B' }),
    });
    assert.equal(otherOrgRes.status, 201);

    // Editar dirección
    const patchRes = await fetch(`${baseUrl}/sucursales/${creada.idSucursal}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ direccion: 'Bv. Gálvez 1500' }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal(((await patchRes.json()) as { direccion: string }).direccion, 'Bv. Gálvez 1500');

    // Admin B no puede editar sucursal de Org A -> 404
    const crossRes = await fetch(`${baseUrl}/sucursales/${creada.idSucursal}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminBToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nombre: 'Hackeada' }),
    });
    assert.equal(crossRes.status, 404);
  });

  it('CU-13/18/19: alta, edición con reset de contraseña, baja lógica y aislamiento multi-tenant de encargados', async () => {
    const emailNuevo = `nuevo-enc.${RUN}@test.local`;

    // Contraseña corta (<8) -> 400
    const weakRes = await fetch(`${baseUrl}/encargados`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nombre: 'Juan Pérez',
        email: emailNuevo,
        password: '123',
        idSucursal: sucAInicialId,
      }),
    });
    assert.equal(weakRes.status, 400);

    // Sucursal de otra org -> 404
    const foreignBranchRes = await fetch(`${baseUrl}/encargados`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nombre: 'Juan Pérez',
        email: emailNuevo,
        password: 'ClaveValida123',
        idSucursal: sucBId,
      }),
    });
    assert.equal(foreignBranchRes.status, 404);

    // Alta válida -> 201
    const createRes = await fetch(`${baseUrl}/encargados`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nombre: 'Juan Pérez',
        email: emailNuevo,
        password: 'ClaveValida123',
        idSucursal: sucAInicialId,
      }),
    });
    assert.equal(createRes.status, 201);
    const enc = (await createRes.json()) as {
      idUsuario: number;
      rol: string;
      sucursalNombre: string;
      passwordHash?: string;
    };
    assert.equal(enc.rol, 'ENCARGADO');
    assert.equal(enc.sucursalNombre, 'Base A');
    assert.equal(enc.passwordHash, undefined);

    // Reset de contraseña en PATCH y login con nueva clave
    const patchRes = await fetch(`${baseUrl}/encargados/${enc.idUsuario}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nombre: 'Juan P. Actualizado', password: 'NuevaClave456' }),
    });
    assert.equal(patchRes.status, 200);

    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailNuevo, password: 'NuevaClave456' }),
    });
    assert.equal(loginRes.status, 200);

    // Baja lógica (CU-19): sin confirmar -> 409; confirmada -> 200 y ya no puede loguearse
    const unconfirmedBaja = await fetch(`${baseUrl}/encargados/${enc.idUsuario}/baja`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ confirmado: false }),
    });
    assert.equal(unconfirmedBaja.status, 409);

    const confirmedBaja = await fetch(`${baseUrl}/encargados/${enc.idUsuario}/baja`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ confirmado: true }),
    });
    assert.equal(confirmedBaja.status, 200);
    assert.equal(((await confirmedBaja.json()) as { activo: boolean }).activo, false);

    const loginAfterBaja = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailNuevo, password: 'NuevaClave456' }),
    });
    assert.equal(loginAfterBaja.status, 403);
  });

  it('CU-17 (RN-17-2 y RN-17-3): exige confirmación si hay encargados activos y desactiva ambos en transacción', async () => {
    const warnRes = await fetch(`${baseUrl}/sucursales/${sucAInicialId}/baja`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ confirmado: false }),
    });
    assert.equal(warnRes.status, 409);
    const warnBody = (await warnRes.json()) as {
      error: { code: string; details: { encargadosActivos: number } };
    };
    assert.equal(warnBody.error.code, 'CONFIRMACION_REQUERIDA');
    assert.ok(warnBody.error.details.encargadosActivos >= 1);

    const bajaRes = await fetch(`${baseUrl}/sucursales/${sucAInicialId}/baja`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ confirmado: true }),
    });
    assert.equal(bajaRes.status, 200);
    const bajaBody = (await bajaRes.json()) as {
      sucursal: { activa: boolean };
      encargadosDesactivados: number;
    };
    assert.equal(bajaBody.sucursal.activa, false);
    assert.ok(bajaBody.encargadosDesactivados >= 1);

    const activosRestantes = await prisma.usuario.count({
      where: { idSucursal: sucAInicialId, rol: 'ENCARGADO', activo: true },
    });
    assert.equal(activosRestantes, 0);
  });
});
