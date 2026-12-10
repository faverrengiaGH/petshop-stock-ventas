import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { app } from '../src/app';
import { signAccessToken } from '../src/lib/jwt';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/prisma';

const RUN = `stock-${Date.now()}`;

describe('Catálogo, Stock, Lotes (CU-04), Precios/RN-06-2 (CU-06), Baja (CU-09) y Valorización (CU-08)', () => {
  let server: Server;
  let baseUrl: string;
  let orgAId: number;
  let orgBId: number;
  let sucA1Id: number;
  let sucA2Id: number;
  let sucB1Id: number;
  let encargadoA1Token: string;
  let adminAToken: string;
  let adminBToken: string;
  let prodOrgBId: number;

  before(async () => {
    const orgA = await prisma.organizacion.create({ data: { nombre: `OrgA ${RUN}` } });
    const orgB = await prisma.organizacion.create({ data: { nombre: `OrgB ${RUN}` } });
    orgAId = orgA.idOrganizacion;
    orgBId = orgB.idOrganizacion;

    const [sucA1, sucA2, sucB1] = await Promise.all([
      prisma.sucursal.create({ data: { idOrganizacion: orgAId, nombre: 'Centro', direccion: 'Dir 1' } }),
      prisma.sucursal.create({ data: { idOrganizacion: orgAId, nombre: 'Norte', direccion: 'Dir 2' } }),
      prisma.sucursal.create({ data: { idOrganizacion: orgBId, nombre: 'Ajena', direccion: 'Dir 3' } }),
    ]);
    sucA1Id = sucA1.idSucursal;
    sucA2Id = sucA2.idSucursal;
    sucB1Id = sucB1.idSucursal;

    const passHash = await hashPassword('StockPass123!');
    const [encA1, adminA, adminB] = await Promise.all([
      prisma.usuario.create({
        data: {
          idOrganizacion: orgAId,
          idSucursal: sucA1Id,
          nombre: 'Encargado A1',
          email: `enc-a1.${RUN}@test.local`,
          passwordHash: passHash,
          rol: 'ENCARGADO',
        },
      }),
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
    ]);

    const prodB = await prisma.producto.create({
      data: {
        idOrganizacion: orgBId,
        nombre: 'Producto Org B',
        marca: 'Otra',
        categoria: 'Gatos',
        pesoBolsaKg: 10,
      },
    });
    prodOrgBId = prodB.idProducto;

    encargadoA1Token = signAccessToken({
      idUsuario: encA1.idUsuario,
      idOrganizacion: orgAId,
      idSucursal: sucA1Id,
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
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.historialPrecio.deleteMany({
      where: { idOrganizacion: { in: [orgAId, orgBId] } },
    });
    await prisma.lote.deleteMany({ where: { idSucursal: { in: [sucA1Id, sucA2Id, sucB1Id] } } });
    await prisma.stockSucursal.deleteMany({
      where: { idSucursal: { in: [sucA1Id, sucA2Id, sucB1Id] } },
    });
    await prisma.producto.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.usuario.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.sucursal.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.organizacion.deleteMany({ where: { idOrganizacion: { in: [orgAId, orgBId] } } });
    await prisma.$disconnect();
  });

  it('POST /productos normaliza marca y categoría sin duplicados por mayúsculas/minúsculas', async () => {
    const r1 = await fetch(`${baseUrl}/productos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${encargadoA1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nombre: 'Dog Chow Adulto',
        marca: 'Purina',
        categoria: 'Perros',
        pesoBolsaKg: 20,
      }),
    });
    assert.equal(r1.status, 201);

    const r2 = await fetch(`${baseUrl}/productos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${encargadoA1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nombre: 'Dog Chow Cachorro',
        marca: 'purina',
        categoria: 'PERROS',
        pesoBolsaKg: 15,
      }),
    });
    assert.equal(r2.status, 201);
    const p2 = (await r2.json()) as { marca: string; categoria: string };
    assert.equal(p2.marca, 'Purina');
    assert.equal(p2.categoria, 'Perros');
  });

  it('CU-04 + CU-05 + CU-06 (RN-06-2) + CU-08 + CU-09 + CU-23 flujo completo', async () => {
    const prodRes = await fetch(`${baseUrl}/productos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${encargadoA1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nombre: 'Excellent Adulto',
        marca: 'Purina',
        categoria: 'Perros',
        pesoBolsaKg: 20,
      }),
    });
    assert.equal(prodRes.status, 201);
    const prod = (await prodRes.json()) as { idProducto: number };

    // Lote 1 en BOLSA: 2 bolsas x 20kg = 40kg @ $40.000/bolsa = $2.000/kg
    const lote1Res = await fetch(`${baseUrl}/sucursales/${sucA1Id}/lotes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${encargadoA1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        idProducto: prod.idProducto,
        unidadIngreso: 'BOLSA',
        cantidad: 2,
        precioCompraUnitario: 40000,
        esStockInicial: true,
        fechaIngreso: '2026-12-01',
      }),
    });
    assert.equal(lote1Res.status, 201);
    const lote1Body = (await lote1Res.json()) as {
      lote: { cantidadIngresadaKg: number; precioCompraKg: number };
      stock: { cantidadDisponibleKg: number; bolsasEquivalentes: number };
    };
    assert.equal(lote1Body.lote.cantidadIngresadaKg, 40);
    assert.equal(lote1Body.lote.precioCompraKg, 2000);
    assert.equal(lote1Body.stock.cantidadDisponibleKg, 40);
    assert.equal(lote1Body.stock.bolsasEquivalentes, 2);

    // Lote 2 en KG: 10kg @ $2.500/kg (más reciente -> último costo = $2.500/kg)
    const lote2Res = await fetch(`${baseUrl}/sucursales/${sucA1Id}/lotes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        idProducto: prod.idProducto,
        unidadIngreso: 'KG',
        cantidad: 10,
        precioCompraUnitario: 2500,
        esStockInicial: false,
        fechaIngreso: '2026-12-05',
      }),
    });
    assert.equal(lote2Res.status, 201);

    // CU-06 RN-06-2: precio $2.800/kg con 20% promo = $2.240/kg < $2.500/kg -> 409
    const badPriceRes = await fetch(
      `${baseUrl}/sucursales/${sucA1Id}/stock/${prod.idProducto}/precios`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${encargadoA1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          precioVentaBolsa: 65000,
          precioVentaKg: 2800,
          promocionPorcentaje: 20,
          stockMinimoKg: 60,
        }),
      },
    );
    assert.equal(badPriceRes.status, 409);
    assert.equal(
      ((await badPriceRes.json()) as { error: { code: string } }).error.code,
      'PRECIO_MENOR_AL_COSTO',
    );

    // Precio válido con 10% promo: $3.000 * 0.9 = $2.700 >= $2.500; bolsa $60.000 * 0.9 / 20 = $2.700 >= $2.500
    const okPriceRes = await fetch(
      `${baseUrl}/sucursales/${sucA1Id}/stock/${prod.idProducto}/precios`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${encargadoA1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          precioVentaBolsa: 60000,
          precioVentaKg: 3000,
          promocionPorcentaje: 10,
          stockMinimoKg: 60,
        }),
      },
    );
    assert.equal(okPriceRes.status, 200);
    const updatedStock = (await okPriceRes.json()) as {
      estadoStock: string;
      promocionPorcentaje: number;
    };
    // 50kg <= 60kg mínimo -> estado BAJO
    assert.equal(updatedStock.estadoStock, 'BAJO');
    assert.equal(updatedStock.promocionPorcentaje, 10);

    // CU-23: detalle con ultimoPrecioCompraKg, costoFifoKg y margenPorcentaje
    const detailRes = await fetch(`${baseUrl}/sucursales/${sucA1Id}/stock/${prod.idProducto}`, {
      headers: { Authorization: `Bearer ${encargadoA1Token}` },
    });
    assert.equal(detailRes.status, 200);
    const detail = (await detailRes.json()) as {
      ultimoPrecioCompraKg: number;
      costoFifoKg: number;
      margenPorcentaje: number;
    };
    assert.equal(detail.ultimoPrecioCompraKg, 2500);
    assert.equal(detail.costoFifoKg, 2000);
    // ($2.700 - $2.000) / $2.000 * 100 = 35%
    assert.equal(detail.margenPorcentaje, 35);

    // CU-08: valorización FIFO ponderada: (40*2000 + 10*2500) = 105.000 / 50kg = $2.100/kg
    const valRes = await fetch(`${baseUrl}/sucursales/${sucA1Id}/valorizacion`, {
      headers: { Authorization: `Bearer ${encargadoA1Token}` },
    });
    assert.equal(valRes.status, 200);
    const valList = (await valRes.json()) as {
      idProducto: number;
      cantidadDisponibleKg: number;
      costoPromedioKg: number;
      valorTotalStock: number;
      lotes: unknown[];
    }[];
    const prodVal = valList.find((v) => v.idProducto === prod.idProducto);
    assert.ok(prodVal);
    assert.equal(prodVal.cantidadDisponibleKg, 50);
    assert.equal(prodVal.costoPromedioKg, 2100);
    assert.equal(prodVal.valorTotalStock, 105000);
    assert.equal(prodVal.lotes.length, 2);

    // CU-09: baja con stock > 0 sin confirmar -> 409; confirmada -> 200 INACTIVO
    const bajaWarn = await fetch(
      `${baseUrl}/sucursales/${sucA1Id}/stock/${prod.idProducto}/baja`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${encargadoA1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ confirmado: false }),
      },
    );
    assert.equal(bajaWarn.status, 409);

    const bajaOk = await fetch(
      `${baseUrl}/sucursales/${sucA1Id}/stock/${prod.idProducto}/baja`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${encargadoA1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ confirmado: true }),
      },
    );
    assert.equal(bajaOk.status, 200);
    assert.equal(((await bajaOk.json()) as { estadoStock: string }).estadoStock, 'INACTIVO');

    // Reactivación de producto en sucursal -> vuelve a activo=true y estadoStock BAJO (50 <= 60)
    const reactivarOk = await fetch(
      `${baseUrl}/sucursales/${sucA1Id}/stock/${prod.idProducto}/reactivar`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${encargadoA1Token}` },
      },
    );
    assert.equal(reactivarOk.status, 200);
    const reactivado = (await reactivarOk.json()) as { activo: boolean; estadoStock: string };
    assert.equal(reactivado.activo, true);
    assert.equal(reactivado.estadoStock, 'BAJO');
  });

  it('impone aislamiento multi-tenant: ENCARGADO no accede a otra sucursal y no se pueden ingresar productos de otra org', async () => {
    const crossBranch = await fetch(`${baseUrl}/sucursales/${sucA2Id}/stock`, {
      headers: { Authorization: `Bearer ${encargadoA1Token}` },
    });
    assert.equal(crossBranch.status, 403);

    const crossOrg = await fetch(`${baseUrl}/sucursales/${sucA1Id}/stock`, {
      headers: { Authorization: `Bearer ${adminBToken}` },
    });
    assert.equal(crossOrg.status, 403);

    const foreignProductLote = await fetch(`${baseUrl}/sucursales/${sucA1Id}/lotes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${encargadoA1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        idProducto: prodOrgBId,
        unidadIngreso: 'KG',
        cantidad: 5,
        precioCompraUnitario: 2000,
      }),
    });
    assert.equal(foreignProductLote.status, 404);
  });

  it('PATCH /productos/:idProducto exige ADMINISTRADOR (403), aísla organización (404) y normaliza marca/categoría', async () => {
    const createRes = await fetch(`${baseUrl}/productos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nombre: 'Sabrositos Mix',
        marca: 'Sabrositos',
        categoria: 'Gatos',
        pesoBolsaKg: 10,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { idProducto: number };

    // ENCARGADO bloqueado -> 403
    const encRes = await fetch(`${baseUrl}/productos/${created.idProducto}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${encargadoA1Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nombre: 'Intento Encargado' }),
    });
    assert.equal(encRes.status, 403);

    // Body vacío -> 400
    const emptyRes = await fetch(`${baseUrl}/productos/${created.idProducto}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    assert.equal(emptyRes.status, 400);

    // Producto de otra organización -> 404
    const crossOrgRes = await fetch(`${baseUrl}/productos/${prodOrgBId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nombre: 'Cross Tenant' }),
    });
    assert.equal(crossOrgRes.status, 404);

    // Edición válida por ADMINISTRADOR normalizando marca/categoría existentes ("Purina" / "Perros")
    const patchRes = await fetch(`${baseUrl}/productos/${created.idProducto}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nombre: 'Sabrositos Adulto',
        marca: 'PURINA',
        categoria: 'perros',
        pesoBolsaKg: 15.5,
      }),
    });
    assert.equal(patchRes.status, 200);
    const updated = (await patchRes.json()) as {
      nombre: string;
      marca: string;
      categoria: string;
      pesoBolsaKg: number;
    };
    assert.equal(updated.nombre, 'Sabrositos Adulto');
    assert.equal(updated.marca, 'Purina');
    assert.equal(updated.categoria, 'Perros');
    assert.equal(updated.pesoBolsaKg, 15.5);
  });
});
