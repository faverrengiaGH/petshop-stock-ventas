import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { app } from '../src/app';
import { HttpError } from '../src/lib/errors';
import { signAccessToken, verifyAccessToken } from '../src/lib/jwt';
import { hashPassword, verifyPassword } from '../src/lib/password';
import { assertSucursalAccess } from '../src/middlewares/auth';
import { prisma } from '../src/prisma';

const TEST_RUN = `test-${Date.now()}`;

describe('Auth CU-02, RN-02-2 y Multi-Tenant', () => {
  let server: Server;
  let baseUrl: string;
  let orgAId: number;
  let orgBId: number;
  let sucursalA1Id: number;
  let sucursalA2Id: number;
  let sucursalB1Id: number;
  const createdUserIds: number[] = [];

  const adminEmail = `admin.${TEST_RUN}@test.local`;
  const encargadoEmail = `encargado.${TEST_RUN}@test.local`;
  const lockedEmail = `locked.${TEST_RUN}@test.local`;
  const inactiveEmail = `inactive.${TEST_RUN}@test.local`;
  const validPassword = 'PasswordSegura123!';

  before(async () => {
    const orgA = await prisma.organizacion.create({ data: { nombre: `OrgA ${TEST_RUN}` } });
    const orgB = await prisma.organizacion.create({ data: { nombre: `OrgB ${TEST_RUN}` } });
    orgAId = orgA.idOrganizacion;
    orgBId = orgB.idOrganizacion;

    const sucA1 = await prisma.sucursal.create({
      data: { idOrganizacion: orgAId, nombre: 'Centro Test', direccion: 'Calle 1' },
    });
    const sucA2 = await prisma.sucursal.create({
      data: { idOrganizacion: orgAId, nombre: 'Norte Test', direccion: 'Calle 2' },
    });
    const sucB1 = await prisma.sucursal.create({
      data: { idOrganizacion: orgBId, nombre: 'Otra Org', direccion: 'Calle 99' },
    });
    sucursalA1Id = sucA1.idSucursal;
    sucursalA2Id = sucA2.idSucursal;
    sucursalB1Id = sucB1.idSucursal;

    const passwordHash = await hashPassword(validPassword);

    const usuarios = await Promise.all([
      prisma.usuario.create({
        data: {
          idOrganizacion: orgAId,
          idSucursal: null,
          nombre: 'Admin Test',
          email: adminEmail,
          passwordHash,
          rol: 'ADMINISTRADOR',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgAId,
          idSucursal: sucursalA1Id,
          nombre: 'Encargado Test',
          email: encargadoEmail,
          passwordHash,
          rol: 'ENCARGADO',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgAId,
          idSucursal: sucursalA1Id,
          nombre: 'Locked Test',
          email: lockedEmail,
          passwordHash,
          rol: 'ENCARGADO',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgAId,
          idSucursal: sucursalA1Id,
          nombre: 'Inactive Test',
          email: inactiveEmail,
          passwordHash,
          rol: 'ENCARGADO',
          activo: false,
        },
      }),
    ]);

    for (const u of usuarios) createdUserIds.push(u.idUsuario);

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.usuario.deleteMany({ where: { idUsuario: { in: createdUserIds } } });
    await prisma.sucursal.deleteMany({
      where: { idSucursal: { in: [sucursalA1Id, sucursalA2Id, sucursalB1Id] } },
    });
    await prisma.organizacion.deleteMany({
      where: { idOrganizacion: { in: [orgAId, orgBId] } },
    });
    await prisma.$disconnect();
  });

  it('hashPassword genera hashes con sal distinta y verifyPassword valida correctamente', async () => {
    const h1 = await hashPassword('mi-clave-segura');
    const h2 = await hashPassword('mi-clave-segura');
    assert.notEqual(h1, h2);
    assert.equal(await verifyPassword('mi-clave-segura', h1), true);
    assert.equal(await verifyPassword('otra-clave', h1), false);
    assert.equal(await verifyPassword('mi-clave-segura', 'formato-invalido'), false);
  });

  it('signAccessToken y verifyAccessToken rechazan tokens adulterados', () => {
    const token = signAccessToken({
      idUsuario: 1,
      idOrganizacion: 2,
      idSucursal: 3,
      rol: 'ENCARGADO',
    });
    const decoded = verifyAccessToken(token);
    assert.deepEqual(decoded, {
      idUsuario: 1,
      idOrganizacion: 2,
      idSucursal: 3,
      rol: 'ENCARGADO',
    });
    assert.equal(verifyAccessToken(`${token}tampered`), null);
  });

  it('POST /auth/login autentica ENCARGADO y GET /auth/me devuelve su contexto', async () => {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `  ${encargadoEmail.toUpperCase()}  `, password: validPassword }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = (await loginRes.json()) as {
      token: string;
      usuario: {
        idOrganizacion: number;
        idSucursal: number | null;
        sucursalNombre: string;
        rol: string;
      };
    };
    assert.ok(loginBody.token);
    assert.equal(loginBody.usuario.idOrganizacion, orgAId);
    assert.equal(loginBody.usuario.idSucursal, sucursalA1Id);
    assert.equal(loginBody.usuario.sucursalNombre, 'Centro Test');
    assert.equal(loginBody.usuario.rol, 'ENCARGADO');

    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as {
      organizacion: { idOrganizacion: number };
      sucursal: { idSucursal: number };
    };
    assert.equal(meBody.organizacion.idOrganizacion, orgAId);
    assert.equal(meBody.sucursal.idSucursal, sucursalA1Id);
  });

  it('GET /auth/me rechaza sin token con 401', async () => {
    const res = await fetch(`${baseUrl}/auth/me`);
    assert.equal(res.status, 401);
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(body.error.code, 'NO_AUTENTICADO');
  });

  it('POST /auth/login rechaza campos vacíos con 400 VALIDACION_ERROR', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: '', password: '' }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(body.error.code, 'VALIDACION_ERROR');
  });

  it('RN-02-2 bloquea 15 minutos con 423 al 5.º intento fallido consecutivo', async () => {
    for (let i = 1; i <= 4; i++) {
      const res = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: lockedEmail, password: 'clave-incorrecta' }),
      });
      assert.equal(res.status, 401, `Intento ${i} debe devolver 401`);
    }

    const fifth = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: lockedEmail, password: 'clave-incorrecta' }),
    });
    assert.equal(fifth.status, 423);
    const fifthBody = (await fifth.json()) as { error: { code: string } };
    assert.equal(fifthBody.error.code, 'CUENTA_BLOQUEADA_15_MIN');

    // Incluso con la clave correcta debe seguir bloqueado mientras dure el bloqueo
    const whileLocked = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: lockedEmail, password: validPassword }),
    });
    assert.equal(whileLocked.status, 423);
  });

  it('POST /auth/login rechaza cuenta inactiva con 403 CUENTA_INACTIVA', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: inactiveEmail, password: validPassword }),
    });
    assert.equal(res.status, 403);
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(body.error.code, 'CUENTA_INACTIVA');
  });

  it('assertSucursalAccess impone aislamiento por sucursal y multi-tenant', async () => {
    const encargadoAuth = {
      idUsuario: 1,
      idOrganizacion: orgAId,
      idSucursal: sucursalA1Id,
      rol: 'ENCARGADO' as const,
    };
    const adminAuth = {
      idUsuario: 2,
      idOrganizacion: orgAId,
      idSucursal: null,
      rol: 'ADMINISTRADOR' as const,
    };

    await assert.doesNotReject(() => assertSucursalAccess(encargadoAuth, sucursalA1Id));
    await assert.rejects(
      () => assertSucursalAccess(encargadoAuth, sucursalA2Id),
      (err: unknown) => err instanceof HttpError && err.status === 403,
    );

    await assert.doesNotReject(() => assertSucursalAccess(adminAuth, sucursalA1Id));
    await assert.doesNotReject(() => assertSucursalAccess(adminAuth, sucursalA2Id));
    await assert.rejects(
      () => assertSucursalAccess(adminAuth, sucursalB1Id),
      (err: unknown) => err instanceof HttpError && err.status === 403,
    );
  });

  it('requireAuth revoca de inmediato un JWT ya emitido si el usuario pasa a inactivo', async () => {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: encargadoEmail, password: validPassword }),
    });
    assert.equal(loginRes.status, 200);
    const { token, usuario } = (await loginRes.json()) as {
      token: string;
      usuario: { idUsuario: number };
    };

    const okBefore = await fetch(`${baseUrl}/productos`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(okBefore.status, 200);

    await prisma.usuario.update({
      where: { idUsuario: usuario.idUsuario },
      data: { activo: false },
    });

    const rejectedAfter = await fetch(`${baseUrl}/productos`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(rejectedAfter.status, 403);
    assert.equal(
      ((await rejectedAfter.json()) as { error: { code: string } }).error.code,
      'CUENTA_INACTIVA',
    );
  });
});
