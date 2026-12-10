import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { app } from '../src/app';
import { signAccessToken } from '../src/lib/jwt';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/prisma';

const RUN = `ventas-${Date.now()}`;

describe('Ventas FIFO ACID (CU-03), Terminar Bolsa (CU-24) e Historial (CU-25)', () => {
  let server: Server;
  let baseUrl: string;
  let orgId: number;
  let suc1Id: number;
  let suc2Id: number;
  let enc1Token: string;
  let adminToken: string;
  let enc1Id: number;

  async function seedProductoConLotes(params: {
    nombre: string;
    pesoBolsaKg: number;
    precioVentaBolsa: number;
    precioVentaKg: number;
    promocionPorcentaje?: number;
    lotes: { kg: number; precioCompraKg: number; fecha: string }[];
  }) {
    const prod = await prisma.producto.create({
      data: {
        idOrganizacion: orgId,
        nombre: params.nombre,
        marca: 'TestBrand',
        categoria: 'Perros',
        pesoBolsaKg: params.pesoBolsaKg,
      },
    });

    const totalKg = params.lotes.reduce((acc, l) => acc + l.kg, 0);
    await prisma.stockSucursal.create({
      data: {
        idSucursal: suc1Id,
        idProducto: prod.idProducto,
        cantidadDisponibleKg: totalKg,
        precioVentaBolsa: params.precioVentaBolsa,
        precioVentaKg: params.precioVentaKg,
        promocionPorcentaje: params.promocionPorcentaje ?? null,
        stockMinimoKg: 5,
        activo: true,
      },
    });

    const createdLotes = [];
    for (const l of params.lotes) {
      const row = await prisma.lote.create({
        data: {
          idProducto: prod.idProducto,
          idSucursal: suc1Id,
          idUsuario: enc1Id,
          cantidadIngresadaKg: l.kg,
          cantidadRestanteKg: l.kg,
          precioCompraKg: l.precioCompraKg,
          esStockInicial: false,
          fechaIngreso: new Date(`${l.fecha}T00:00:00.000Z`),
        },
      });
      createdLotes.push(row);
    }

    return { prod, lotes: createdLotes };
  }

  before(async () => {
    const org = await prisma.organizacion.create({ data: { nombre: `Org ${RUN}` } });
    orgId = org.idOrganizacion;

    const [suc1, suc2] = await Promise.all([
      prisma.sucursal.create({ data: { idOrganizacion: orgId, nombre: 'Suc 1', direccion: 'D1' } }),
      prisma.sucursal.create({ data: { idOrganizacion: orgId, nombre: 'Suc 2', direccion: 'D2' } }),
    ]);
    suc1Id = suc1.idSucursal;
    suc2Id = suc2.idSucursal;

    const passHash = await hashPassword('VentasPass123!');
    const [enc1, admin] = await Promise.all([
      prisma.usuario.create({
        data: {
          idOrganizacion: orgId,
          idSucursal: suc1Id,
          nombre: 'Vendedor Uno',
          email: `enc1.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ENCARGADO',
        },
      }),
      prisma.usuario.create({
        data: {
          idOrganizacion: orgId,
          idSucursal: null,
          nombre: 'Admin Uno',
          email: `admin1.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ADMINISTRADOR',
        },
      }),
    ]);

    enc1Id = enc1.idUsuario;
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

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const ventas = await prisma.venta.findMany({
      where: { idSucursal: { in: [suc1Id, suc2Id] } },
      select: { idVenta: true },
    });
    const ventaIds = ventas.map((v) => v.idVenta);
    const detalles = await prisma.detalleVenta.findMany({
      where: { idVenta: { in: ventaIds } },
      select: { idDetalle: true },
    });
    await prisma.consumoLote.deleteMany({
      where: { idDetalle: { in: detalles.map((d) => d.idDetalle) } },
    });
    await prisma.detalleVenta.deleteMany({ where: { idVenta: { in: ventaIds } } });
    await prisma.venta.deleteMany({ where: { idVenta: { in: ventaIds } } });
    await prisma.ajusteStock.deleteMany({ where: { idSucursal: { in: [suc1Id, suc2Id] } } });
    await prisma.lote.deleteMany({ where: { idSucursal: { in: [suc1Id, suc2Id] } } });
    await prisma.stockSucursal.deleteMany({ where: { idSucursal: { in: [suc1Id, suc2Id] } } });
    await prisma.producto.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.usuario.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.sucursal.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.organizacion.deleteMany({ where: { idOrganizacion: orgId } });
    await prisma.$disconnect();
  });

  it('CU-03 FIFO multi-lote + redondeo subtotalManual + consulta CU-25', async () => {
    const { prod, lotes } = await seedProductoConLotes({
      nombre: 'Alimento FIFO',
      pesoBolsaKg: 20,
      precioVentaBolsa: 70000,
      precioVentaKg: 4000,
      lotes: [
        { kg: 5, precioCompraKg: 2000, fecha: '2026-12-01' },
        { kg: 10, precioCompraKg: 3000, fecha: '2026-12-03' },
      ],
    });

    // Vender 8 kg: precio lista = 8 * 4000 = 32000; redondeo manual a 31500 -> descuentoPromocion = 500
    // FIFO: 5 kg @ 2000 (10000) + 3 kg @ 3000 (9000) = 19000
    const res = await fetch(`${baseUrl}/ventas`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${enc1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [{ idProducto: prod.idProducto, formato: 'KG', cantidad: 8, subtotalManual: 31500 }],
      }),
    });
    assert.equal(res.status, 201);
    const venta = (await res.json()) as {
      idVenta: number;
      vendedorNombre: string;
      total: number;
      costoFifoTotal: number;
      items: { kgDescontados: number; descuentoPromocion: number; subtotal: number }[];
    };
    assert.equal(venta.vendedorNombre, 'Vendedor Uno');
    assert.equal(venta.total, 31500);
    assert.equal(venta.costoFifoTotal, 19000);
    assert.equal(venta.items[0]?.kgDescontados, 8);
    assert.equal(venta.items[0]?.descuentoPromocion, 500);

    const [l1, l2, stock] = await Promise.all([
      prisma.lote.findUniqueOrThrow({ where: { idLote: lotes[0]!.idLote } }),
      prisma.lote.findUniqueOrThrow({ where: { idLote: lotes[1]!.idLote } }),
      prisma.stockSucursal.findUniqueOrThrow({
        where: { idSucursal_idProducto: { idSucursal: suc1Id, idProducto: prod.idProducto } },
      }),
    ]);
    assert.equal(Number(l1.cantidadRestanteKg), 0);
    assert.equal(Number(l2.cantidadRestanteKg), 7);
    assert.equal(Number(stock.cantidadDisponibleKg), 7);

    // CU-25 historial + detalle
    const histRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/ventas?page=1&limit=10`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(histRes.status, 200);
    const hist = (await histRes.json()) as { data: { idVenta: number }[] };
    assert.ok(hist.data.some((v) => v.idVenta === venta.idVenta));

    const detRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/ventas/${venta.idVenta}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(detRes.status, 200);
    assert.equal(((await detRes.json()) as { costoFifoTotal: number }).costoFifoTotal, 19000);
  });

  it('ACID rollback: si falla el 2.º ítem por stock insuficiente, el 1.º no descuenta nada', async () => {
    const p1 = await seedProductoConLotes({
      nombre: 'Prod Rollback 1',
      pesoBolsaKg: 10,
      precioVentaBolsa: 30000,
      precioVentaKg: 3500,
      lotes: [{ kg: 20, precioCompraKg: 2000, fecha: '2026-12-01' }],
    });
    const p2 = await seedProductoConLotes({
      nombre: 'Prod Rollback 2',
      pesoBolsaKg: 10,
      precioVentaBolsa: 30000,
      precioVentaKg: 3500,
      lotes: [{ kg: 2, precioCompraKg: 2000, fecha: '2026-12-01' }],
    });

    const ventasAntes = await prisma.venta.count({ where: { idSucursal: suc1Id } });

    const res = await fetch(`${baseUrl}/ventas`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${enc1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [
          { idProducto: p1.prod.idProducto, formato: 'BOLSA', cantidad: 1 },
          { idProducto: p2.prod.idProducto, formato: 'KG', cantidad: 5 },
        ],
      }),
    });
    assert.equal(res.status, 409);
    assert.equal(
      ((await res.json()) as { error: { code: string } }).error.code,
      'STOCK_INSUFICIENTE',
    );

    const stockP1 = await prisma.stockSucursal.findUniqueOrThrow({
      where: { idSucursal_idProducto: { idSucursal: suc1Id, idProducto: p1.prod.idProducto } },
    });
    const ventasDespues = await prisma.venta.count({ where: { idSucursal: suc1Id } });
    assert.equal(Number(stockP1.cantidadDisponibleKg), 20);
    assert.equal(ventasDespues, ventasAntes);
  });

  it('concurrencia real: 2 ventas simultáneas de 8 kg sobre 10 kg disponibles solo confirman 1', async () => {
    const { prod } = await seedProductoConLotes({
      nombre: 'Prod Concurrencia',
      pesoBolsaKg: 10,
      precioVentaBolsa: 30000,
      precioVentaKg: 3500,
      lotes: [{ kg: 10, precioCompraKg: 2000, fecha: '2026-12-01' }],
    });

    const sendSale = () =>
      fetch(`${baseUrl}/ventas`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${enc1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [{ idProducto: prod.idProducto, formato: 'KG', cantidad: 8 }],
        }),
      });

    const [r1, r2] = await Promise.all([sendSale(), sendSale()]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const stockFinal = await prisma.stockSucursal.findUniqueOrThrow({
      where: { idSucursal_idProducto: { idSucursal: suc1Id, idProducto: prod.idProducto } },
    });
    assert.equal(Number(stockFinal.cantidadDisponibleKg), 2);
  });

  it('CU-24: terminarBolsa en POST /ventas y endpoints independientes /remanente-bolsa + /ajustes', async () => {
    // Bolsa de 10kg, lote de 20kg -> vendemos 9.6kg con terminarBolsa=true -> queda remanente 0.4kg de la 1.ª bolsa que se registra como merma, quedando 10kg exactos
    const { prod } = await seedProductoConLotes({
      nombre: 'Prod Bolsa Abierta',
      pesoBolsaKg: 10,
      precioVentaBolsa: 30000,
      precioVentaKg: 3500,
      lotes: [{ kg: 20, precioCompraKg: 2000, fecha: '2026-12-01' }],
    });

    const ventaRes = await fetch(`${baseUrl}/ventas`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${enc1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [
          {
            idProducto: prod.idProducto,
            formato: 'KG',
            cantidad: 9.6,
            terminarBolsa: true,
            motivoCierreBolsa: 'Bolsa vacía con resto de polvo',
          },
        ],
      }),
    });
    assert.equal(ventaRes.status, 201);
    const ventaBody = (await ventaRes.json()) as {
      ajustes: { tipo: string; cantidadKg: number; costoMerma: number; motivo: string }[];
    };
    assert.equal(ventaBody.ajustes.length, 1);
    assert.equal(ventaBody.ajustes[0]?.tipo, 'MERMA_CIERRE_BOLSA');
    assert.equal(ventaBody.ajustes[0]?.cantidadKg, 0.4);
    assert.equal(ventaBody.ajustes[0]?.costoMerma, 800);
    assert.equal(ventaBody.ajustes[0]?.motivo, 'Bolsa vacía con resto de polvo');

    // Ahora queda 10kg (bolsa entera). Vendemos 2.5kg sin terminar -> quedan 7.5kg -> remanente sugerido = 7.5kg
    const v2 = await fetch(`${baseUrl}/ventas`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${enc1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [{ idProducto: prod.idProducto, formato: 'KG', cantidad: 2.5 }],
      }),
    });
    assert.equal(v2.status, 201);

    const remRes = await fetch(
      `${baseUrl}/sucursales/${suc1Id}/stock/${prod.idProducto}/remanente-bolsa`,
      { headers: { Authorization: `Bearer ${enc1Token}` } },
    );
    assert.equal(remRes.status, 200);
    const rem = (await remRes.json()) as { cantidadSugeridaKg: number };
    assert.equal(rem.cantidadSugeridaKg, 7.5);

    // Ajuste independiente superando saldo -> 409
    const badAj = await fetch(`${baseUrl}/sucursales/${suc1Id}/ajustes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${enc1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        idProducto: prod.idProducto,
        tipo: 'MERMA_CIERRE_BOLSA',
        cantidadKg: 9,
        motivo: 'Excede saldo',
      }),
    });
    assert.equal(badAj.status, 409);

    // Ajuste válido de 0.5 kg
    const okAj = await fetch(`${baseUrl}/sucursales/${suc1Id}/ajustes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${enc1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        idProducto: prod.idProducto,
        tipo: 'MERMA_CIERRE_BOLSA',
        cantidadKg: 0.5,
        motivo: 'Cierre físico de bolsa en mostrador',
      }),
    });
    assert.equal(okAj.status, 201);
    assert.equal(((await okAj.json()) as { costoMerma: number }).costoMerma, 1000);
  });

  it('Auditoría de stock físico vs. virtual: faltante multi-lote FIFO, sobrante y GET /ajustes', async () => {
    const { prod, lotes } = await seedProductoConLotes({
      nombre: 'Prod Auditoria',
      pesoBolsaKg: 15,
      precioVentaBolsa: 45000,
      precioVentaKg: 3500,
      lotes: [
        { kg: 4, precioCompraKg: 1000, fecha: '2026-12-01' },
        { kg: 10, precioCompraKg: 2000, fecha: '2026-12-04' },
      ],
    });

    // Sin diferencia (14 === 14) -> 400
    const noDiffRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/ajustes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idProducto: prod.idProducto,
        tipo: 'AUDITORIA_INVENTARIO',
        stockFisicoKg: 14,
        motivo: 'Control de rutina sin cambios',
      }),
    });
    assert.equal(noDiffRes.status, 400);

    // Faltante de 6 kg (virtual 14 -> físico 8): consume 4 kg @ 1000 + 2 kg @ 2000 = $8000
    const faltanteRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/ajustes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${enc1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idProducto: prod.idProducto,
        tipo: 'AUDITORIA_INVENTARIO',
        stockFisicoKg: 8,
        motivo: 'Recuento físico semanal depósito',
      }),
    });
    assert.equal(faltanteRes.status, 201);
    const faltante = (await faltanteRes.json()) as {
      diferenciaKg: number;
      costoMerma: number;
      impactoCosto: number;
      stockVirtualKg: number;
      stockFisicoKg: number;
      lotesAjustados: { idLote: number; cantidadKg: number }[];
    };
    assert.equal(faltante.stockVirtualKg, 14);
    assert.equal(faltante.stockFisicoKg, 8);
    assert.equal(faltante.diferenciaKg, -6);
    assert.equal(faltante.costoMerma, 8000);
    assert.equal(faltante.impactoCosto, -8000);
    assert.equal(faltante.lotesAjustados.length, 2);

    const [l1After, l2After] = await Promise.all([
      prisma.lote.findUniqueOrThrow({ where: { idLote: lotes[0]!.idLote } }),
      prisma.lote.findUniqueOrThrow({ where: { idLote: lotes[1]!.idLote } }),
    ]);
    assert.equal(Number(l1After.cantidadRestanteKg), 0);
    assert.equal(Number(l2After.cantidadRestanteKg), 8);

    // Sobrante de +2.5 kg (virtual 8 -> físico 10.5) sobre lote más reciente (@ 2000) -> costoMerma 0, impacto +5000
    const sobranteRes = await fetch(`${baseUrl}/sucursales/${suc1Id}/ajustes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idProducto: prod.idProducto,
        tipo: 'AUDITORIA_INVENTARIO',
        stockFisicoKg: 10.5,
        motivo: 'Bolsas recuperadas en depósito trasero',
        idLote: lotes[1]!.idLote,
      }),
    });
    assert.equal(sobranteRes.status, 201);
    const sobrante = (await sobranteRes.json()) as {
      diferenciaKg: number;
      costoMerma: number;
      impactoCosto: number;
    };
    assert.equal(sobrante.diferenciaKg, 2.5);
    assert.equal(sobrante.costoMerma, 0);
    assert.equal(sobrante.impactoCosto, 5000);

    const stockFinal = await prisma.stockSucursal.findUniqueOrThrow({
      where: { idSucursal_idProducto: { idSucursal: suc1Id, idProducto: prod.idProducto } },
    });
    assert.equal(Number(stockFinal.cantidadDisponibleKg), 10.5);

    // GET /ajustes devuelve historial filtrado por tipo y producto con usuarioNombre
    const listRes = await fetch(
      `${baseUrl}/sucursales/${suc1Id}/ajustes?tipo=AUDITORIA_INVENTARIO&idProducto=${prod.idProducto}`,
      { headers: { Authorization: `Bearer ${enc1Token}` } },
    );
    assert.equal(listRes.status, 200);
    const hist = (await listRes.json()) as {
      usuarioNombre: string;
      tipo: string;
      diferenciaKg: number;
    }[];
    assert.equal(hist.length, 3);
    assert.ok(hist.every((h) => h.tipo === 'AUDITORIA_INVENTARIO' && h.usuarioNombre.length > 0));
  });

  it('impone permisos y aislamiento: ADMINISTRADOR no vende (403) y ENCARGADO no consulta otra sucursal (403)', async () => {
    const adminVenta = await fetch(`${baseUrl}/ventas`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ items: [{ idProducto: 1, formato: 'KG', cantidad: 1 }] }),
    });
    assert.equal(adminVenta.status, 403);

    const crossBranchHist = await fetch(`${baseUrl}/sucursales/${suc2Id}/ventas`, {
      headers: { Authorization: `Bearer ${enc1Token}` },
    });
    assert.equal(crossBranchHist.status, 403);
  });
});
