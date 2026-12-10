import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { app } from '../src/app';
import { signAccessToken } from '../src/lib/jwt';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/prisma';

const RUN = `ops-${Date.now()}`;

describe('Operaciones de Sucursal: Gastos Fijos (CU-11), Anotaciones (CU-10/15) y Contactos', () => {
  let server: Server;
  let baseUrl: string;
  let orgId: number;
  let suc1Id: number;
  let suc2Id: number;
  let enc1Token: string;
  let enc2Token: string;
  let adminToken: string;

  before(async () => {
    const org = await prisma.organizacion.create({ data: { nombre: `Org ${RUN}` } });
    orgId = org.idOrganizacion;

    const [suc1, suc2] = await Promise.all([
      prisma.sucursal.create({ data: { idOrganizacion: orgId, nombre: 'Suc 1', direccion: 'D1' } }),
      prisma.sucursal.create({ data: { idOrganizacion: orgId, nombre: 'Suc 2', direccion: 'D2' } }),
    ]);
    suc1Id = suc1.idSucursal;
    suc2Id = suc2.idSucursal;

    const passHash = await hashPassword('OpsPass123!');
    const [enc1, enc2, admin] = await Promise.all([
      prisma.usuario.create({
        data: {
          idOrganizacion: orgId,
          idSucursal: suc1Id,
          nombre: 'Encargado Uno',
          email: `enc1.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ENCARGADO',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgId,
          idSucursal: suc2Id,
          nombre: 'Encargado Dos',
          email: `enc2.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ENCARGADO',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgId,
          idSucursal: null,
          nombre: 'Admin Ops',
          email: `admin.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ADMINISTRADOR',
        },
      }),
    ]);

    enc1Token = signAccessToken({
      idUsuario: enc1.idUsuario,
      idOrganizacion: orgId,
      idSucursal: suc1Id,
      rol: 'ENCARGADO',
    });
    enc2Token = signAccessToken({
      idUsuario: enc2.idUsuario,
      idOrganizacion: orgId,
      idSucursal: suc2Id,
      rol: 'ENCARGADO',
    });
    adminToken = signAccessToken({
      idUsuario: admin.idUsuario,
      idOrganizacion: orgId,
      idSucursal: null,
      rol: 'ADMINISTRADOR',
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.gastoFijo.deleteMany({ where: { idSucursal: { in: [suc1Id, suc2Id] } } });
    await prisma.conceptoGasto.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.anotacion.deleteMany({ where: { idSucursal: { in: [suc1Id, suc2Id] } } });
    await prisma.contactoSucursal.deleteMany({ where: { idSucursal: { in: [suc1Id, suc2Id] } } });
    await prisma.usuario.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.sucursal.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.organizacion.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.$disconnect();
  });

  it('CU-11: CRUD de gastos fijos, filtro por período y protección IDOR entre sucursales', async () => {
    // Período inválido -> 400
    const badPeriodo = await fetch(`${baseUrl}/sucursales/${suc1Id}/gastos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ descripcion: 'Alquiler', monto: 250000, periodo: '2026-13' }),
    });
    assert.equal(badPeriodo.status, 400);

    // Crear en Suc 1
    const createRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/gastos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ descripcion: 'Alquiler local', monto: 250000.5, periodo: '2026-12' }),
    });
    assert.equal(createRes.status, 201);
    const gasto = (await createRes.json()) as { idGasto: number; monto: number };
    assert.equal(gasto.monto, 250000.5);

    // Listar filtrando por período
    const listRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/gastos?periodo=2026-12`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(listRes.status, 200);
    const list = (await listRes.json()) as { idGasto: number }[];
    assert.equal(list.length, 1);

    // IDOR: Encargado de Suc 2 intentando borrar idGasto de Suc 1 usando su propia URL -> 404
    const idorDelete = await fetch(`${baseUrl}/sucursales/${suc2Id}/gastos/${gasto.idGasto}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${enc2Token}` },
    });
    assert.equal(idorDelete.status, 404);

    // Editar y eliminar desde Suc 1
    const patchRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/gastos/${gasto.idGasto}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ monto: 260000 }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal(((await patchRes.json()) as { monto: number }).monto, 260000);

    const delRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/gastos/${gasto.idGasto}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(delRes.status, 204);
  });

  it('Costos nomenclados: precarga conceptos estándar, alta sin duplicados y gasto por idConcepto + filtro anual', async () => {
    const conceptosRes = await fetch(`${baseUrl}/conceptos-gasto`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(conceptosRes.status, 200);
    const conceptos = (await conceptosRes.json()) as { idConcepto: number; nombre: string }[];
    assert.ok(conceptos.length >= 9);
    const alquiler = conceptos.find((c) => c.nombre === 'Alquiler');
    assert.ok(alquiler);

    // Duplicado por mayúsculas/minúsculas -> 409
    const dupRes = await fetch(`${baseUrl}/conceptos-gasto`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: 'alquiler' }),
    });
    assert.equal(dupRes.status, 409);

    // Alta de concepto nuevo
    const newConcRes = await fetch(`${baseUrl}/conceptos-gasto`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: 'Seguridad y alarma' }),
    });
    assert.equal(newConcRes.status, 201);
    const seg = (await newConcRes.json()) as { idConcepto: number; nombre: string };
    assert.equal(seg.nombre, 'Seguridad y alarma');

    // Gasto nomenclado sin descripción -> hereda nombre del concepto
    const g1Res = await fetch(`${baseUrl}/sucursales/${suc1Id}/gastos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ idConcepto: seg.idConcepto, monto: 38000, periodo: '2026-11' }),
    });
    assert.equal(g1Res.status, 201);
    const g1 = (await g1Res.json()) as {
      idGasto: number;
      idConcepto: number;
      conceptoNombre: string;
      descripcion: string;
    };
    assert.equal(g1.idConcepto, seg.idConcepto);
    assert.equal(g1.conceptoNombre, 'Seguridad y alarma');
    assert.equal(g1.descripcion, 'Seguridad y alarma');

    // Filtro por año ?anio=2026
    const anualRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/gastos?anio=2026`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(anualRes.status, 200);
    const anuales = (await anualRes.json()) as { idGasto: number }[];
    assert.ok(anuales.some((g) => g.idGasto === g1.idGasto));

    // Limpiar gasto creado
    await fetch(`${baseUrl}/sucursales/${suc1Id}/gastos/${g1.idGasto}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
  });

  it('CU-10/15: CRUD de anotaciones con límite 2000 chars y orden descendente', async () => {
    const tooLong = await fetch(`${baseUrl}/sucursales/${suc1Id}/anotaciones`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contenido: 'a'.repeat(2001) }),
    });
    assert.equal(tooLong.status, 400);

    const r1 = await fetch(`${baseUrl}/sucursales/${suc1Id}/anotaciones`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contenido: 'Primera nota' }),
    });
    assert.equal(r1.status, 201);
    const a1 = (await r1.json()) as { idAnotacion: number; autorNombre: string };
    assert.equal(a1.autorNombre, 'Encargado Uno');

    const r2 = await fetch(`${baseUrl}/sucursales/${suc1Id}/anotaciones`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contenido: 'Segunda nota' }),
    });
    assert.equal(r2.status, 201);

    const listRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/anotaciones`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(listRes.status, 200);
    const notas = (await listRes.json()) as { contenido: string }[];
    assert.equal(notas[0]?.contenido, 'Segunda nota');

    const patchRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/anotaciones/${a1.idAnotacion}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contenido: 'Primera nota editada' }),
    });
    assert.equal(patchRes.status, 200);

    const delRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/anotaciones/${a1.idAnotacion}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(delRes.status, 204);
  });

  it('Contactos de sucursal: crear, listar, eliminar y bloqueo cross-branch 403', async () => {
    const createRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/contactos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Distribuidora Purina',
        telefono: '342-5551234',
        detalle: 'Pedidos lunes y jueves',
      }),
    });
    assert.equal(createRes.status, 201);
    const contacto = (await createRes.json()) as { idContacto: number; detalle: string };
    assert.equal(contacto.detalle, 'Pedidos lunes y jueves');

    const forbiddenRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/contactos`, {
      headers: { Authorization: `Bearer ${enc2Token}` },
    });
    assert.equal(forbiddenRes.status, 403);

    const delRes = await fetch(
      `${baseUrl}/sucursales/${suc1Id}/contactos/${contacto.idContacto}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${enc1Token}` },
      },
    );
    assert.equal(delRes.status, 204);
  });
});
