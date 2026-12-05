import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  INITIAL_ANOTACIONES,
  INITIAL_GASTOS,
  INITIAL_LOTES,
  INITIAL_STOCK,
  INITIAL_SUCURSALES,
  INITIAL_VENTAS,
  MOCK_USERS,
} from '../services/mockData';
import type {
  AjusteStock,
  AlertaActiva,
  Anotacion,
  ContactoSucursal,
  EstadoStock,
  GastoFijo,
  LoteItem,
  StockSucursalItem,
  SucursalResumen,
  Usuario,
  VentaItemInput,
  VentaRegistrada,
} from '../types/api';

function computeEstado(item: Pick<StockSucursalItem, 'activo' | 'cantidadDisponibleKg' | 'stockMinimoKg'>): EstadoStock {
  if (!item.activo) return 'INACTIVO';
  if (item.cantidadDisponibleKg <= 0) return 'AGOTADO';
  if (item.cantidadDisponibleKg <= item.stockMinimoKg) return 'BAJO';
  return 'NORMAL';
}

interface StoreContextValue {
  sucursales: SucursalResumen[];
  encargados: Usuario[];
  stock: StockSucursalItem[];
  lotes: LoteItem[];
  ventas: VentaRegistrada[];
  ajustes: AjusteStock[];
  gastos: GastoFijo[];
  anotaciones: Anotacion[];
  contactos: ContactoSucursal[];
  alertas: AlertaActiva[];
  marcas: string[];
  categorias: string[];

  registrarMarca: (nombre: string) => string;
  registrarCategoria: (nombre: string) => string;

  registrarVenta: (idSucursal: number, vendedorNombre: string, items: VentaItemInput[]) => VentaRegistrada;
  terminarBolsa: (idSucursal: number, idProducto: number, cantidadKg: number, motivo: string) => AjusteStock;
  obtenerRemanenteBolsa: (idSucursal: number, idProducto: number) => { idLote: number; cantidadSugeridaKg: number } | null;
  ingresarLote: (params: {
    idSucursal: number;
    idProducto: number;
    unidadIngreso: 'BOLSA' | 'KG';
    cantidad: number;
    precioCompraUnitario: number;
    esStockInicial: boolean;
  }) => void;
  crearProductoEnSucursal: (params: {
    idSucursal: number;
    nombre: string;
    marca: string;
    categoria: string;
    pesoBolsaKg: number;
    precioVentaBolsa: number | null;
    precioVentaKg: number | null;
    stockMinimoKg: number;
  }) => StockSucursalItem;
  actualizarPrecios: (params: {
    idSucursal: number;
    idProducto: number;
    precioVentaBolsa: number | null;
    precioVentaKg: number | null;
    promocionPorcentaje?: number | null;
    stockMinimoKg: number;
  }) => void;
  crearContacto: (idSucursal: number, nombre: string, telefono: string, detalle?: string) => void;
  eliminarContacto: (idContacto: number) => void;
  toggleActivoProducto: (idSucursal: number, idProducto: number, activo: boolean) => void;
  obtenerUltimoPrecioCompraKg: (idSucursal: number, idProducto: number) => number | null;
  registrarGasto: (idSucursal: number, descripcion: string, monto: number, periodo: string) => void;
  editarGasto: (idGasto: number, descripcion: string, monto: number, periodo: string) => void;
  eliminarGasto: (idGasto: number) => void;
  crearAnotacion: (idSucursal: number, autorNombre: string, contenido: string) => void;
  editarAnotacion: (idAnotacion: number, contenido: string) => void;
  eliminarAnotacion: (idAnotacion: number) => void;

