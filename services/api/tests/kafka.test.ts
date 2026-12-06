import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { app } from '../src/app';
import {
  processDomainEvent,
  startAlertasConsumer,
  stopAlertasConsumer,
} from '../src/kafka/consumer';
import {
  KAFKA_TOPICS,
  connectKafkaProducer,
  disconnectKafkaProducer,
} from '../src/kafka/producer';
import { signAccessToken } from '../src/lib/jwt';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/prisma';

const RUN = `kafka-${Date.now()}`;

async function waitFor(predicate: () => Promise<boolean>, timeoutMs = 10000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timeout esperando condición asíncrona de Kafka (${timeoutMs}ms)`);
}

describe('Apache Kafka: Producer, Consumer idempotente y GET /admin/alertas', () => {
  let server: Server;
  let baseUrl: string;
  let orgAId: number;
  let orgBId: number;
  let sucAId: number;
  let encAToken: string;
  let adminAToken: string;
  let adminBToken: string;
  let encAId: number;

  before(async () => {
    const [orgA, orgB] = await Promise.all([
      prisma.organizacion.create({ data: { nombre: `OrgA ${RUN}` } }),
      prisma.organizacion.create({ data: { nombre: `OrgB ${RUN}` } }),
    ]);
    orgAId = orgA.idOrganizacion;
    orgBId = orgB.idOrganizacion;

    const sucA = await prisma.sucursal.create({
      data: { idOrganizacion: orgAId, nombre: 'Centro Kafka', direccion: 'Av. Kafka 1' },
    });
    sucAId = sucA.idSucursal;

    const passHash = await hashPassword('KafkaPass123!');
    const [encA, adminA, adminB] = await Promise.all([
      prisma.usuario.create({
        data: {
          idOrganizacion: orgAId,
          idSucursal: sucAId,
          nombre: 'Encargado Kafka',
          email: `enc-k.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ENCARGADO',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgAId,
          idSucursal: null,
          nombre: 'Admin Kafka A',
          email: `admin-ka.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ADMINISTRADOR',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgBId,
          idSucursal: null,
          nombre: 'Admin Kafka B',
          email: `admin-kb.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ADMINISTRADOR',
        },
      }),
    ]);

    encAId = encA.idUsuario;
    encAToken = signAccessToken({
      idUsuario: encA.idUsuario,
      idOrganizacion: orgAId,
      idSucursal: sucAId,
      rol: 'ENCARGADO',
    });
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

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    await stopAlertasConsumer().catch(() => {});
    await disconnectKafkaProducer().catch(() => {});
    await new Promise<void>((resolve) => server.close(() => resolve()));

    const ventas = await prisma.venta.findMany({
      where: { idSucursal: sucAId },
      select: { idVenta: true },
    });
    const detalles = await prisma.detalleVenta.findMany({
      where: { idVenta: { in: ventas.map((v) => v.idVenta) } },
      select: { idDetalle: true },
    });
    await prisma.consumoLote.deleteMany({
      where: { idDetalle: { in: detalles.map((d) => d.idDetalle) } },
    });
    await prisma.detalleVenta.deleteMany({
      where: { idVenta: { in: ventas.map((v) => v.idVenta) } },
    });
    await prisma.venta.deleteMany({ where: { idSucursal: sucAId } });
    await prisma.ajusteStock.deleteMany({ where: { idSucursal: sucAId } });
    await prisma.gastoFijo.deleteMany({ where: { idSucursal: sucAId } });
    await prisma.alerta.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.lote.deleteMany({ where: { idSucursal: sucAId } });
    await prisma.stockSucursal.deleteMany({ where: { idSucursal: sucAId } });
    await prisma.producto.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.usuario.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.sucursal.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.organizacion.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.$disconnect();
  });

  it('processDomainEvent es idempotente ante eventos duplicados y resuelve alertas al reponer stock', async () => {
    const prod = await prisma.producto.create({
      data: {
        idOrganizacion: orgAId,
        nombre: 'Prod Idempotencia',
        marca: 'Test',
        categoria: 'Gatos',
        pesoBolsaKg: 10,
      },
    });
    await prisma.stockSucursal.create({
      data: {
        idSucursal: sucAId,
        idProducto: prod.idProducto,
        cantidadDisponibleKg: 3,
        stockMinimoKg: 5,
        precioVentaKg: 3000,
        activo: true,
      },
    });

    const envelope = {
      eventId: '00000000-0000-4000-8000-000000000001',
      timestamp: new Date().toISOString(),
      idOrganizacion: orgAId,
      idSucursal: sucAId,
      payload: { items: [{ idProducto: prod.idProducto }] },
    };

    // Procesar 2 veces el mismo evento -> debe existir 1 sola alerta activa
    await processDomainEvent(KAFKA_TOPICS.VENTA_REGISTRADA, envelope);
    await processDomainEvent(KAFKA_TOPICS.VENTA_REGISTRADA, envelope);

    const alertasActivas = await prisma.alerta.findMany({
      where: { idOrganizacion: orgAId, idProducto: prod.idProducto, resuelta: false },
    });
    assert.equal(alertasActivas.length, 1);
    assert.equal(alertasActivas[0]?.tipo, 'STOCK_BAJO');

    // Reponer stock por encima del mínimo y procesar stock.ingresado -> se resuelve
    await prisma.stockSucursal.update({
      where: { idSucursal_idProducto: { idSucursal: sucAId, idProducto: prod.idProducto } },
      data: { cantidadDisponibleKg: 15 },
    });
    await processDomainEvent(KAFKA_TOPICS.STOCK_INGRESADO, {
      eventId: '00000000-0000-4000-8000-000000000002',
      timestamp: new Date().toISOString(),
      idOrganizacion: orgAId,
      idSucursal: sucAId,
      payload: { idProducto: prod.idProducto },
    });

    const alertaResuelta = await prisma.alerta.findFirstOrThrow({
      where: { idOrganizacion: orgAId, idProducto: prod.idProducto },
    });
    assert.equal(alertaResuelta.resuelta, true);

    // Subir stockMinimoKg por encima de 15 kg y procesar precio.actualizado -> vuelve a activar STOCK_BAJO
    await prisma.stockSucursal.update({
      where: { idSucursal_idProducto: { idSucursal: sucAId, idProducto: prod.idProducto } },
      data: { stockMinimoKg: 25 },
    });
    await processDomainEvent(KAFKA_TOPICS.PRECIO_ACTUALIZADO, {
      eventId: '00000000-0000-4000-8000-000000000003',
      timestamp: new Date().toISOString(),
      idOrganizacion: orgAId,
      idSucursal: sucAId,
      payload: { idProducto: prod.idProducto },
    });
    const alertaReactivada = await prisma.alerta.findFirstOrThrow({
      where: { idOrganizacion: orgAId, idProducto: prod.idProducto },
    });
    assert.equal(alertaReactivada.resuelta, false);
  });

  it('gasto.registrado crea RENTABILIDAD_NEGATIVA y se resuelve al eliminar/corregir el gasto', async () => {
    const gasto = await prisma.gastoFijo.create({
      data: {
        idSucursal: sucAId,
        descripcion: 'Gasto erróneo gigante',
        monto: 999999,
        periodo: '2026-10',
      },
    });

    await processDomainEvent(KAFKA_TOPICS.GASTO_REGISTRADO, {
      eventId: '00000000-0000-4000-8000-000000000010',
      timestamp: new Date().toISOString(),
      idOrganizacion: orgAId,
      idSucursal: sucAId,
      payload: { idGasto: gasto.idGasto, periodo: '2026-10' },
    });

    const alertaNeg = await prisma.alerta.findUniqueOrThrow({
      where: { claveUnica: `rentabilidad:${sucAId}:2026-10` },
    });
    assert.equal(alertaNeg.tipo, 'RENTABILIDAD_NEGATIVA');
    assert.equal(alertaNeg.resuelta, false);

    // Borrar el gasto y re-evaluar -> la alerta debe resolverse automáticamente
    await prisma.gastoFijo.delete({ where: { idGasto: gasto.idGasto } });
    await processDomainEvent(KAFKA_TOPICS.GASTO_REGISTRADO, {
      eventId: '00000000-0000-4000-8000-000000000011',
      timestamp: new Date().toISOString(),
      idOrganizacion: orgAId,
      idSucursal: sucAId,
      payload: { accion: 'ELIMINADO', idGasto: gasto.idGasto, periodo: '2026-10' },
    });

    const alertaResuelta = await prisma.alerta.findUniqueOrThrow({
      where: { claveUnica: `rentabilidad:${sucAId}:2026-10` },
    });
    assert.equal(alertaResuelta.resuelta, true);
  });

  it('E2E real con Kafka en Docker: POST /ventas genera alerta STOCK_BAJO, GET /admin/alertas la lista y POST /lotes la resuelve', async () => {
    await connectKafkaProducer();
    await startAlertasConsumer({ groupId: `petshop-test-e2e-${RUN}` });

    const prod = await prisma.producto.create({
      data: {
        idOrganizacion: orgAId,
        nombre: 'Prod Kafka E2E',
        marca: 'Purina',
        categoria: 'Perros',
        pesoBolsaKg: 10,
      },
    });
    await prisma.stockSucursal.create({
      data: {
        idSucursal: sucAId,
        idProducto: prod.idProducto,
        cantidadDisponibleKg: 8,
        stockMinimoKg: 5,
        precioVentaBolsa: 35000,
        precioVentaKg: 4000,
        activo: true,
      },
    });
    await prisma.lote.create({
      data: {
        idProducto: prod.idProducto,
        idSucursal: sucAId,
        idUsuario: encAId,
        cantidadIngresadaKg: 8,
        cantidadRestanteKg: 8,
        precioCompraKg: 2000,
        esStockInicial: true,
        fechaIngreso: new Date('2026-12-01T00:00:00.000Z'),
      },
    });

    // Vender 5 kg -> quedan 3 kg <= 5 kg mínimo -> publica venta.registrada en Kafka real
    const ventaRes = await fetch(`${baseUrl}/ventas`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${encAToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ idProducto: prod.idProducto, formato: 'KG', cantidad: 5 }],
      }),
    });
    assert.equal(ventaRes.status, 201);

    // Esperar a que el consumer real procese venta.registrada y cree la alerta en MySQL
    await waitFor(async () => {
      const res = await fetch(`${baseUrl}/admin/alertas?resuelta=false`, {
        headers: { Authorization: `Bearer ${adminAToken}` },
      });
      if (res.status !== 200) return false;
      const list = (await res.json()) as { idProducto: number | null; tipo: string }[];
      return list.some((a) => a.idProducto === prod.idProducto && a.tipo === 'STOCK_BAJO');
    });

    // Aislamiento multi-tenant y roles en GET /admin/alertas
    const encRes = await fetch(`${baseUrl}/admin/alertas?resuelta=false`, {
      headers: { Authorization: `Bearer ${encAToken}` },
    });
    assert.equal(encRes.status, 403);

    const orgBRes = await fetch(`${baseUrl}/admin/alertas?resuelta=false`, {
      headers: { Authorization: `Bearer ${adminBToken}` },
    });
    assert.equal(orgBRes.status, 200);
    assert.equal(((await orgBRes.json()) as unknown[]).length, 0);

    // Ingresar 10 kg vía POST /lotes -> total 13 kg > 5 kg -> publica stock.ingresado -> consumer resuelve la alerta
    const loteRes = await fetch(`${baseUrl}/sucursales/${sucAId}/lotes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${encAToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idProducto: prod.idProducto,
        unidadIngreso: 'KG',
        cantidad: 10,
        precioCompraUnitario: 2100,
      }),
    });
    assert.equal(loteRes.status, 201);

    await waitFor(async () => {
      const res = await fetch(`${baseUrl}/admin/alertas?resuelta=false`, {
        headers: { Authorization: `Bearer ${adminAToken}` },
      });
      const list = (await res.json()) as { idProducto: number | null; tipo: string }[];
      return !list.some((a) => a.idProducto === prod.idProducto && a.tipo === 'STOCK_BAJO');
    });
  });
});
