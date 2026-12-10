import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { app } from '../src/app';
import { signAccessToken } from '../src/lib/jwt';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/prisma';

describe('Anulación de ventas, Método de pago, Transferencias, Vencimientos e Historial de Precios', () => {
  let server: Server;
  let baseUrl: string;
  let orgId: number;
  let sucAId: number;
  let sucBId: number;
  let adminToken: string;
  let encToken: string;
  let prodId: number;

  before(async () => {
    const org = await prisma.organizacion.create({
      data: { nombre: `Org Test Extra ${Date.now()}` },
    });
    orgId = org.idOrganizacion;

    const [sucA, sucB] = await Promise.all([
      prisma.sucursal.create({
        data: { idOrganizacion: orgId, nombre: 'Centro Extra', direccion: 'Av 1' },
      }),
      prisma.sucursal.create({
        data: { idOrganizacion: orgId, nombre: 'Norte Extra', direccion: 'Av 2' },
      }),
    ]);
    sucAId = sucA.idSucursal;
    sucBId = sucB.idSucursal;

    const passwordHash = await hashPassword('Test1234!');
    const [admin, enc] = await Promise.all([
      prisma.usuario.create({
        data: {
          idOrganizacion: orgId,
          nombre: 'Admin Extra',
          email: `admin-extra-${Date.now()}@test.com`,
          passwordHash,
          rol: 'ADMINISTRADOR',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgId,
          idSucursal: sucAId,
          nombre: 'Encargado Extra',
          email: `enc-extra-${Date.now()}@test.com`,
          passwordHash,
          rol: 'ENCARGADO',
        },
      }),
    ]);

    adminToken = signAccessToken({
      idUsuario: admin.idUsuario,
      idOrganizacion: orgId,
      idSucursal: null,
      rol: 'ADMINISTRADOR',
    });
    encToken = signAccessToken({
      idUsuario: enc.idUsuario,
      idOrganizacion: orgId,
      idSucursal: sucAId,
      rol: 'ENCARGADO',
    });

    const prod = await prisma.producto.create({
      data: {
        idOrganizacion: orgId,
        nombre: 'Alimento Test Vencimiento',
        marca: 'TestBrand',
        categoria: 'Perros',
        pesoBolsaKg: 10,
      },
    });
    prodId = prod.idProducto;

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.historialPrecio.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.transferenciaStock.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.consumoLote.deleteMany({ where: { lote: { sucursal: { idOrganizacion: orgId } } } });
    await prisma.detalleVenta.deleteMany({ where: { venta: { sucursal: { idOrganizacion: orgId } } } });
    await prisma.auditoriaVenta.deleteMany({ where: { sucursal: { idOrganizacion: orgId } } });
    await prisma.venta.deleteMany({ where: { sucursal: { idOrganizacion: orgId } } });
    await prisma.ajusteStock.deleteMany({ where: { sucursal: { idOrganizacion: orgId } } });
    await prisma.lote.deleteMany({ where: { sucursal: { idOrganizacion: orgId } } });
    await prisma.stockSucursal.deleteMany({ where: { sucursal: { idOrganizacion: orgId } } });
    await prisma.producto.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.usuario.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.sucursal.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.organizacion.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.$disconnect();
  });

  it('registra historial de precios, fechaVencimiento en lote, método de pago y anulación ACID', async () => {
    const loteRes = await fetch(`${baseUrl}/sucursales/${sucAId}/lotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${encToken}` },
      body: JSON.stringify({
        idProducto: prodId,
        unidadIngreso: 'BOLSA',
        cantidad: 2,
        precioCompraUnitario: 10000,
        fechaVencimiento: '2026-12-25',
      }),
    });
    assert.equal(loteRes.status, 201);
    const loteBody = (await loteRes.json()) as { lote: { fechaVencimiento: string } };
    assert.equal(loteBody.lote.fechaVencimiento, '2026-12-25');

    const p1 = await fetch(`${baseUrl}/sucursales/${sucAId}/stock/${prodId}/precios`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ precioVentaBolsa: 15000, precioVentaKg: 1700 }),
    });
    assert.equal(p1.status, 200);

    const p2 = await fetch(`${baseUrl}/sucursales/${sucAId}/stock/${prodId}/precios`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ precioVentaBolsa: 18000, precioVentaKg: 2040 }),
    });
    assert.equal(p2.status, 200);

    const histSuc = await fetch(`${baseUrl}/sucursales/${sucAId}/historial-precios`, {
      headers: { Authorization: `Bearer ${encToken}` },
    });
    assert.equal(histSuc.status, 200);
    const histSucBody = (await histSuc.json()) as { variacionBolsaPct: number; variacionKgPct: number }[];
    assert.equal(histSucBody.length, 2);
    assert.equal(histSucBody[0]!.variacionBolsaPct, 20);
    assert.equal(histSucBody[0]!.variacionKgPct, 20);

    const histAdmin = await fetch(`${baseUrl}/admin/historial-precios`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(histAdmin.status, 200);
    const histAdminBody = (await histAdmin.json()) as unknown[];
    assert.equal(histAdminBody.length, 2);

    const ventaRes = await fetch(`${baseUrl}/ventas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${encToken}` },
      body: JSON.stringify({
        metodoPago: 'TRANSFERENCIA',
        items: [{ idProducto: prodId, formato: 'KG', cantidad: 5 }],
      }),
    });
    assert.equal(ventaRes.status, 201);
    const ventaBody = (await ventaRes.json()) as { idVenta: number; metodoPago: string };
    assert.equal(ventaBody.metodoPago, 'TRANSFERENCIA');

    // 3b. Editar venta (método de pago + total) con motivo -> genera AuditoriaVenta
    const editRes = await fetch(
      `${baseUrl}/sucursales/${sucAId}/ventas/${ventaBody.idVenta}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${encToken}` },
        body: JSON.stringify({
          metodoPago: 'DEBITO',
          totalManual: 8000,
          motivo: 'Cliente pagó con débito en vez de transferencia',
        }),
      },
    );
    assert.equal(editRes.status, 200);
    const editBody = (await editRes.json()) as { metodoPago: string; total: number };
    assert.equal(editBody.metodoPago, 'DEBITO');
    assert.equal(editBody.total, 8000);

    const anularRes = await fetch(
      `${baseUrl}/sucursales/${sucAId}/ventas/${ventaBody.idVenta}/anular`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${encToken}` },
        body: JSON.stringify({ motivo: 'Cliente devolvió el producto por error de marca' }),
      },
    );
    assert.equal(anularRes.status, 200);
    const anularBody = (await anularRes.json()) as { anulada: boolean };
    assert.equal(anularBody.anulada, true);

    const dupAnular = await fetch(
      `${baseUrl}/sucursales/${sucAId}/ventas/${ventaBody.idVenta}/anular`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${encToken}` },
        body: JSON.stringify({ motivo: 'Intento duplicado' }),
      },
    );
    assert.equal(dupAnular.status, 409);

    const audRes = await fetch(`${baseUrl}/sucursales/${sucAId}/auditoria-ventas`, {
      headers: { Authorization: `Bearer ${encToken}` },
    });
    assert.equal(audRes.status, 200);
    const audBody = (await audRes.json()) as { accion: string }[];
    assert.equal(audBody.length, 2);
    assert.equal(audBody[0]!.accion, 'ANULACION');
    assert.equal(audBody[1]!.accion, 'EDICION');

    const transRes = await fetch(`${baseUrl}/admin/transferencias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        idSucursalOrigen: sucAId,
        idSucursalDestino: sucBId,
        idProducto: prodId,
        cantidadKg: 10,
      }),
    });
    assert.equal(transRes.status, 201);
    const transBody = (await transRes.json()) as { cantidadKg: number; costoFifoTotal: number };
    assert.equal(transBody.cantidadKg, 10);
    assert.equal(transBody.costoFifoTotal, 10000);

    const valB = await fetch(`${baseUrl}/sucursales/${sucBId}/valorizacion`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(valB.status, 200);
    const valBBody = (await valB.json()) as {
      cantidadDisponibleKg: number;
      lotes: { fechaVencimiento: string | null }[];
    }[];
    assert.equal(valBBody[0]!.cantidadDisponibleKg, 10);
    assert.equal(valBBody[0]!.lotes[0]!.fechaVencimiento, '2026-12-25');
  });
});