  // Admin
  crearSucursal: (nombre: string, direccion: string) => void;
  editarSucursal: (idSucursal: number, nombre: string, direccion: string) => void;
  bajaSucursal: (idSucursal: number) => void;
  crearEncargado: (nombre: string, email: string, password: string, idSucursal: number) => void;
  editarEncargado: (idUsuario: number, nombre: string, email: string, idSucursal: number, password?: string) => void;
  bajaEncargado: (idUsuario: number) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [sucursales, setSucursales] = useState<SucursalResumen[]>(INITIAL_SUCURSALES);
  const [encargados, setEncargados] = useState<Usuario[]>(
    Object.values(MOCK_USERS)
      .map((u) => u.usuario)
      .filter((u) => u.rol === 'ENCARGADO'),
  );
  const [stock, setStock] = useState<StockSucursalItem[]>(INITIAL_STOCK);
  const [lotes, setLotes] = useState<LoteItem[]>(INITIAL_LOTES);
  const [ventas, setVentas] = useState<VentaRegistrada[]>(INITIAL_VENTAS);
  const [ajustes, setAjustes] = useState<AjusteStock[]>([]);
  const [gastos, setGastos] = useState<GastoFijo[]>(INITIAL_GASTOS);
  const [anotaciones, setAnotaciones] = useState<Anotacion[]>(INITIAL_ANOTACIONES);
  const [contactos, setContactos] = useState<ContactoSucursal[]>([
    {
      idContacto: 1,
      idSucursal: 1,
      nombre: 'Distribuidora Purina (Reparto)',
      telefono: '342-555-0148',
      detalle: 'Entregas martes y viernes',
    },
  ]);
  const [marcas, setMarcas] = useState<string[]>(() =>
    Array.from(new Set(INITIAL_STOCK.map((s) => s.marca))),
  );
  const [categorias, setCategorias] = useState<string[]>(() =>
    Array.from(new Set(INITIAL_STOCK.map((s) => s.categoria))),
  );

