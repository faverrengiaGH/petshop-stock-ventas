import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { app } from '../src/app';
import { signAccessToken } from '../src/lib/jwt';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/prisma';

const RUN = `rep-${Date.now()}`;

describe('Reportes Mensuales (CU-07) y Consolidados (CU-14/20/21/22)', () => {
  let server: Server;
  let baseUrl: string;
  let orgId: number;
  let suc1Id: number;
  let suc2Id: number;
  let sucInactivaId: number;
  let enc1Token: string;
  let adminToken: string;

  before(async () => {
    const org = await prisma.organizacion.create({ data: { nombre: `Org ${RUN}` } });
    orgId = org.idOrganizacion;

    const [suc1, suc2, sucInact] = await Promise.all([
      prisma.sucursal.create({ data: { idOrganizacion: orgId, nombre: 'Centro', direccion: 'D1', activa: true } }),
      prisma.sucursal.create({ data: { idOrganizacion: orgId, nombre: 'Norte', direccion: 'D2', activa: true } }),
      prisma.sucursal.create({ data: { idOrganizacion: orgId, nombre: 'Cerrada', direccion: 'D3', activa: false } }),
    ]);
    suc1Id = suc1.idSucursal;
    suc2Id = suc2.idSucursal;
    sucInactivaId = sucInact.idSucursal;

    const passHash = await hashPassword('RepPass123!');
    const [enc1, admin] = await Promise.all([
      prisma.usuario.create({
        data: {
          idOrganizacion: orgId,
          idSucursal: suc1Id,
          nombre: 'Enc Rep',
          email: `enc.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ENCARGADO',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgId,
          idSucursal: null,
          nombre: 'Admin Rep',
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
    adminToken = signAccessToken({
      idUsuario: admin.idUsuario,
      idOrganizacion: orgId,
      idSucursal: null,
      rol: 'ADMINISTRADOR',
    });

    const prod = await prisma.producto.create({
      data: {
        idOrganizacion: orgId,
        nombre: 'Dog Chow',
        marca: 'Purina',
        categoria: 'Perros',
        pesoBolsaKg: 20,
      },
    });

    const loteSuc1 = await prisma.lote.create({
      data: {
        idProducto: prod.idProducto,
        idSucursal: suc1Id,
        idUsuario: enc1.idUsuario,
        cantidadIngresadaKg: 100,
        cantidadRestanteKg: 80,
        precioCompraKg: 2000,
        esStockInicial: true,
        fechaIngreso: new Date('2026-11-01T00:00:00.000Z'),
      },
    });
    const loteSuc2 = await prisma.lote.create({
      data: {
        idProducto: prod.idProducto,
        idSucursal: suc2Id,
        idUsuario: admin.idUsuario,
        cantidadIngresadaKg: 50,
        cantidadRestanteKg: 40,
        precioCompraKg: 2500,
        esStockInicial: true,
        fechaIngreso: new Date('2026-11-01T00:00:00.000Z'),
      },
    });

    // --- Mes anterior (2026-11) en Suc 1: facturado 20.000, costo FIFO 10.000, gastos 5.000 -> neto 5.000 ---
    const ventaNov = await prisma.venta.create({
      data: {
        idSucursal: suc1Id,
        idUsuario: enc1.idUsuario,
        fechaHora: new Date('2026-11-15T12:00:00.000Z'),
        total: 20000,
      },
    });
    const detNov = await prisma.detalleVenta.create({
      data: {
        idVenta: ventaNov.idVenta,
        idProducto: prod.idProducto,
        formato: 'KG',
        cantidad: 5,
        kgDescontados: 5,
        precioAplicado: 4000,
        descuentoPromocion: 0,
        subtotal: 20000,
      },
    });
    await prisma.consumoLote.create({
      data: {
        idDetalle: detNov.idDetalle,
        idLote: loteSuc1.idLote,
        cantidadConsumidaKg: 5,
        costoUnitarioKg: 2000,
      },
    });
    await prisma.gastoFijo.create({
      data: { idSucursal: suc1Id, descripcion: 'Luz nov', monto: 5000, periodo: '2026-11' },
    });

    // --- Mes actual (2026-12) en Suc 1: venta 30.000 (desc 2.000), FIFO 20.000 (10kg @ 2000), merma 0.5kg @ 2000 = 1.000, gasto 4.000 -> bruto 10.000, neto 5.000 ---
    const ventaDic1 = await prisma.venta.create({
      data: {
        idSucursal: suc1Id,
        idUsuario: enc1.idUsuario,
        fechaHora: new Date('2026-12-03T15:00:00.000Z'),
        total: 30000,
      },
    });
    const detDic1 = await prisma.detalleVenta.create({
      data: {
        idVenta: ventaDic1.idVenta,
        idProducto: prod.idProducto,
        formato: 'KG',
        cantidad: 10,
        kgDescontados: 10,
        precioAplicado: 3000,
        descuentoPromocion: 2000,
        subtotal: 30000,
      },
    });
    await prisma.consumoLote.create({
      data: {
        idDetalle: detDic1.idDetalle,
        idLote: loteSuc1.idLote,
        cantidadConsumidaKg: 10,
        costoUnitarioKg: 2000,
      },
    });
    await prisma.ajusteStock.create({
      data: {
        idSucursal: suc1Id,
        idProducto: prod.idProducto,
        idLote: loteSuc1.idLote,
        idUsuario: enc1.idUsuario,
        tipo: 'MERMA_CIERRE_BOLSA',
        cantidadKg: 0.5,
        motivo: 'Cierre',
        fechaHora: new Date('2026-12-04T10:00:00.000Z'),
      },
    });
    await prisma.gastoFijo.create({
      data: { idSucursal: suc1Id, descripcion: 'Alquiler dic', monto: 4000, periodo: '2026-12' },
    });

    // --- Mes actual (2026-12) en Suc 2 (rentabilidad negativa): venta 12.000, FIFO 10.000 (4kg @ 2500), gasto 5.000 -> bruto 2.000, neto -3.000 ---
    const ventaDic2 = await prisma.venta.create({
      data: {
        idSucursal: suc2Id,
        idUsuario: admin.idUsuario,
        fechaHora: new Date('2026-12-04T16:00:00.000Z'),
        total: 12000,
      },
    });
    const detDic2 = await prisma.detalleVenta.create({
      data: {
        idVenta: ventaDic2.idVenta,
        idProducto: prod.idProducto,
        formato: 'KG',
        cantidad: 4,
        kgDescontados: 4,
        precioAplicado: 3000,
        descuentoPromocion: 0,
        subtotal: 12000,
      },
    });
    await prisma.consumoLote.create({
      data: {
        idDetalle: detDic2.idDetalle,
        idLote: loteSuc2.idLote,
        cantidadConsumidaKg: 4,
        costoUnitarioKg: 2500,
      },
    });
    await prisma.gastoFijo.create({
      data: { idSucursal: suc2Id, descripcion: 'Alquiler norte', monto: 5000, periodo: '2026-12' },
    });

    // Gasto en sucursal inactiva (NO debe aparecer en consolidado)
    await prisma.gastoFijo.create({
      data: { idSucursal: sucInactivaId, descripcion: 'Cerrada', monto: 99999, periodo: '2026-12' },
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const sucIds = [suc1Id, suc2Id, sucInactivaId];
    const ventas = await prisma.venta.findMany({
      where: { idSucursal: { in: sucIds } },
      select: { idVenta: true },
    });
    const detalles = await prisma.detalleVenta.findMany({
      where: { idVenta: { in: ventas.map((v) => v.idVenta) } },
      select: { idDetalle: true },
    });
    await prisma.consumoLote.deleteMany({
      where: { idDetalle: { in: detalles.map((d) => d.idDetalle) } },
    });
    await prisma.detalleVenta.deleteMany({ where: { idVenta: { in: ventas.map((v) => v.idVenta) } } });
    await prisma.venta.deleteMany({ where: { idSucursal: { in: sucIds } } });
    await prisma.ajusteStock.deleteMany({ where: { idSucursal: { in: sucIds } } });
    await prisma.alerta.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.gastoFijo.deleteMany({ where: { idSucursal: { in: sucIds } } });
    await prisma.lote.deleteMany({ where: { idSucursal: { in: sucIds } } });
    await prisma.producto.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.usuario.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.sucursal.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.organizacion.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.$disconnect();
  });

  it('CU-07 calcula exacto facturado, descuentos, FIFO, mermas, gastos y comparativo mes anterior', async () => {
    const res = await fetch(`${baseUrl}/sucursales/${suc1Id}/reportes/mensual?periodo=2026-12`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      totalFacturado: number;
      totalDescuentosPromocion: number;
      costoFifoTotal: number;
      gananciaBrutaFifo: number;
      totalMermas: number;
      totalGastosFijos: number;
      rentabilidadNeta: number;
      topProductosPorMonto: { monto: number; descuentoPromocion: number }[];
      comparativoMesAnterior: {
        periodoAnterior: string;
        totalFacturadoAnterior: number;
        rentabilidadNetaAnterior: number;
        variacionFacturadoPorcentaje: number;
      };
    };

    assert.equal(body.totalFacturado, 30000);
    assert.equal(body.totalDescuentosPromocion, 2000);
    assert.equal(body.costoFifoTotal, 20000);
    assert.equal(body.gananciaBrutaFifo, 10000);
    assert.equal(body.totalMermas, 1000);
    assert.equal(body.totalGastosFijos, 4000);
    assert.equal(body.rentabilidadNeta, 5000);
    assert.equal(body.topProductosPorMonto[0]?.descuentoPromocion, 2000);
    assert.equal(body.comparativoMesAnterior.periodoAnterior, '2026-11');
    assert.equal(body.comparativoMesAnterior.totalFacturadoAnterior, 20000);
    assert.equal(body.comparativoMesAnterior.rentabilidadNetaAnterior, 5000);
    assert.equal(body.comparativoMesAnterior.variacionFacturadoPorcentaje, 50);
  });

  it('CU-14/20/21/22 consolida solo sucursales activas, marca alertaNegativa y desglosa Top 5', async () => {
    const res = await fetch(`${baseUrl}/admin/reportes/consolidado?periodo=2026-12`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      ventasPorSucursal: { idSucursal: number }[];
      totalVentas: number;
      totalGastos: number;
      totalMermas: number;
      rentabilidadNetaPorSucursal: { idSucursal: number; rentabilidadNeta: number; alertaNegativa: boolean }[];
      rentabilidadNetaTotal: number;
      topProductosPorCantidad: { cantidadKg: number; desgloseSucursales: unknown[] }[];
    };

    assert.equal(body.ventasPorSucursal.length, 2);
    assert.equal(body.totalVentas, 42000);
    assert.equal(body.totalGastos, 9000); // Excluye los 99.999 de la sucursal inactiva
    assert.equal(body.totalMermas, 1000);
    assert.equal(body.rentabilidadNetaTotal, 2000); // 5000 + (-3000)
    const suc2Rent = body.rentabilidadNetaPorSucursal.find((r) => r.idSucursal === suc2Id);
    assert.equal(suc2Rent?.rentabilidadNeta, -3000);
    assert.equal(suc2Rent?.alertaNegativa, true);
    assert.equal(body.topProductosPorCantidad[0]?.cantidadKg, 14);
    assert.equal(body.topProductosPorCantidad[0]?.desgloseSucursales.length, 2);
  });

  it('rechaza período futuro con 400 PERIODO_FUTURO y bloquea a ENCARGADO en consolidado/otra sucursal', async () => {
    const futureRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/reportes/mensual?periodo=2099-01`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(futureRes.status, 400);
    assert.equal(((await futureRes.json()) as { error: { code: string } }).error.code, 'PERIODO_FUTURO');

    const encAdminRes = await fetch(`${baseUrl}/admin/reportes/consolidado?periodo=2026-12`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(encAdminRes.status, 403);

    const encOtherBranch = await fetch(`${baseUrl}/sucursales/${suc2Id}/reportes/mensual?periodo=2026-12`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(encOtherBranch.status, 403);
  });

  it('respeta huso horario Argentina (UTC-3): una venta el 30/11 a las 22:30 ART cuenta en noviembre, no diciembre', async () => {
    const enc = await prisma.usuario.findFirstOrThrow({
      where: { idOrganizacion: orgId, rol: 'ENCARGADO' },
    });
    // 2026-11-30 22:30 ART = 2026-12-01 01:30 UTC
    const ventaNocturna = await prisma.venta.create({
      data: {
        idSucursal: suc1Id,
        idUsuario: enc.idUsuario,
        fechaHora: new Date('2026-11-30T22:30:00-03:00'),
        total: 1000,
      },
    });

    try {
      const [novRes, dicRes] = await Promise.all([
        fetch(`${baseUrl}/sucursales/${suc1Id}/reportes/mensual?periodo=2026-11`, {
          headers: { Authorization: `Bearer ${enc1Token}` },
        }),
        fetch(`${baseUrl}/sucursales/${suc1Id}/reportes/mensual?periodo=2026-12`, {
          headers: { Authorization: `Bearer ${enc1Token}` },
        }),
      ]);
      const nov = (await novRes.json()) as { totalFacturado: number };
      const dic = (await dicRes.json()) as { totalFacturado: number };
      assert.equal(nov.totalFacturado, 21000); // 20000 previos + 1000 nocturna
      assert.equal(dic.totalFacturado, 30000); // sin contaminar diciembre
    } finally {
      await prisma.venta.delete({ where: { idVenta: ventaNocturna.idVenta } });
    }
  });

  it('soporta rango de fechas ?desde=&hasta=, márgenes automáticos, filtro ?idSucursal= y GET /sucursales/:id/alertas', async () => {
    // Rango 2026-11-01..2026-12-09 en Suc 1: ventas 20000 + 30000 = 50000; FIFO 10000 + 20000 = 30000 -> bruto 20000 (40%), merma 1000, gastos 5000+4000 = 9000 -> neto 10000 (20%)
    const rangeRes = await fetch(
      `${baseUrl}/sucursales/${suc1Id}/reportes/mensual?desde=2026-11-01&hasta=2026-12-09`,
      { headers: { Authorization: `Bearer ${enc1Token}` } },
    );
    assert.equal(rangeRes.status, 200);
    const rangeBody = (await rangeRes.json()) as {
      desde: string;
      hasta: string;
      totalFacturado: number;
      costoFifoTotal: number;
      gananciaBrutaFifo: number;
      margenBrutoPorcentaje: number;
      totalGastosFijos: number;
      gastosPorConcepto: { concepto: string; monto: number }[];
      rentabilidadNeta: number;
      margenNetoPorcentaje: number;
      comparativoMesAnterior: unknown;
    };
    assert.equal(rangeBody.desde, '2026-11-01');
    assert.equal(rangeBody.hasta, '2026-12-09');
    assert.equal(rangeBody.totalFacturado, 50000);
    assert.equal(rangeBody.costoFifoTotal, 30000);
    assert.equal(rangeBody.gananciaBrutaFifo, 20000);
    assert.equal(rangeBody.margenBrutoPorcentaje, 40);
    assert.equal(rangeBody.totalGastosFijos, 9000);
    assert.equal(rangeBody.rentabilidadNeta, 10000);
    assert.equal(rangeBody.margenNetoPorcentaje, 20);
    assert.equal(rangeBody.comparativoMesAnterior, null);
    assert.equal(rangeBody.gastosPorConcepto.length, 2);

    // Consolidado filtrado por una sola sucursal (?idSucursal=suc2Id)
    const filteredAdmin = await fetch(
      `${baseUrl}/admin/reportes/consolidado?periodo=2026-12&idSucursal=${suc2Id}`,
      { headers: { Authorization: `Bearer ${adminToken}` } },
    );
    assert.equal(filteredAdmin.status, 200);
    const filteredBody = (await filteredAdmin.json()) as {
      ventasPorSucursal: { idSucursal: number }[];
      totalVentas: number;
      costoFifoTotal: number;
      gananciaBrutaTotal: number;
      rentabilidadNetaTotal: number;
    };
    assert.equal(filteredBody.ventasPorSucursal.length, 1);
    assert.equal(filteredBody.ventasPorSucursal[0]?.idSucursal, suc2Id);
    assert.equal(filteredBody.totalVentas, 12000);
    assert.equal(filteredBody.costoFifoTotal, 10000);
    assert.equal(filteredBody.gananciaBrutaTotal, 2000);
    assert.equal(filteredBody.rentabilidadNetaTotal, -3000);

    // Alertas por sucursal para Encargado (propia 200, ajena 403)
    await prisma.alerta.create({
      data: {
        idOrganizacion: orgId,
        idSucursal: suc1Id,
        tipo: 'STOCK_BAJO',
        claveUnica: `REP_TEST_${RUN}`,
        mensaje: 'Stock bajo de prueba',
        resuelta: false,
      },
    });
    const ownAlerts = await fetch(`${baseUrl}/sucursales/${suc1Id}/alertas?resuelta=false`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(ownAlerts.status, 200);
    const alertList = (await ownAlerts.json()) as { id: string }[];
    assert.ok(alertList.some((a) => a.id === `REP_TEST_${RUN}`));

    const otherAlerts = await fetch(`${baseUrl}/sucursales/${suc2Id}/alertas?resuelta=false`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(otherAlerts.status, 403);
  });
});
