import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, USE_MOCKS } from '../services/apiClient';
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
  AuditoriaVentaItem,
  ConceptoGasto,
  ContactoSucursal,
  EstadoStock,
  GastoFijo,
  HistorialPrecioItem,
  LoteItem,
  MetodoPago,
  ReporteConsolidado,
  ReporteMensual,
  StockSucursalItem,
  SucursalResumen,
  TransferenciaStockItem,
  Usuario,
  VentaItemInput,
  VentaRegistrada,
} from '../types/api';
import { useAuth } from './AuthContext';

function computeEstado(
  item: Pick<StockSucursalItem, 'activo' | 'cantidadDisponibleKg' | 'stockMinimoKg'>,
): EstadoStock {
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
  conceptosGasto: ConceptoGasto[];
  anotaciones: Anotacion[];
  contactos: ContactoSucursal[];
  alertas: AlertaActiva[];
  historialPrecios: HistorialPrecioItem[];
  transferencias: TransferenciaStockItem[];
  auditoriaVentas: AuditoriaVentaItem[];
  marcas: string[];
  categorias: string[];
  loading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;

  registrarMarca: (nombre: string) => string;
  registrarCategoria: (nombre: string) => string;

  registrarVenta: (
    idSucursal: number,
    vendedorNombre: string,
    items: VentaItemInput[],
    metodoPago?: MetodoPago,
  ) => Promise<VentaRegistrada>;
  anularVenta: (idSucursal: number, idVenta: number, motivo: string) => Promise<VentaRegistrada>;
  editarVenta: (
    idSucursal: number,
    idVenta: number,
    body: { metodoPago?: MetodoPago; totalManual?: number; motivo: string },
  ) => Promise<VentaRegistrada>;
  transferirStock: (params: {
    idSucursalOrigen: number;
    idSucursalDestino: number;
    idProducto: number;
    cantidadKg: number;
    motivo?: string;
  }) => Promise<TransferenciaStockItem>;
  terminarBolsa: (
    idSucursal: number,
    idProducto: number,
    cantidadKg: number,
    motivo: string,
  ) => Promise<AjusteStock>;
  registrarAuditoriaStock: (params: {
    idSucursal: number;
    idProducto: number;
    stockFisicoKg: number;
    motivo: string;
    idLote?: number;
  }) => Promise<AjusteStock>;
  obtenerRemanenteBolsa: (
    idSucursal: number,
    idProducto: number,
  ) => Promise<{ idLote: number; cantidadSugeridaKg: number } | null>;
  ingresarLote: (params: {
    idSucursal: number;
    idProducto: number;
    unidadIngreso: 'BOLSA' | 'KG';
    cantidad: number;
    precioCompraUnitario: number;
    esStockInicial: boolean;
    fechaVencimiento?: string | null;
  }) => Promise<void>;
  crearProductoEnSucursal: (params: {
    idSucursal: number;
    nombre: string;
    marca: string;
    categoria: string;
    pesoBolsaKg: number;
    precioVentaBolsa: number | null;
    precioVentaKg: number | null;
    stockMinimoKg: number;
    costoBolsaCompra?: number | null;
    cantidadInicialBolsas?: number | null;
    esStockInicial?: boolean;
  }) => Promise<StockSucursalItem>;
  editarProducto: (params: {
    idProducto: number;
    nombre: string;
    marca: string;
    categoria: string;
    pesoBolsaKg: number;
  }) => Promise<void>;
  actualizarPrecios: (params: {
    idSucursal: number;
    idProducto: number;
    precioVentaBolsa: number | null;
    precioVentaKg: number | null;
    promocionPorcentaje?: number | null;
    stockMinimoKg: number;
  }) => Promise<void>;
  crearContacto: (
    idSucursal: number,
    nombre: string,
    telefono: string,
    detalle?: string,
  ) => Promise<void>;
  eliminarContacto: (idContacto: number) => Promise<void>;
  toggleActivoProducto: (
    idSucursal: number,
    idProducto: number,
    activo: boolean,
  ) => Promise<void>;
  obtenerUltimoPrecioCompraKg: (idSucursal: number, idProducto: number) => number | null;
  crearConceptoGasto: (nombre: string) => Promise<ConceptoGasto>;
  registrarGasto: (
    idSucursal: number,
    descripcion: string,
    monto: number,
    periodo: string,
    idConcepto?: number,
  ) => Promise<void>;
  editarGasto: (
    idGasto: number,
    descripcion: string,
    monto: number,
    periodo: string,
    idConcepto?: number | null,
  ) => Promise<void>;
  eliminarGasto: (idGasto: number) => Promise<void>;
  crearAnotacion: (
    idSucursal: number,
    autorNombre: string,
    contenido: string,
  ) => Promise<void>;
  editarAnotacion: (idAnotacion: number, contenido: string) => Promise<void>;
  eliminarAnotacion: (idAnotacion: number) => Promise<void>;

  // Reportes server-side
  obtenerReporteMensual: (
    idSucursal: number,
    params: string | { periodo?: string; desde?: string; hasta?: string },
  ) => Promise<ReporteMensual | null>;
  obtenerReporteConsolidado: (
    params: string | { periodo?: string; desde?: string; hasta?: string; idSucursal?: number },
  ) => Promise<ReporteConsolidado | null>;

  // Admin
  crearSucursal: (nombre: string, direccion: string) => Promise<void>;
  editarSucursal: (idSucursal: number, nombre: string, direccion: string) => Promise<void>;
  bajaSucursal: (idSucursal: number) => Promise<void>;
  crearEncargado: (
    nombre: string,
    email: string,
    password: string,
    idSucursal: number,
  ) => Promise<void>;
  editarEncargado: (
    idUsuario: number,
    nombre: string,
    email: string,
    idSucursal: number,
    password?: string,
  ) => Promise<void>;
  bajaEncargado: (idUsuario: number) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { token, usuario } = useAuth();

  const [sucursales, setSucursales] = useState<SucursalResumen[]>(() =>
    USE_MOCKS ? INITIAL_SUCURSALES : [],
  );
  const [encargados, setEncargados] = useState<Usuario[]>(() =>
    USE_MOCKS
      ? Object.values(MOCK_USERS)
          .map((u) => u.usuario)
          .filter((u) => u.rol === 'ENCARGADO')
      : [],
  );
  const [stock, setStock] = useState<StockSucursalItem[]>(() =>
    USE_MOCKS ? INITIAL_STOCK : [],
  );
  const [lotes, setLotes] = useState<LoteItem[]>(() => (USE_MOCKS ? INITIAL_LOTES : []));
  const [ventas, setVentas] = useState<VentaRegistrada[]>(() =>
    USE_MOCKS ? INITIAL_VENTAS : [],
  );
  const [ajustes, setAjustes] = useState<AjusteStock[]>([]);
  const [gastos, setGastos] = useState<GastoFijo[]>(() => (USE_MOCKS ? INITIAL_GASTOS : []));
  const [conceptosGasto, setConceptosGasto] = useState<ConceptoGasto[]>(() =>
    USE_MOCKS
      ? [
          { idConcepto: 1, nombre: 'Alquiler' },
          { idConcepto: 2, nombre: 'Energía eléctrica' },
          { idConcepto: 3, nombre: 'Agua' },
          { idConcepto: 4, nombre: 'Internet / Teléfono' },
          { idConcepto: 5, nombre: 'Sueldos' },
          { idConcepto: 6, nombre: 'Impuestos / Monotributo' },
          { idConcepto: 7, nombre: 'Fletes / Envíos' },
          { idConcepto: 8, nombre: 'Mantenimiento' },
          { idConcepto: 9, nombre: 'Otros' },
        ]
      : [],
  );
  const [anotaciones, setAnotaciones] = useState<Anotacion[]>(() =>
    USE_MOCKS ? INITIAL_ANOTACIONES : [],
  );
  const [contactos, setContactos] = useState<ContactoSucursal[]>(() =>
    USE_MOCKS
      ? [
          {
            idContacto: 1,
            idSucursal: 1,
            nombre: 'Distribuidora Sur (Juan)',
            telefono: '11-5555-0142',
            detalle: 'Pedidos los martes',
          },
          {
            idContacto: 2,
            idSucursal: 1,
            nombre: 'Flete Express',
            telefono: '11-5555-0199',
            detalle: 'Entregas en el día',
          },
        ]
      : [],
  );
  const [alertasFromApi, setAlertasFromApi] = useState<AlertaActiva[]>([]);
  const [historialPrecios, setHistorialPrecios] = useState<HistorialPrecioItem[]>([]);
  const [transferencias, setTransferencias] = useState<TransferenciaStockItem[]>([]);
  const [auditoriaVentas, setAuditoriaVentas] = useState<AuditoriaVentaItem[]>([]);
  const [marcas, setMarcas] = useState<string[]>(() =>
    Array.from(new Set((USE_MOCKS ? INITIAL_STOCK : []).map((s) => s.marca))).sort((a, b) =>
      a.localeCompare(b),
    ),
  );
  const [categorias, setCategorias] = useState<string[]>(() =>
    Array.from(new Set((USE_MOCKS ? INITIAL_STOCK : []).map((s) => s.categoria))).sort((a, b) =>
      a.localeCompare(b),
    ),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncCatalogMetadata = useCallback((items: { marca: string; categoria: string }[]) => {
    setMarcas((prev) =>
      Array.from(new Set([...prev, ...items.map((i) => i.marca)])).sort((a, b) =>
        a.localeCompare(b),
      ),
    );
    setCategorias((prev) =>
      Array.from(new Set([...prev, ...items.map((i) => i.categoria)])).sort((a, b) =>
        a.localeCompare(b),
      ),
    );
  }, []);

  const refreshSucursalData = useCallback(
    async (authToken: string, idSucursal: number) => {
      const [stockRes, valRes, ajustesRes, alertasRes, audVentasRes] = await Promise.all([
        api.listStock(authToken, idSucursal),
        api.getValorizacion(authToken, idSucursal),
        api.listAjustes(authToken, idSucursal),
        api.listAlertasSucursal(authToken, idSucursal).catch(() => []),
        api.listAuditoriaVentas(authToken, idSucursal).catch(() => []),
      ]);
      const flatLotes: LoteItem[] = valRes.flatMap((prod) =>
        prod.lotes.map((l) => ({
          ...l,
          idSucursal,
          idProducto: prod.idProducto,
        })),
      );
      setStock((prev) => [...prev.filter((s) => s.idSucursal !== idSucursal), ...stockRes]);
      setLotes((prev) => [...prev.filter((l) => l.idSucursal !== idSucursal), ...flatLotes]);
      setAjustes((prev) =>
        [...prev.filter((a) => a.idSucursal !== idSucursal), ...ajustesRes].sort((a, b) =>
          b.fechaHora.localeCompare(a.fechaHora),
        ),
      );
      setAuditoriaVentas((prev) =>
        [...prev.filter((a) => a.idSucursal !== idSucursal), ...audVentasRes].sort((a, b) =>
          b.fechaHora.localeCompare(a.fechaHora),
        ),
      );
      setAlertasFromApi((prev) => [
        ...prev.filter((a) => a.idSucursal !== idSucursal),
        ...alertasRes,
      ]);
      syncCatalogMetadata(stockRes);
    },
    [syncCatalogMetadata],
  );

  const refreshAll = useCallback(async () => {
    if (USE_MOCKS || !token || !usuario) return;
    setLoading(true);
    setError(null);
    try {
      if (usuario.rol === 'ENCARGADO' && usuario.idSucursal != null) {
        const idSuc = usuario.idSucursal;
        const [
          prodRes,
          conceptosRes,
          stockRes,
          valRes,
          ventasRes,
          ajustesRes,
          gastosRes,
          anotRes,
          contRes,
          alertasRes,
          histPreciosRes,
          audVentasRes,
        ] = await Promise.all([
          api.listProductos(token),
          api.listConceptosGasto(token),
          api.listStock(token, idSuc),
          api.getValorizacion(token, idSuc),
          api.listVentas(token, idSuc),
          api.listAjustes(token, idSuc),
          api.listGastos(token, idSuc),
          api.listAnotaciones(token, idSuc),
          api.listContactos(token, idSuc),
          api.listAlertasSucursal(token, idSuc).catch(() => []),
          api.listHistorialPreciosSucursal(token, idSuc).catch(() => []),
          api.listAuditoriaVentas(token, idSuc).catch(() => []),
        ]);
        const flatLotes: LoteItem[] = valRes.flatMap((prod) =>
          prod.lotes.map((l) => ({
            ...l,
            idSucursal: idSuc,
            idProducto: prod.idProducto,
          })),
        );
        setSucursales([
          {
            idSucursal: idSuc,
            nombre: usuario.sucursalNombre ?? `Sucursal ${idSuc}`,
            direccion: '',
            activa: true,
          },
        ]);
        setConceptosGasto(conceptosRes);
        setStock(stockRes);
        setLotes(flatLotes);
        setVentas(ventasRes);
        setAjustes(ajustesRes);
        setGastos(gastosRes);
        setAnotaciones(anotRes);
        setContactos(contRes);
        setAlertasFromApi(alertasRes);
        setHistorialPrecios(histPreciosRes);
        setAuditoriaVentas(audVentasRes);
        setTransferencias([]);
        syncCatalogMetadata([...prodRes, ...stockRes]);
      } else if (usuario.rol === 'ADMINISTRADOR') {
        const [sucRes, encRes, prodRes, conceptosRes, alertasRes, histPreciosRes, transRes] =
          await Promise.all([
            api.listSucursales(token),
            api.listEncargados(token),
            api.listProductos(token),
            api.listConceptosGasto(token),
            api.listAlertas(token),
            api.listAdminHistorialPrecios(token).catch(() => []),
            api.listTransferencias(token).catch(() => []),
          ]);
        setSucursales(sucRes);
        setEncargados(encRes);
        setConceptosGasto(conceptosRes);
        setAlertasFromApi(alertasRes);
        setHistorialPrecios(histPreciosRes);
        setTransferencias(transRes);

        const activas = sucRes.filter((s) => s.activa);
        const branchBundles = await Promise.all(
          activas.map(async (s) => {
            const [stockRes, valRes, ventasRes, ajustesRes, gastosRes, anotRes, audVentasRes] =
              await Promise.all([
                api.listStock(token, s.idSucursal),
                api.getValorizacion(token, s.idSucursal),
                api.listVentas(token, s.idSucursal),
                api.listAjustes(token, s.idSucursal),
                api.listGastos(token, s.idSucursal),
                api.listAnotaciones(token, s.idSucursal),
                api.listAuditoriaVentas(token, s.idSucursal).catch(() => []),
              ]);
            const flatLotes: LoteItem[] = valRes.flatMap((prod) =>
              prod.lotes.map((l) => ({
                ...l,
                idSucursal: s.idSucursal,
                idProducto: prod.idProducto,
              })),
            );
            return { stockRes, flatLotes, ventasRes, ajustesRes, gastosRes, anotRes, audVentasRes };
          }),
        );

        const allStock = branchBundles.flatMap((b) => b.stockRes);
        setStock(allStock);
        setLotes(branchBundles.flatMap((b) => b.flatLotes));
        setVentas(
          branchBundles
            .flatMap((b) => b.ventasRes)
            .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
        );
        setAjustes(
          branchBundles
            .flatMap((b) => b.ajustesRes)
            .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
        );
        setAuditoriaVentas(
          branchBundles
            .flatMap((b) => b.audVentasRes)
            .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
        );
        setGastos(branchBundles.flatMap((b) => b.gastosRes));
        setAnotaciones(
          branchBundles
            .flatMap((b) => b.anotRes)
            .sort((a, b) => b.fechaCreacion.localeCompare(a.fechaCreacion)),
        );
        syncCatalogMetadata([...prodRes, ...allStock]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar datos del servidor.');
    } finally {
      setLoading(false);
    }
  }, [token, usuario, syncCatalogMetadata]);

  useEffect(() => {
    if (USE_MOCKS) return;
    if (!token || !usuario) {
      setSucursales([]);
      setEncargados([]);
      setStock([]);
      setLotes([]);
      setVentas([]);
      setAjustes([]);
      setGastos([]);
      setConceptosGasto([]);
      setAnotaciones([]);
      setContactos([]);
      setAlertasFromApi([]);
      setMarcas([]);
      setCategorias([]);
      setError(null);
      return;
    }
    void refreshAll();
  }, [token, usuario?.idUsuario, refreshAll]);

  function registrarMarca(nombre: string): string {
    const trimmed = nombre.trim();
    if (!trimmed) return '';
    const existing = marcas.find((m) => m.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;
    setMarcas((prev) => [...prev, trimmed].sort((a, b) => a.localeCompare(b)));
    return trimmed;
  }

  function registrarCategoria(nombre: string): string {
    const trimmed = nombre.trim();
    if (!trimmed) return '';
    const existing = categorias.find((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;
    setCategorias((prev) => [...prev, trimmed].sort((a, b) => a.localeCompare(b)));
    return trimmed;
  }

  async function registrarVenta(
    idSucursal: number,
    vendedorNombre: string,
    items: VentaItemInput[],
    metodoPago: MetodoPago = 'EFECTIVO',
  ): Promise<VentaRegistrada> {
    if (!USE_MOCKS && token) {
      const nuevaVenta = await api.createVenta(token, items, metodoPago);
      setVentas((prev) => [nuevaVenta, ...prev]);
      await refreshSucursalData(token, idSucursal);
      return nuevaVenta;
    }

    // Fallback mock
    const nextStock = stock.map((s) => ({ ...s }));
    const nextLotes = lotes
      .map((l) => ({ ...l }))
      .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote);

    const detalles: VentaRegistrada['items'] = [];
    let totalVenta = 0;
    let costoFifoTotal = 0;

    for (const input of items) {
      const stockIdx = nextStock.findIndex(
        (s) => s.idSucursal === idSucursal && s.idProducto === input.idProducto,
      );
      if (stockIdx === -1) throw new Error('Producto no encontrado en sucursal.');
      const prod = nextStock[stockIdx];
      if (!prod.activo) throw new Error(`El producto ${prod.nombre} está inactivo.`);

      const kgSolicitados =
        input.formato === 'BOLSA' ? input.cantidad * prod.pesoBolsaKg : input.cantidad;
      if (kgSolicitados <= 0) throw new Error('La cantidad debe ser mayor a cero.');
      if (prod.cantidadDisponibleKg + 1e-6 < kgSolicitados) {
        throw new Error(`Stock insuficiente para ${prod.nombre}.`);
      }

      const precioBase =
        input.formato === 'BOLSA' ? prod.precioVentaBolsa : prod.precioVentaKg;
      if (precioBase == null) {
        throw new Error(`El producto ${prod.nombre} no tiene precio para ${input.formato}.`);
      }

      const promo = prod.promocionPorcentaje ?? 0;
      const precioEfectivo = Number((precioBase * (1 - promo / 100)).toFixed(2));
      const subtotalCalculado = Number((precioEfectivo * input.cantidad).toFixed(2));
      const subtotalFinal =
        input.subtotalManual && input.subtotalManual > 0
          ? Number(input.subtotalManual.toFixed(2))
          : subtotalCalculado;
      const descuentoPromocion = Number(
        ((precioBase - precioEfectivo) * input.cantidad).toFixed(2),
      );

      let porConsumir = kgSolicitados;
      let costoItem = 0;
      for (const lote of nextLotes) {
        if (lote.idSucursal !== idSucursal || lote.idProducto !== input.idProducto) continue;
        if (lote.cantidadRestanteKg <= 0) continue;
        if (porConsumir <= 0) break;
        const toma = Math.min(lote.cantidadRestanteKg, porConsumir);
        lote.cantidadRestanteKg = Number((lote.cantidadRestanteKg - toma).toFixed(3));
        porConsumir = Number((porConsumir - toma).toFixed(3));
        costoItem += toma * lote.precioCompraKg;
      }

      prod.cantidadDisponibleKg = Number((prod.cantidadDisponibleKg - kgSolicitados).toFixed(3));
      prod.bolsasEquivalentes = Number((prod.cantidadDisponibleKg / prod.pesoBolsaKg).toFixed(2));
      prod.estadoStock = computeEstado(prod);

      totalVenta += subtotalFinal;
      costoFifoTotal += costoItem;

      detalles.push({
        idProducto: prod.idProducto,
        productoNombre: `${prod.nombre} (${prod.pesoBolsaKg} kg)`,
        formato: input.formato,
        cantidad: input.cantidad,
        kgDescontados: kgSolicitados,
        precioAplicado: precioEfectivo,
        descuentoPromocion,
        subtotal: subtotalFinal,
      });
    }

    const nuevaVenta: VentaRegistrada = {
      idVenta: Math.max(0, ...ventas.map((v) => v.idVenta)) + 1,
      idSucursal,
      fechaHora: new Date().toISOString(),
      vendedorNombre,
      total: Number(totalVenta.toFixed(2)),
      metodoPago,
      anulada: false,
      costoFifoTotal: Number(costoFifoTotal.toFixed(2)),
      items: detalles,
    };

    setStock(nextStock);
    setLotes(nextLotes);
    setVentas((prev) => [nuevaVenta, ...prev]);
    return nuevaVenta;
  }

  async function obtenerRemanenteBolsa(idSucursal: number, idProducto: number) {
    if (!USE_MOCKS && token) {
      try {
        const res = await api.getRemanenteBolsa(token, idSucursal, idProducto);
        return { idLote: res.idLote, cantidadSugeridaKg: res.cantidadSugeridaKg };
      } catch {
        return null;
      }
    }

    const prod = stock.find((s) => s.idSucursal === idSucursal && s.idProducto === idProducto);
    if (!prod) return null;
    const candidatos = lotes
      .filter(
        (l) =>
          l.idSucursal === idSucursal &&
          l.idProducto === idProducto &&
          l.cantidadRestanteKg > 0,
      )
      .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote);
    if (candidatos.length === 0) return null;
    const lote = candidatos[0];
    const mod = Number((lote.cantidadRestanteKg % prod.pesoBolsaKg).toFixed(3));
    const cantidadSugeridaKg =
      mod > 0 ? mod : Math.min(lote.cantidadRestanteKg, prod.pesoBolsaKg);
    return { idLote: lote.idLote, cantidadSugeridaKg };
  }

  async function terminarBolsa(
    idSucursal: number,
    idProducto: number,
    cantidadKg: number,
    motivo: string,
  ): Promise<AjusteStock> {
    if (!USE_MOCKS && token) {
      const ajuste = await api.createAjuste(token, idSucursal, {
        idProducto,
        tipo: 'MERMA_CIERRE_BOLSA',
        cantidadKg,
        motivo: motivo.trim(),
      });
      await refreshSucursalData(token, idSucursal);
      return ajuste;
    }

    const prod = stock.find((s) => s.idSucursal === idSucursal && s.idProducto === idProducto);
    if (!prod) throw new Error('Producto no encontrado.');
    const candidatos = lotes
      .filter(
        (l) =>
          l.idSucursal === idSucursal &&
          l.idProducto === idProducto &&
          l.cantidadRestanteKg > 0,
      )
      .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote);
    if (candidatos.length === 0) throw new Error('No hay lotes activos para ajustar.');

    const targetLote = candidatos[0];
    if (cantidadKg > targetLote.cantidadRestanteKg + 1e-6) {
      throw new Error('La cantidad supera el saldo restante del lote más antiguo.');
    }

    const costoMerma = Number((cantidadKg * targetLote.precioCompraKg).toFixed(2));
    setLotes((prev) =>
      prev.map((l) =>
        l.idLote === targetLote.idLote
          ? {
              ...l,
              cantidadRestanteKg: Number(
                Math.max(0, l.cantidadRestanteKg - cantidadKg).toFixed(3),
              ),
            }
          : l,
      ),
    );
    setStock((prev) =>
      prev.map((s) => {
        if (s.idSucursal !== idSucursal || s.idProducto !== idProducto) return s;
        const disp = Number(Math.max(0, s.cantidadDisponibleKg - cantidadKg).toFixed(3));
        const updated = {
          ...s,
          cantidadDisponibleKg: disp,
          bolsasEquivalentes: Number((disp / s.pesoBolsaKg).toFixed(2)),
        };
        return { ...updated, estadoStock: computeEstado(updated) };
      }),
    );

    const ajuste: AjusteStock = {
      idAjuste: Math.max(0, ...ajustes.map((a) => a.idAjuste)) + 1,
      idSucursal,
      idProducto,
      productoNombre: prod.nombre,
      idLote: targetLote.idLote,
      usuarioNombre: usuario?.nombre ?? 'Encargado',
      tipo: 'MERMA_CIERRE_BOLSA',
      cantidadKg,
      stockVirtualKg: prod.cantidadDisponibleKg,
      stockFisicoKg: Number(Math.max(0, prod.cantidadDisponibleKg - cantidadKg).toFixed(3)),
      diferenciaKg: -cantidadKg,
      costoMerma,
      impactoCosto: -costoMerma,
      motivo: motivo.trim(),
      fechaHora: new Date().toISOString(),
    };
    setAjustes((prev) => [ajuste, ...prev]);
    return ajuste;
  }

  async function registrarAuditoriaStock(params: {
    idSucursal: number;
    idProducto: number;
    stockFisicoKg: number;
    motivo: string;
    idLote?: number;
  }): Promise<AjusteStock> {
    if (!USE_MOCKS && token) {
      const ajuste = await api.createAjuste(token, params.idSucursal, {
        idProducto: params.idProducto,
        tipo: 'AUDITORIA_INVENTARIO',
        stockFisicoKg: params.stockFisicoKg,
        motivo: params.motivo.trim(),
        ...(params.idLote ? { idLote: params.idLote } : {}),
      });
      await refreshSucursalData(token, params.idSucursal);
      return ajuste;
    }

    const prod = stock.find(
      (s) => s.idSucursal === params.idSucursal && s.idProducto === params.idProducto,
    );
    if (!prod) throw new Error('Producto no encontrado.');
    const diff = Number((params.stockFisicoKg - prod.cantidadDisponibleKg).toFixed(3));
    if (Math.abs(diff) < 1e-6) {
      throw new Error('El stock físico coincide con el stock virtual; no hay diferencia.');
    }

    const prodLotes = lotes
      .filter((l) => l.idSucursal === params.idSucursal && l.idProducto === params.idProducto)
      .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote);
    const targetLote =
      (params.idLote ? prodLotes.find((l) => l.idLote === params.idLote) : null) ??
      (diff < 0 ? prodLotes.find((l) => l.cantidadRestanteKg > 0) : prodLotes[prodLotes.length - 1]);
    if (!targetLote) throw new Error('No hay lotes registrados para este producto.');

    const absKg = Math.abs(diff);
    const valor = Number((absKg * targetLote.precioCompraKg).toFixed(2));

    setLotes((prev) =>
      prev.map((l) =>
        l.idLote === targetLote.idLote
          ? { ...l, cantidadRestanteKg: Number(Math.max(0, l.cantidadRestanteKg + diff).toFixed(3)) }
          : l,
      ),
    );
    setStock((prev) =>
      prev.map((s) => {
        if (s.idSucursal !== params.idSucursal || s.idProducto !== params.idProducto) return s;
        const updated = {
          ...s,
          cantidadDisponibleKg: params.stockFisicoKg,
          bolsasEquivalentes: Number((params.stockFisicoKg / s.pesoBolsaKg).toFixed(2)),
        };
        return { ...updated, estadoStock: computeEstado(updated) };
      }),
    );

    const ajuste: AjusteStock = {
      idAjuste: Math.max(0, ...ajustes.map((a) => a.idAjuste)) + 1,
      idSucursal: params.idSucursal,
      idProducto: params.idProducto,
      productoNombre: prod.nombre,
      idLote: targetLote.idLote,
      usuarioNombre: usuario?.nombre ?? 'Usuario',
      tipo: 'AUDITORIA_INVENTARIO',
      cantidadKg: absKg,
      stockVirtualKg: prod.cantidadDisponibleKg,
      stockFisicoKg: params.stockFisicoKg,
      diferenciaKg: diff,
      costoMerma: diff < 0 ? valor : 0,
      impactoCosto: diff < 0 ? -valor : valor,
      motivo: params.motivo.trim(),
      fechaHora: new Date().toISOString(),
    };
    setAjustes((prev) => [ajuste, ...prev]);
    return ajuste;
  }

  async function ingresarLote(params: {
    idSucursal: number;
    idProducto: number;
    unidadIngreso: 'BOLSA' | 'KG';
    cantidad: number;
    precioCompraUnitario: number;
    esStockInicial: boolean;
    fechaVencimiento?: string | null;
  }) {
    if (!USE_MOCKS && token) {
      await api.createLote(token, params.idSucursal, {
        idProducto: params.idProducto,
        unidadIngreso: params.unidadIngreso,
        cantidad: params.cantidad,
        precioCompraUnitario: params.precioCompraUnitario,
        esStockInicial: params.esStockInicial,
        ...(params.fechaVencimiento ? { fechaVencimiento: params.fechaVencimiento } : {}),
      });
      await refreshSucursalData(token, params.idSucursal);
      return;
    }

    const prod = stock.find(
      (s) => s.idSucursal === params.idSucursal && s.idProducto === params.idProducto,
    );
    if (!prod) throw new Error('Producto no encontrado en sucursal.');

    const kgIngresados =
      params.unidadIngreso === 'BOLSA'
        ? params.cantidad * prod.pesoBolsaKg
        : params.cantidad;
    const precioCompraKg =
      params.unidadIngreso === 'BOLSA'
        ? Number((params.precioCompraUnitario / prod.pesoBolsaKg).toFixed(2))
        : Number(params.precioCompraUnitario.toFixed(2));

    const nuevoLote: LoteItem = {
      idLote: Math.max(0, ...lotes.map((l) => l.idLote)) + 1,
      idSucursal: params.idSucursal,
      idProducto: params.idProducto,
      cantidadIngresadaKg: kgIngresados,
      cantidadRestanteKg: kgIngresados,
      precioCompraKg,
      esStockInicial: params.esStockInicial,
      fechaIngreso: new Date().toISOString().slice(0, 10),
    };

    setLotes((prev) => [...prev, nuevoLote]);
    setStock((prev) =>
      prev.map((s) => {
        if (s.idSucursal !== params.idSucursal || s.idProducto !== params.idProducto) return s;
        const disp = Number((s.cantidadDisponibleKg + kgIngresados).toFixed(3));
        const updated = {
          ...s,
          cantidadDisponibleKg: disp,
          bolsasEquivalentes: Number((disp / s.pesoBolsaKg).toFixed(2)),
        };
        return { ...updated, estadoStock: computeEstado(updated) };
      }),
    );
  }

  async function crearProductoEnSucursal(params: {
    idSucursal: number;
    nombre: string;
    marca: string;
    categoria: string;
    pesoBolsaKg: number;
    precioVentaBolsa: number | null;
    precioVentaKg: number | null;
    stockMinimoKg: number;
    costoBolsaCompra?: number | null;
    cantidadInicialBolsas?: number | null;
    esStockInicial?: boolean;
  }): Promise<StockSucursalItem> {
    if (!USE_MOCKS && token) {
      const producto = await api.createProducto(token, {
        nombre: params.nombre.trim(),
        marca: params.marca.trim(),
        categoria: params.categoria.trim(),
        pesoBolsaKg: params.pesoBolsaKg,
      });

      const tieneLoteInicial =
        params.costoBolsaCompra != null &&
        params.costoBolsaCompra > 0 &&
        params.cantidadInicialBolsas != null &&
        params.cantidadInicialBolsas > 0;

      if (tieneLoteInicial) {
        await api.createLote(token, params.idSucursal, {
          idProducto: producto.idProducto,
          unidadIngreso: 'BOLSA',
          cantidad: params.cantidadInicialBolsas!,
          precioCompraUnitario: params.costoBolsaCompra!,
          esStockInicial: params.esStockInicial ?? true,
        });
      }

      const stockItem = await api.updatePrecios(token, params.idSucursal, producto.idProducto, {
        precioVentaBolsa: params.precioVentaBolsa,
        precioVentaKg: params.precioVentaKg,
        stockMinimoKg: params.stockMinimoKg,
      });
      await refreshSucursalData(token, params.idSucursal);
      syncCatalogMetadata([stockItem]);
      return stockItem;
    }

    const marcaNorm = registrarMarca(params.marca);
    const catNorm = registrarCategoria(params.categoria);
    const nextId = Math.max(100, ...stock.map((s) => s.idProducto)) + 1;

    const nuevo: StockSucursalItem = {
      idSucursal: params.idSucursal,
      idProducto: nextId,
      nombre: params.nombre.trim(),
      marca: marcaNorm || params.marca.trim(),
      categoria: catNorm || params.categoria.trim(),
      pesoBolsaKg: params.pesoBolsaKg,
      cantidadDisponibleKg: 0,
      bolsasEquivalentes: 0,
      precioVentaBolsa: params.precioVentaBolsa,
      precioVentaKg: params.precioVentaKg,
      promocionPorcentaje: null,
      stockMinimoKg: params.stockMinimoKg,
      activo: true,
      estadoStock: 'AGOTADO',
    };
    setStock((prev) => [...prev, nuevo]);
    return nuevo;
  }

  async function editarProducto(params: {
    idProducto: number;
    nombre: string;
    marca: string;
    categoria: string;
    pesoBolsaKg: number;
  }) {
    if (!USE_MOCKS && token) {
      const updated = await api.updateProducto(token, params.idProducto, {
        nombre: params.nombre.trim(),
        marca: params.marca.trim(),
        categoria: params.categoria.trim(),
        pesoBolsaKg: params.pesoBolsaKg,
      });
      setStock((prev) =>
        prev.map((s) =>
          s.idProducto === params.idProducto
            ? {
                ...s,
                nombre: updated.nombre,
                marca: updated.marca,
                categoria: updated.categoria,
                pesoBolsaKg: updated.pesoBolsaKg,
                bolsasEquivalentes: Number(
                  (s.cantidadDisponibleKg / updated.pesoBolsaKg).toFixed(2),
                ),
              }
            : s,
        ),
      );
      syncCatalogMetadata([updated]);
      return;
    }

    const marcaNorm = registrarMarca(params.marca);
    const catNorm = registrarCategoria(params.categoria);
    setStock((prev) =>
      prev.map((s) =>
        s.idProducto === params.idProducto
          ? {
              ...s,
              nombre: params.nombre.trim(),
              marca: marcaNorm || params.marca.trim(),
              categoria: catNorm || params.categoria.trim(),
              pesoBolsaKg: params.pesoBolsaKg,
              bolsasEquivalentes: Number(
                (s.cantidadDisponibleKg / params.pesoBolsaKg).toFixed(2),
              ),
            }
          : s,
      ),
    );
  }

  async function actualizarPrecios(params: {
    idSucursal: number;
    idProducto: number;
    precioVentaBolsa: number | null;
    precioVentaKg: number | null;
    promocionPorcentaje?: number | null;
    stockMinimoKg: number;
  }) {
    if (!USE_MOCKS && token) {
      const updated = await api.updatePrecios(token, params.idSucursal, params.idProducto, {
        precioVentaBolsa: params.precioVentaBolsa,
        precioVentaKg: params.precioVentaKg,
        promocionPorcentaje: params.promocionPorcentaje ?? null,
        stockMinimoKg: params.stockMinimoKg,
      });
      setStock((prev) =>
        prev.map((s) =>
          s.idSucursal === params.idSucursal && s.idProducto === params.idProducto ? updated : s,
        ),
      );
      return;
    }

    const ultimoCosto = obtenerUltimoPrecioCompraKg(params.idSucursal, params.idProducto);
    if (ultimoCosto !== null) {
      const promo = params.promocionPorcentaje ?? 0;
      const factor = 1 - promo / 100;
      const prod = stock.find(
        (s) => s.idSucursal === params.idSucursal && s.idProducto === params.idProducto,
      );
      if (params.precioVentaKg != null && params.precioVentaKg * factor < ultimoCosto) {
        throw new Error(
          `El precio efectivo por kg ($${Math.round(params.precioVentaKg * factor)}) no puede ser menor al último costo de compra ($${ultimoCosto}/kg).`,
        );
      }
      if (
        params.precioVentaBolsa != null &&
        prod &&
        (params.precioVentaBolsa * factor) / prod.pesoBolsaKg < ultimoCosto
      ) {
        throw new Error(
          `El precio efectivo por bolsa equivale a menos que el último costo de compra ($${ultimoCosto}/kg).`,
        );
      }
    }

    setStock((prev) =>
      prev.map((s) => {
        if (s.idSucursal !== params.idSucursal || s.idProducto !== params.idProducto) return s;
        const updated: StockSucursalItem = {
          ...s,
          precioVentaBolsa: params.precioVentaBolsa,
          precioVentaKg: params.precioVentaKg,
          promocionPorcentaje: params.promocionPorcentaje ?? null,
          stockMinimoKg: params.stockMinimoKg,
        };
        return { ...updated, estadoStock: computeEstado(updated) };
      }),
    );
  }

  async function toggleActivoProducto(idSucursal: number, idProducto: number, activo: boolean) {
    if (!USE_MOCKS && token) {
      const updated = activo
        ? await api.reactivarProductoSucursal(token, idSucursal, idProducto)
        : await api.bajaProductoSucursal(token, idSucursal, idProducto, true);
      setStock((prev) =>
        prev.map((s) =>
          s.idSucursal === idSucursal && s.idProducto === idProducto ? updated : s,
        ),
      );
      return;
    }

    setStock((prev) =>
      prev.map((s) => {
        if (s.idSucursal !== idSucursal || s.idProducto !== idProducto) return s;
        const updated = { ...s, activo };
        return { ...updated, estadoStock: computeEstado(updated) };
      }),
    );
  }

  function obtenerUltimoPrecioCompraKg(idSucursal: number, idProducto: number): number | null {
    const prodLotes = lotes
      .filter((l) => l.idSucursal === idSucursal && l.idProducto === idProducto)
      .sort((a, b) => b.idLote - a.idLote);
    return prodLotes.length > 0 ? prodLotes[0].precioCompraKg : null;
  }

  async function crearConceptoGasto(nombre: string): Promise<ConceptoGasto> {
    const trimmed = nombre.trim();
    if (!USE_MOCKS && token) {
      const creado = await api.createConceptoGasto(token, trimmed);
      setConceptosGasto((prev) =>
        [...prev.filter((c) => c.idConcepto !== creado.idConcepto), creado].sort((a, b) =>
          a.nombre.localeCompare(b.nombre),
        ),
      );
      return creado;
    }

    const existing = conceptosGasto.find((c) => c.nombre.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;
    const nuevo: ConceptoGasto = {
      idConcepto: Math.max(0, ...conceptosGasto.map((c) => c.idConcepto)) + 1,
      nombre: trimmed,
    };
    setConceptosGasto((prev) => [...prev, nuevo].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    return nuevo;
  }

  async function registrarGasto(
    idSucursal: number,
    descripcion: string,
    monto: number,
    periodo: string,
    idConcepto?: number,
  ) {
    if (!USE_MOCKS && token) {
      const creado = await api.createGasto(token, idSucursal, {
        ...(idConcepto !== undefined ? { idConcepto } : {}),
        ...(descripcion.trim() ? { descripcion: descripcion.trim() } : {}),
        monto,
        periodo,
      });
      setGastos((prev) => [creado, ...prev]);
      return;
    }

    const conc = conceptosGasto.find((c) => c.idConcepto === idConcepto);
    const descFinal = descripcion.trim() || conc?.nombre || 'Gasto fijo';
    const nuevo: GastoFijo = {
      idGasto: Math.max(0, ...gastos.map((g) => g.idGasto)) + 1,
      idSucursal,
      idConcepto: idConcepto ?? null,
      conceptoNombre: conc?.nombre ?? descFinal,
      descripcion: descFinal,
      monto,
      periodo,
    };
    setGastos((prev) => [nuevo, ...prev]);
  }

  async function editarGasto(
    idGasto: number,
    descripcion: string,
    monto: number,
    periodo: string,
    idConcepto?: number | null,
  ) {
    if (!USE_MOCKS && token) {
      const target = gastos.find((g) => g.idGasto === idGasto);
      const idSuc = target?.idSucursal ?? usuario?.idSucursal;
      if (!idSuc) throw new Error('Sucursal no identificada para editar el gasto.');
      const actualizado = await api.updateGasto(token, idSuc, idGasto, {
        ...(idConcepto !== undefined ? { idConcepto } : {}),
        ...(descripcion.trim() ? { descripcion: descripcion.trim() } : {}),
        monto,
        periodo,
      });
      setGastos((prev) => prev.map((g) => (g.idGasto === idGasto ? actualizado : g)));
      return;
    }

    const conc = conceptosGasto.find((c) => c.idConcepto === idConcepto);
    const descFinal = descripcion.trim() || conc?.nombre || 'Gasto fijo';
    setGastos((prev) =>
      prev.map((g) =>
        g.idGasto === idGasto
          ? {
              ...g,
              idConcepto: idConcepto ?? g.idConcepto ?? null,
              conceptoNombre: conc?.nombre ?? g.conceptoNombre ?? descFinal,
              descripcion: descFinal,
              monto,
              periodo,
            }
          : g,
      ),
    );
  }

  async function eliminarGasto(idGasto: number) {
    if (!USE_MOCKS && token) {
      const target = gastos.find((g) => g.idGasto === idGasto);
      const idSuc = target?.idSucursal ?? usuario?.idSucursal;
      if (!idSuc) throw new Error('Sucursal no identificada para eliminar el gasto.');
      await api.deleteGasto(token, idSuc, idGasto);
      setGastos((prev) => prev.filter((g) => g.idGasto !== idGasto));
      return;
    }

    setGastos((prev) => prev.filter((g) => g.idGasto !== idGasto));
  }

  async function crearAnotacion(idSucursal: number, autorNombre: string, contenido: string) {
    if (!USE_MOCKS && token) {
      const creada = await api.createAnotacion(token, idSucursal, contenido);
      setAnotaciones((prev) => [creada, ...prev]);
      return;
    }

    const nueva: Anotacion = {
      idAnotacion: Math.max(0, ...anotaciones.map((a) => a.idAnotacion)) + 1,
      idSucursal,
      autorNombre,
      contenido,
      fechaCreacion: new Date().toISOString(),
    };
    setAnotaciones((prev) => [nueva, ...prev]);
  }

  async function editarAnotacion(idAnotacion: number, contenido: string) {
    if (!USE_MOCKS && token) {
      const target = anotaciones.find((a) => a.idAnotacion === idAnotacion);
      const idSuc = target?.idSucursal ?? usuario?.idSucursal;
      if (!idSuc) throw new Error('Sucursal no identificada para editar la anotación.');
      const actualizada = await api.updateAnotacion(token, idSuc, idAnotacion, contenido);
      setAnotaciones((prev) =>
        prev.map((a) => (a.idAnotacion === idAnotacion ? actualizada : a)),
      );
      return;
    }

    setAnotaciones((prev) =>
      prev.map((a) => (a.idAnotacion === idAnotacion ? { ...a, contenido } : a)),
    );
  }

  async function eliminarAnotacion(idAnotacion: number) {
    if (!USE_MOCKS && token) {
      const target = anotaciones.find((a) => a.idAnotacion === idAnotacion);
      const idSuc = target?.idSucursal ?? usuario?.idSucursal;
      if (!idSuc) throw new Error('Sucursal no identificada para eliminar la anotación.');
      await api.deleteAnotacion(token, idSuc, idAnotacion);
      setAnotaciones((prev) => prev.filter((a) => a.idAnotacion !== idAnotacion));
      return;
    }

    setAnotaciones((prev) => prev.filter((a) => a.idAnotacion !== idAnotacion));
  }

  async function crearContacto(
    idSucursal: number,
    nombre: string,
    telefono: string,
    detalle?: string,
  ) {
    if (!USE_MOCKS && token) {
      const creado = await api.createContacto(token, idSucursal, { nombre, telefono, detalle });
      setContactos((prev) => [...prev, creado]);
      return;
    }

    const nuevo: ContactoSucursal = {
      idContacto: Math.max(0, ...contactos.map((c) => c.idContacto)) + 1,
      idSucursal,
      nombre: nombre.trim(),
      telefono: telefono.trim(),
      detalle: detalle?.trim() || undefined,
    };
    setContactos((prev) => [...prev, nuevo]);
  }

  async function eliminarContacto(idContacto: number) {
    if (!USE_MOCKS && token) {
      const target = contactos.find((c) => c.idContacto === idContacto);
      const idSuc = target?.idSucursal ?? usuario?.idSucursal;
      if (!idSuc) throw new Error('Sucursal no identificada para eliminar el contacto.');
      await api.deleteContacto(token, idSuc, idContacto);
      setContactos((prev) => prev.filter((c) => c.idContacto !== idContacto));
      return;
    }

    setContactos((prev) => prev.filter((c) => c.idContacto !== idContacto));
  }

  const obtenerReporteMensual = useCallback(
    async (
      idSucursal: number,
      params: string | { periodo?: string; desde?: string; hasta?: string },
    ): Promise<ReporteMensual | null> => {
      if (!USE_MOCKS && token) {
        return api.getReporteMensual(token, idSucursal, params);
      }
      return null;
    },
    [token],
  );

  const obtenerReporteConsolidado = useCallback(
    async (
      params: string | { periodo?: string; desde?: string; hasta?: string; idSucursal?: number },
    ): Promise<ReporteConsolidado | null> => {
      if (!USE_MOCKS && token) {
        return api.getReporteConsolidado(token, params);
      }
      return null;
    },
    [token],
  );

  async function crearSucursal(nombre: string, direccion: string) {
    if (!USE_MOCKS && token) {
      const creada = await api.createSucursal(token, { nombre, direccion });
      setSucursales((prev) => [...prev, creada]);
      return;
    }

    const nueva: SucursalResumen = {
      idSucursal: Math.max(0, ...sucursales.map((s) => s.idSucursal)) + 1,
      nombre,
      direccion,
      activa: true,
    };
    setSucursales((prev) => [...prev, nueva]);
  }

  async function editarSucursal(idSucursal: number, nombre: string, direccion: string) {
    if (!USE_MOCKS && token) {
      const actualizada = await api.updateSucursal(token, idSucursal, { nombre, direccion });
      setSucursales((prev) =>
        prev.map((s) => (s.idSucursal === idSucursal ? actualizada : s)),
      );
      return;
    }

    setSucursales((prev) =>
      prev.map((s) => (s.idSucursal === idSucursal ? { ...s, nombre, direccion } : s)),
    );
  }

  async function bajaSucursal(idSucursal: number) {
    if (!USE_MOCKS && token) {
      const actualizada = await api.bajaSucursal(token, idSucursal, true);
      setSucursales((prev) =>
        prev.map((s) => (s.idSucursal === idSucursal ? actualizada : s)),
      );
      return;
    }

    setSucursales((prev) =>
      prev.map((s) => (s.idSucursal === idSucursal ? { ...s, activa: false } : s)),
    );
  }

  async function crearEncargado(
    nombre: string,
    email: string,
    password: string,
    idSucursal: number,
  ) {
    if (!USE_MOCKS && token) {
      const creado = await api.createEncargado(token, { nombre, email, password, idSucursal });
      setEncargados((prev) => [...prev, creado]);
      return;
    }

    const suc = sucursales.find((s) => s.idSucursal === idSucursal);
    const nuevo: Usuario = {
      idUsuario: Math.max(10, ...encargados.map((e) => e.idUsuario)) + 1,
      idOrganizacion: 1,
      idSucursal,
      sucursalNombre: suc?.nombre,
      nombre,
      email: email.trim().toLowerCase(),
      rol: 'ENCARGADO',
      activo: true,
    };
    setEncargados((prev) => [...prev, nuevo]);
  }

  async function editarEncargado(
    idUsuario: number,
    nombre: string,
    email: string,
    idSucursal: number,
    password?: string,
  ) {
    if (!USE_MOCKS && token) {
      const actualizado = await api.updateEncargado(token, idUsuario, {
        nombre,
        email,
        idSucursal,
        ...(password ? { password } : {}),
      });
      setEncargados((prev) =>
        prev.map((e) => (e.idUsuario === idUsuario ? actualizado : e)),
      );
      return;
    }

    const suc = sucursales.find((s) => s.idSucursal === idSucursal);
    setEncargados((prev) =>
      prev.map((e) =>
        e.idUsuario === idUsuario
          ? {
              ...e,
              nombre,
              email: email.trim().toLowerCase(),
              idSucursal,
              sucursalNombre: suc?.nombre,
            }
          : e,
      ),
    );
  }

  async function bajaEncargado(idUsuario: number) {
    if (!USE_MOCKS && token) {
      const actualizado = await api.bajaEncargado(token, idUsuario, true);
      setEncargados((prev) =>
        prev.map((e) => (e.idUsuario === idUsuario ? actualizado : e)),
      );
      return;
    }

    setEncargados((prev) =>
      prev.map((e) => (e.idUsuario === idUsuario ? { ...e, activo: false } : e)),
    );
  }

  const alertas = useMemo<AlertaActiva[]>(() => {
    if (!USE_MOCKS) {
      return alertasFromApi;
    }

    const list: AlertaActiva[] = [];
    for (const s of stock) {
      if (s.activo && (s.estadoStock === 'BAJO' || s.estadoStock === 'AGOTADO')) {
        const suc = sucursales.find((x) => x.idSucursal === s.idSucursal);
        list.push({
          id: `stock-${s.idSucursal}-${s.idProducto}`,
          idSucursal: s.idSucursal,
          sucursalNombre: suc?.nombre ?? `Sucursal ${s.idSucursal}`,
          tipo: 'STOCK_BAJO',
          mensaje: `${s.nombre} tiene ${s.cantidadDisponibleKg} kg disponibles (mínimo ${s.stockMinimoKg} kg).`,
        });
      }
    }
    return list;
  }, [alertasFromApi, stock, sucursales]);

  async function anularVenta(
    idSucursal: number,
    idVenta: number,
    motivo: string,
  ): Promise<VentaRegistrada> {
    if (!USE_MOCKS && token) {
      const anulada = await api.anularVenta(token, idSucursal, idVenta, motivo);
      setVentas((prev) => prev.map((v) => (v.idVenta === idVenta ? anulada : v)));
      await refreshSucursalData(token, idSucursal);
      return anulada;
    }
    throw new Error('Anulación disponible solo con servidor activo.');
  }

  async function editarVenta(
    idSucursal: number,
    idVenta: number,
    body: { metodoPago?: MetodoPago; totalManual?: number; motivo: string },
  ): Promise<VentaRegistrada> {
    if (!USE_MOCKS && token) {
      const editada = await api.editarVenta(token, idSucursal, idVenta, body);
      setVentas((prev) => prev.map((v) => (v.idVenta === idVenta ? editada : v)));
      await refreshSucursalData(token, idSucursal);
      return editada;
    }
    throw new Error('Edición disponible solo con servidor activo.');
  }

  async function transferirStock(params: {
    idSucursalOrigen: number;
    idSucursalDestino: number;
    idProducto: number;
    cantidadKg: number;
    motivo?: string;
  }): Promise<TransferenciaStockItem> {
    if (!USE_MOCKS && token) {
      const creada = await api.createTransferencia(token, params);
      setTransferencias((prev) => [creada, ...prev]);
      await refreshAll();
      return creada;
    }
    throw new Error('Transferencias disponibles solo con servidor activo.');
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
        conceptosGasto,
        anotaciones,
        contactos,
        alertas,
        historialPrecios,
        transferencias,
        auditoriaVentas,
        marcas,
        categorias,
        loading,
        error,
        refreshAll,
        registrarMarca,
        registrarCategoria,
        registrarVenta,
        anularVenta,
        editarVenta,
        transferirStock,
        terminarBolsa,
        registrarAuditoriaStock,
        obtenerRemanenteBolsa,
        ingresarLote,
        crearProductoEnSucursal,
        editarProducto,
        actualizarPrecios,
        crearContacto,
        eliminarContacto,
        toggleActivoProducto,
        obtenerUltimoPrecioCompraKg,
        crearConceptoGasto,
        registrarGasto,
        editarGasto,
        eliminarGasto,
        crearAnotacion,
        editarAnotacion,
        eliminarAnotacion,
        obtenerReporteMensual,
        obtenerReporteConsolidado,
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
  if (!ctx) throw new Error('useStore debe utilizarse dentro de StoreProvider');
  return ctx;
}