  function registrarMarca(nombre: string): string {
    const clean = nombre.trim();
    if (!clean) return 'Genérica';
    const existing = marcas.find((m) => m.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    setMarcas((prev) => [...prev, clean]);
    return clean;
  }

  function registrarCategoria(nombre: string): string {
    const clean = nombre.trim();
    if (!clean) return 'Alimento';
    const existing = categorias.find((c) => c.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    setCategorias((prev) => [...prev, clean]);
    return clean;
  }

  const alertas = useMemo<AlertaActiva[]>(() => {
    const out: AlertaActiva[] = [];
    for (const s of stock) {
      if (s.activo && (s.estadoStock === 'BAJO' || s.estadoStock === 'AGOTADO')) {
        const suc = sucursales.find((x) => x.idSucursal === s.idSucursal);
        out.push({
          id: `stock-${s.idSucursal}-${s.idProducto}`,
          idSucursal: s.idSucursal,
          sucursalNombre: suc?.nombre ?? `Sucursal ${s.idSucursal}`,
          tipo: 'STOCK_BAJO',
          mensaje: `${s.nombre} (${s.pesoBolsaKg} kg): ${s.cantidadDisponibleKg.toFixed(2)} kg disponibles (mín. ${s.stockMinimoKg} kg)`,
        });
      }
    }
    return out;
  }, [stock, sucursales]);

  function obtenerUltimoPrecioCompraKg(idSucursal: number, idProducto: number): number | null {
    const match = lotes
      .filter((l) => l.idSucursal === idSucursal && l.idProducto === idProducto)
      .sort((a, b) => b.idLote - a.idLote);
    return match[0]?.precioCompraKg ?? null;
  }

  function obtenerRemanenteBolsa(idSucursal: number, idProducto: number) {
    const prod = stock.find((s) => s.idSucursal === idSucursal && s.idProducto === idProducto);
    const activeLotes = lotes
      .filter((l) => l.idSucursal === idSucursal && l.idProducto === idProducto && l.cantidadRestanteKg > 0)
      .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote);
    const oldest = activeLotes[0];
    if (!prod || !oldest) return null;

    const remainder = Number((oldest.cantidadRestanteKg % prod.pesoBolsaKg).toFixed(3));
    const cantidadSugeridaKg = remainder > 0 ? remainder : Math.min(oldest.cantidadRestanteKg, prod.pesoBolsaKg);
    return { idLote: oldest.idLote, cantidadSugeridaKg };
  }

  function registrarVenta(
    idSucursal: number,
    vendedorNombre: string,
    itemsInput: VentaItemInput[],
  ): VentaRegistrada {
    if (itemsInput.length === 0) {
      throw new Error('Agregá al menos un producto a la venta.');
    }

    const nextLotes = lotes.map((l) => ({ ...l }));
    const nextStock = stock.map((s) => ({ ...s }));
    const nextAjustes: AjusteStock[] = [];
    const detalleItems: VentaRegistrada['items'] = [];
    let total = 0;
    let costoFifoTotal = 0;

    for (const input of itemsInput) {
      const prod = nextStock.find((s) => s.idSucursal === idSucursal && s.idProducto === input.idProducto);
      if (!prod || !prod.activo) {
        throw new Error('Producto no disponible en esta sucursal.');
      }
      if (input.cantidad <= 0) {
        throw new Error(`La cantidad para ${prod.nombre} debe ser mayor a cero.`);
      }

      const kgDescontados =
        input.formato === 'BOLSA'
          ? Number((input.cantidad * prod.pesoBolsaKg).toFixed(3))
          : Number(input.cantidad.toFixed(3));

      const precioBase =
        input.formato === 'BOLSA' ? prod.precioVentaBolsa : prod.precioVentaKg;

      if (precioBase == null) {
        throw new Error(`${prod.nombre} no tiene precio configurado para formato ${input.formato}.`);
      }
      const promoPct = prod.promocionPorcentaje && prod.promocionPorcentaje > 0 ? prod.promocionPorcentaje : 0;
      const precioConPromo = Math.round(precioBase * (1 - promoPct / 100) * 100) / 100;
      const subtotalCalculado = Math.round(input.cantidad * precioConPromo * 100) / 100;
      const subtotalFinal =
        input.subtotalManual != null && input.subtotalManual > 0
          ? Math.round(input.subtotalManual * 100) / 100
          : subtotalCalculado;
      const precioAplicado = Math.round((subtotalFinal / input.cantidad) * 100) / 100;
      const subtotalLista = Math.round(precioBase * input.cantidad * 100) / 100;
      const descuentoPromocion = Math.max(0, Math.round((subtotalLista - subtotalFinal) * 100) / 100);
      if (kgDescontados > prod.cantidadDisponibleKg + 1e-6) {
        throw new Error(
          `Stock insuficiente para ${prod.nombre}: disponible ${prod.cantidadDisponibleKg.toFixed(2)} kg.`,
        );
      }

      // Consumo FIFO
      let porDescontar = kgDescontados;
      const productLotes = nextLotes
        .filter((l) => l.idSucursal === idSucursal && l.idProducto === input.idProducto && l.cantidadRestanteKg > 0)
        .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote);

      for (const lote of productLotes) {
        if (porDescontar <= 0) break;
        const usado = Math.min(lote.cantidadRestanteKg, porDescontar);
        lote.cantidadRestanteKg = Number((lote.cantidadRestanteKg - usado).toFixed(3));
        porDescontar = Number((porDescontar - usado).toFixed(3));
        costoFifoTotal += usado * lote.precioCompraKg;
      }

      prod.cantidadDisponibleKg = Number((prod.cantidadDisponibleKg - kgDescontados).toFixed(3));

      // Si se activó el toggle "Terminar bolsa", saldar el remanente de la bolsa abierta como merma
      if (input.terminarBolsa) {
        const activeLote = nextLotes
          .filter((l) => l.idSucursal === idSucursal && l.idProducto === input.idProducto && l.cantidadRestanteKg > 0)
          .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote)[0];

        if (activeLote) {
          const rem = Number((activeLote.cantidadRestanteKg % prod.pesoBolsaKg).toFixed(3));
          const mermaKg = rem > 0 ? rem : Math.min(activeLote.cantidadRestanteKg, prod.pesoBolsaKg);
          if (mermaKg > 0) {
            activeLote.cantidadRestanteKg = Number((activeLote.cantidadRestanteKg - mermaKg).toFixed(3));
            prod.cantidadDisponibleKg = Number(Math.max(0, prod.cantidadDisponibleKg - mermaKg).toFixed(3));
            nextAjustes.push({
              idAjuste: ajustes.length + nextAjustes.length + 1,
              idSucursal,
              idProducto: prod.idProducto,
              productoNombre: prod.nombre,
              idLote: activeLote.idLote,
              tipo: 'MERMA_CIERRE_BOLSA',
              cantidadKg: mermaKg,
              costoMerma: Math.round(mermaKg * activeLote.precioCompraKg * 100) / 100,
              motivo: 'Cierre de bolsa al vender',
              fechaHora: new Date().toISOString(),
            });
          }
        }
      }

      prod.bolsasEquivalentes = Number((prod.cantidadDisponibleKg / prod.pesoBolsaKg).toFixed(3));
      prod.estadoStock = computeEstado(prod);

      const subtotal = subtotalFinal;
      total += subtotal;

      detalleItems.push({
        idProducto: prod.idProducto,
        productoNombre: `${prod.nombre} (${prod.pesoBolsaKg} kg)`,
        formato: input.formato,
        cantidad: input.cantidad,
        kgDescontados,
        precioAplicado,
        descuentoPromocion,
        subtotal,
      });
    }

    const nuevaVenta: VentaRegistrada = {
      idVenta: (ventas[0]?.idVenta ?? 400) + 1,
      idSucursal,
      fechaHora: new Date().toISOString(),
      vendedorNombre,
      total: Math.round(total * 100) / 100,
      costoFifoTotal: Math.round(costoFifoTotal * 100) / 100,
      items: detalleItems,
    };

    setLotes(nextLotes);
    setStock(nextStock);
    if (nextAjustes.length > 0) {
      setAjustes((prev) => [...nextAjustes, ...prev]);
    }
    setVentas((prev) => [nuevaVenta, ...prev]);
    return nuevaVenta;
  }

  function terminarBolsa(idSucursal: number, idProducto: number, cantidadKg: number, motivo: string): AjusteStock {
    if (cantidadKg <= 0) {
      throw new Error('La cantidad de merma debe ser mayor a cero.');
    }
    const nextLotes = lotes.map((l) => ({ ...l }));
    const nextStock = stock.map((s) => ({ ...s }));
    const prod = nextStock.find((s) => s.idSucursal === idSucursal && s.idProducto === idProducto);
    const oldest = nextLotes
      .filter((l) => l.idSucursal === idSucursal && l.idProducto === idProducto && l.cantidadRestanteKg > 0)
      .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote)[0];

    if (!prod || !oldest) {
      throw new Error('No hay lotes activos con saldo disponible para cerrar.');
    }
    if (cantidadKg > oldest.cantidadRestanteKg + 1e-6) {
      throw new Error(`La merma no puede superar el saldo del lote (${oldest.cantidadRestanteKg} kg).`);
    }

    oldest.cantidadRestanteKg = Number((oldest.cantidadRestanteKg - cantidadKg).toFixed(3));
    prod.cantidadDisponibleKg = Number(Math.max(0, prod.cantidadDisponibleKg - cantidadKg).toFixed(3));
    prod.bolsasEquivalentes = Number((prod.cantidadDisponibleKg / prod.pesoBolsaKg).toFixed(3));
    prod.estadoStock = computeEstado(prod);

    const ajuste: AjusteStock = {
      idAjuste: ajustes.length + 1,
      idSucursal,
      idProducto,
      productoNombre: prod.nombre,
      idLote: oldest.idLote,
      tipo: 'MERMA_CIERRE_BOLSA',
      cantidadKg,
      costoMerma: Math.round(cantidadKg * oldest.precioCompraKg * 100) / 100,
      motivo: motivo.trim() || 'Cierre físico de bolsa en mostrador',
      fechaHora: new Date().toISOString(),
    };

    setLotes(nextLotes);
    setStock(nextStock);
    setAjustes((prev) => [ajuste, ...prev]);
    return ajuste;
  }

  function ingresarLote(params: {
    idSucursal: number;
    idProducto: number;
    unidadIngreso: 'BOLSA' | 'KG';
    cantidad: number;
    precioCompraUnitario: number;
    esStockInicial: boolean;
  }) {
    if (params.cantidad <= 0 || params.precioCompraUnitario <= 0) {
      throw new Error('Cantidad y costo de compra deben ser mayores a cero.');
    }
    const prod = stock.find((s) => s.idSucursal === params.idSucursal && s.idProducto === params.idProducto);
    if (!prod) {
      throw new Error('Producto no encontrado en esta sucursal.');
    }

    const cantidadIngresadaKg =
      params.unidadIngreso === 'BOLSA'
        ? Number((params.cantidad * prod.pesoBolsaKg).toFixed(3))
        : Number(params.cantidad.toFixed(3));
    const precioCompraKg =
      params.unidadIngreso === 'BOLSA'
        ? Math.round((params.precioCompraUnitario / prod.pesoBolsaKg) * 100) / 100
        : params.precioCompraUnitario;

    const nuevoLote: LoteItem = {
      idLote: (lotes[lotes.length - 1]?.idLote ?? 100) + 1,
      idSucursal: params.idSucursal,
      idProducto: params.idProducto,
      cantidadIngresadaKg,
      cantidadRestanteKg: cantidadIngresadaKg,
      precioCompraKg,
      esStockInicial: params.esStockInicial,
      fechaIngreso: new Date().toISOString().slice(0, 10),
    };

    setLotes((prev) => [...prev, nuevoLote]);
    setStock((prev) =>
      prev.map((s) => {
        if (s.idSucursal !== params.idSucursal || s.idProducto !== params.idProducto) return s;
        const cantidadDisponibleKg = Number((s.cantidadDisponibleKg + cantidadIngresadaKg).toFixed(3));
        const updated = {
          ...s,
          cantidadDisponibleKg,
          bolsasEquivalentes: Number((cantidadDisponibleKg / s.pesoBolsaKg).toFixed(3)),
        };
        return { ...updated, estadoStock: computeEstado(updated) };
      }),
    );
  }

  function crearProductoEnSucursal(params: {
    idSucursal: number;
    nombre: string;
    marca: string;
    categoria: string;
    pesoBolsaKg: number;
    precioVentaBolsa: number | null;
    precioVentaKg: number | null;
    stockMinimoKg: number;
  }): StockSucursalItem {
    if (!params.nombre.trim() || params.pesoBolsaKg <= 0) {
      throw new Error('Nombre y peso de bolsa (> 0) son obligatorios.');
    }
    if (params.precioVentaBolsa == null && params.precioVentaKg == null) {
      throw new Error('Definí al menos un precio (por bolsa o por kg).');
    }
    const maxId = stock.reduce((acc, item) => Math.max(acc, item.idProducto), 0);
    const nuevo: StockSucursalItem = {
      idSucursal: params.idSucursal,
      idProducto: maxId + 1,
      nombre: params.nombre.trim(),
      marca: params.marca.trim() || 'Genérica',
      categoria: params.categoria.trim() || 'Alimento',
      pesoBolsaKg: params.pesoBolsaKg,
      cantidadDisponibleKg: 0,
      bolsasEquivalentes: 0,
      precioVentaBolsa: params.precioVentaBolsa,
      precioVentaKg: params.precioVentaKg,
      stockMinimoKg: Math.max(0, params.stockMinimoKg),
      activo: true,
      estadoStock: 'AGOTADO',
    };
    setStock((prev) => [nuevo, ...prev]);
    return nuevo;
  }

  function actualizarPrecios(params: {
    idSucursal: number;
    idProducto: number;
    precioVentaBolsa: number | null;
    precioVentaKg: number | null;
    promocionPorcentaje?: number | null;
    stockMinimoKg: number;
  }) {
    const prod = stock.find((s) => s.idSucursal === params.idSucursal && s.idProducto === params.idProducto);
    if (!prod) throw new Error('Producto no encontrado.');
    const promo = params.promocionPorcentaje && params.promocionPorcentaje > 0 ? params.promocionPorcentaje : 0;
    if (promo >= 100 || promo < 0) {
      throw new Error('El porcentaje de promoción debe estar entre 0% y 99%.');
    }
    const factor = 1 - promo / 100;
    const minCostoKg = obtenerUltimoPrecioCompraKg(params.idSucursal, params.idProducto);
    if (minCostoKg != null) {
      if (params.precioVentaKg != null && params.precioVentaKg * factor < minCostoKg) {
        throw new Error(`Con la promoción, el precio por kg queda debajo del costo ($${minCostoKg}/kg).`);
      }
      if (params.precioVentaBolsa != null && (params.precioVentaBolsa * factor) / prod.pesoBolsaKg < minCostoKg) {
        throw new Error(
          `Con la promoción, el precio por bolsa queda debajo de $${minCostoKg}/kg (último lote).`,
        );
      }
    }
    setStock((prev) =>
      prev.map((s) => {
        if (s.idSucursal !== params.idSucursal || s.idProducto !== params.idProducto) return s;
        const updated = {
          ...s,
          precioVentaBolsa: params.precioVentaBolsa,
          precioVentaKg: params.precioVentaKg,
          promocionPorcentaje: promo > 0 ? promo : null,
          stockMinimoKg: params.stockMinimoKg,
        };
        return { ...updated, estadoStock: computeEstado(updated) };
      }),
    );
  }

  function toggleActivoProducto(idSucursal: number, idProducto: number, activo: boolean) {
    setStock((prev) =>
      prev.map((s) => {
        if (s.idSucursal !== idSucursal || s.idProducto !== idProducto) return s;
        const updated = { ...s, activo };
        return { ...updated, estadoStock: computeEstado(updated) };
      }),
    );
  }

  function registrarGasto(idSucursal: number, descripcion: string, monto: number, periodo: string) {
    if (!descripcion.trim() || !Number.isFinite(monto) || monto <= 0) {
      throw new Error('Descripción y monto mayor a cero son obligatorios.');
    }
    setGastos((prev) => [
      { idGasto: (prev[0]?.idGasto ?? 0) + 1, idSucursal, descripcion: descripcion.trim(), monto, periodo },
      ...prev,
    ]);
  }

  function editarGasto(idGasto: number, descripcion: string, monto: number, periodo: string) {
    if (!descripcion.trim() || !Number.isFinite(monto) || monto <= 0) {
      throw new Error('Descripción y monto mayor a cero son obligatorios.');
    }
    setGastos((prev) =>
      prev.map((g) =>
        g.idGasto === idGasto ? { ...g, descripcion: descripcion.trim(), monto, periodo } : g,
      ),
    );
  }

  function eliminarGasto(idGasto: number) {
    setGastos((prev) => prev.filter((g) => g.idGasto !== idGasto));
  }

  function crearAnotacion(idSucursal: number, autorNombre: string, contenido: string) {
    if (!contenido.trim()) throw new Error('La anotación no puede estar vacía.');
    setAnotaciones((prev) => [
      {
        idAnotacion: (prev[0]?.idAnotacion ?? 0) + 1,
        idSucursal,
        autorNombre,
        contenido: contenido.trim(),
        fechaCreacion: new Date().toISOString(),
      },
      ...prev,
    ]);
  }

  function editarAnotacion(idAnotacion: number, contenido: string) {
    if (!contenido.trim()) throw new Error('La anotación no puede estar vacía.');
    setAnotaciones((prev) =>
      prev.map((a) =>
        a.idAnotacion === idAnotacion
          ? { ...a, contenido: contenido.trim(), fechaCreacion: new Date().toISOString() }
          : a,
      ),
    );
  }

  function eliminarAnotacion(idAnotacion: number) {
    setAnotaciones((prev) => prev.filter((a) => a.idAnotacion !== idAnotacion));
  }

  function crearContacto(idSucursal: number, nombre: string, telefono: string, detalle?: string) {
    if (!nombre.trim() || !telefono.trim()) {
      throw new Error('Nombre y teléfono son obligatorios.');
    }
    setContactos((prev) => [
      {
        idContacto: (prev[0]?.idContacto ?? 0) + 1,
        idSucursal,
        nombre: nombre.trim(),
        telefono: telefono.trim(),
        detalle: detalle?.trim() || undefined,
      },
      ...prev,
    ]);
  }

  function eliminarContacto(idContacto: number) {
    setContactos((prev) => prev.filter((c) => c.idContacto !== idContacto));
  }

  function crearSucursal(nombre: string, direccion: string) {
    const clean = nombre.trim();
    if (!clean || !direccion.trim()) throw new Error('Nombre y dirección son obligatorios.');
    if (sucursales.some((s) => s.nombre.toLowerCase() === clean.toLowerCase())) {
      throw new Error('Ya existe una sucursal con ese nombre.');
    }
    setSucursales((prev) => [
      ...prev,
      { idSucursal: prev.length + 1, nombre: clean, direccion: direccion.trim(), activa: true },
    ]);
  }

  function editarSucursal(idSucursal: number, nombre: string, direccion: string) {
    const clean = nombre.trim();
    if (!clean || !direccion.trim()) throw new Error('Nombre y dirección son obligatorios.');
    if (sucursales.some((s) => s.idSucursal !== idSucursal && s.nombre.toLowerCase() === clean.toLowerCase())) {
      throw new Error('Ya existe otra sucursal con ese nombre.');
    }
    setSucursales((prev) =>
      prev.map((s) => (s.idSucursal === idSucursal ? { ...s, nombre: clean, direccion: direccion.trim() } : s)),
    );
  }

  function bajaSucursal(idSucursal: number) {
    setSucursales((prev) => prev.map((s) => (s.idSucursal === idSucursal ? { ...s, activa: false } : s)));
    setEncargados((prev) => prev.map((e) => (e.idSucursal === idSucursal ? { ...e, activo: false } : e)));
  }

  function crearEncargado(nombre: string, email: string, password: string, idSucursal: number) {
    const cleanEmail = email.trim().toLowerCase();
    if (!nombre.trim() || !cleanEmail.includes('@')) {
      throw new Error('Nombre y email válido son obligatorios.');
    }
    if (password.length < 8) {
      throw new Error('La contraseña debe tener al menos 8 caracteres.');
    }
    if (encargados.some((e) => e.email.toLowerCase() === cleanEmail)) {
      throw new Error('El email ya está en uso.');
    }
    const suc = sucursales.find((s) => s.idSucursal === idSucursal && s.activa);
    if (!suc) throw new Error('Debe seleccionar una sucursal activa.');
    const nuevo: Usuario = {
      idUsuario: prevMaxId(encargados) + 1,
      idOrganizacion: 1,
      idSucursal,
      sucursalNombre: suc.nombre,
      nombre: nombre.trim(),
      email: cleanEmail,
      rol: 'ENCARGADO',
      activo: true,
    };
    MOCK_USERS[cleanEmail] = { password, usuario: nuevo };
    setEncargados((prev) => [...prev, nuevo]);
  }

  function prevMaxId(list: Usuario[]) {
    return list.reduce((acc, u) => Math.max(acc, u.idUsuario), 20);
  }

  function editarEncargado(
    idUsuario: number,
    nombre: string,
    email: string,
    idSucursal: number,
    password?: string,
  ) {
    const cleanEmail = email.trim().toLowerCase();
    if (!nombre.trim() || !cleanEmail.includes('@')) {
      throw new Error('Nombre y email válido son obligatorios.');
    }
    if (password && password.length < 8) {
      throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
    }
    if (encargados.some((e) => e.idUsuario !== idUsuario && e.email.toLowerCase() === cleanEmail)) {
      throw new Error('El email ya está en uso.');
    }
    const suc = sucursales.find((s) => s.idSucursal === idSucursal && s.activa);
    if (!suc) throw new Error('Debe seleccionar una sucursal activa.');
    const old = encargados.find((e) => e.idUsuario === idUsuario);
    const updatedUser: Usuario = {
      idUsuario,
      idOrganizacion: 1,
      idSucursal,
      sucursalNombre: suc.nombre,
      nombre: nombre.trim(),
      email: cleanEmail,
      rol: 'ENCARGADO',
      activo: old?.activo ?? true,
    };
    const prevCreds = old ? MOCK_USERS[old.email.toLowerCase()] : undefined;
    if (old && old.email.toLowerCase() !== cleanEmail) {
      delete MOCK_USERS[old.email.toLowerCase()];
    }
    MOCK_USERS[cleanEmail] = {
      password: password && password.length >= 8 ? password : prevCreds?.password ?? 'password123',
      usuario: updatedUser,
    };
    setEncargados((prev) => prev.map((e) => (e.idUsuario === idUsuario ? updatedUser : e)));
  }

  function bajaEncargado(idUsuario: number) {
    setEncargados((prev) => prev.map((e) => (e.idUsuario === idUsuario ? { ...e, activo: false } : e)));
  }

  return (
    <StoreContext.Provider
      value={{
        sucursales,
        encargados,
        stock,
        lotes,
        ventas,
        ajustes,
        gastos,
        anotaciones,
        contactos,
        alertas,
        marcas,
        categorias,
        registrarMarca,
        registrarCategoria,
        registrarVenta,
        terminarBolsa,
        obtenerRemanenteBolsa,
        ingresarLote,
        crearProductoEnSucursal,
        actualizarPrecios,
        toggleActivoProducto,
        obtenerUltimoPrecioCompraKg,
        registrarGasto,
        editarGasto,
        eliminarGasto,
        crearAnotacion,
        editarAnotacion,
        eliminarAnotacion,
        crearContacto,
        eliminarContacto,
        crearSucursal,
        editarSucursal,
        bajaSucursal,
        crearEncargado,
        editarEncargado,
        bajaEncargado,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore debe usarse dentro de StoreProvider');
  return ctx;
}
