import type {
  AjusteStock,
  AlertaActiva,
  Anotacion,
  AuditoriaVentaItem,
  ConceptoGasto,
  ContactoSucursal,
  GastoFijo,
  HistorialPrecioItem,
  LoginResponse,
  LoteItem,
  MetodoPago,
  ProductoCatalogo,
  RemanenteBolsaResponse,
  ReporteConsolidado,
  ReporteMensual,
  StockDetailItem,
  StockSucursalItem,
  SucursalResumen,
  TransferenciaStockItem,
  Usuario,
  ValorizacionProducto,
  VentaItemInput,
  VentaRegistrada,
} from '../types/api';
import { MOCK_USERS } from './mockData';

/** Configurar EXPO_PUBLIC_USE_MOCKS=true si se desea correr sin backend */
export const USE_MOCKS = process.env.EXPO_PUBLIC_USE_MOCKS === 'true';
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

async function apiFetch<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    token?: string | null;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(
      'NETWORK_ERROR',
      'No se pudo conectar con el servidor. Verificá que la API esté activa.',
      0,
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      data?.error?.code ?? 'ERROR_SERVIDOR',
      data?.error?.message ?? 'Ocurrió un error al comunicarse con el servidor.',
      res.status,
      data?.error?.details,
    );
  }

  return data as T;
}

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  const normalizedEmail = email.trim().toLowerCase();

  if (USE_MOCKS) {
    const entry = MOCK_USERS[normalizedEmail];
    if (!entry || entry.password !== password) {
      throw new ApiError('CREDENCIALES_INVALIDAS', 'Email o contraseña incorrectos.', 401);
    }
    return {
      token: `mock-jwt-${entry.usuario.rol.toLowerCase()}`,
      usuario: entry.usuario,
    };
  }

  return apiFetch<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { email: normalizedEmail, password },
  });
}

export const api = {
  // Auth
  me: (token: string) => apiFetch<Usuario>('/auth/me', { token }),

  // Productos (catálogo de organización)
  listProductos: (token: string) => apiFetch<ProductoCatalogo[]>('/productos', { token }),
  createProducto: (
    token: string,
    body: { nombre: string; marca: string; categoria: string; pesoBolsaKg: number },
  ) => apiFetch<ProductoCatalogo>('/productos', { method: 'POST', token, body }),
  updateProducto: (
    token: string,
    idProducto: number,
    body: { nombre?: string; marca?: string; categoria?: string; pesoBolsaKg?: number },
  ) => apiFetch<ProductoCatalogo>(`/productos/${idProducto}`, { method: 'PATCH', token, body }),

  // Sucursales (admin)
  listSucursales: (token: string) => apiFetch<SucursalResumen[]>('/sucursales', { token }),
  createSucursal: (token: string, body: { nombre: string; direccion: string }) =>
    apiFetch<SucursalResumen>('/sucursales', { method: 'POST', token, body }),
  updateSucursal: (
    token: string,
    idSucursal: number,
    body: { nombre?: string; direccion?: string },
  ) => apiFetch<SucursalResumen>(`/sucursales/${idSucursal}`, { method: 'PATCH', token, body }),
  bajaSucursal: (token: string, idSucursal: number, confirmado = true) =>
    apiFetch<SucursalResumen>(`/sucursales/${idSucursal}/baja`, {
      method: 'POST',
      token,
      body: { confirmado },
    }),

  // Encargados (admin)
  listEncargados: (token: string) => apiFetch<Usuario[]>('/encargados', { token }),
  createEncargado: (
    token: string,
    body: { nombre: string; email: string; password: string; idSucursal: number },
  ) => apiFetch<Usuario>('/encargados', { method: 'POST', token, body }),
  updateEncargado: (
    token: string,
    idUsuario: number,
    body: { nombre?: string; email?: string; idSucursal?: number; password?: string },
  ) => apiFetch<Usuario>(`/encargados/${idUsuario}`, { method: 'PATCH', token, body }),
  bajaEncargado: (token: string, idUsuario: number, confirmado = true) =>
    apiFetch<Usuario>(`/encargados/${idUsuario}/baja`, {
      method: 'POST',
      token,
      body: { confirmado },
    }),

  // Stock y Lotes por sucursal
  listStock: (token: string, idSucursal: number) =>
    apiFetch<StockSucursalItem[]>(`/sucursales/${idSucursal}/stock`, { token }),
  getStockDetail: (token: string, idSucursal: number, idProducto: number) =>
    apiFetch<StockDetailItem>(`/sucursales/${idSucursal}/stock/${idProducto}`, { token }),
  updatePrecios: (
    token: string,
    idSucursal: number,
    idProducto: number,
    body: {
      precioVentaBolsa?: number | null;
      precioVentaKg?: number | null;
      promocionPorcentaje?: number | null;
      stockMinimoKg?: number;
    },
  ) =>
    apiFetch<StockSucursalItem>(`/sucursales/${idSucursal}/stock/${idProducto}/precios`, {
      method: 'PATCH',
      token,
      body,
    }),
  bajaProductoSucursal: (token: string, idSucursal: number, idProducto: number, confirmado = true) =>
    apiFetch<StockSucursalItem>(`/sucursales/${idSucursal}/stock/${idProducto}/baja`, {
      method: 'POST',
      token,
      body: { confirmado },
    }),
  reactivarProductoSucursal: (token: string, idSucursal: number, idProducto: number) =>
    apiFetch<StockSucursalItem>(`/sucursales/${idSucursal}/stock/${idProducto}/reactivar`, {
      method: 'POST',
      token,
    }),
  createLote: (
    token: string,
    idSucursal: number,
    body: {
      idProducto: number;
      unidadIngreso: 'BOLSA' | 'KG';
      cantidad: number;
      precioCompraUnitario: number;
      esStockInicial: boolean;
      fechaIngreso?: string;
      fechaVencimiento?: string | null;
    },
  ) =>
    apiFetch<{ lote: LoteItem; stock: StockSucursalItem }>(`/sucursales/${idSucursal}/lotes`, {
      method: 'POST',
      token,
      body,
    }),
  getValorizacion: (token: string, idSucursal: number) =>
    apiFetch<ValorizacionProducto[]>(`/sucursales/${idSucursal}/valorizacion`, { token }),
  listHistorialPreciosSucursal: (token: string, idSucursal: number) =>
    apiFetch<HistorialPrecioItem[]>(`/sucursales/${idSucursal}/historial-precios`, { token }),

  // Ajustes / Remanente bolsa / Auditoría de stock
  getRemanenteBolsa: (token: string, idSucursal: number, idProducto: number) =>
    apiFetch<RemanenteBolsaResponse>(
      `/sucursales/${idSucursal}/stock/${idProducto}/remanente-bolsa`,
      { token },
    ),
  listAjustes: (
    token: string,
    idSucursal: number,
    params?: { tipo?: string; idProducto?: number; desde?: string; hasta?: string; limit?: number },
  ) => {
    const qs = new URLSearchParams();
    if (params?.tipo) qs.set('tipo', params.tipo);
    if (params?.idProducto) qs.set('idProducto', String(params.idProducto));
    if (params?.desde) qs.set('desde', params.desde);
    if (params?.hasta) qs.set('hasta', params.hasta);
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<AjusteStock[]>(`/sucursales/${idSucursal}/ajustes${suffix}`, { token });
  },
  createAjuste: (
    token: string,
    idSucursal: number,
    body:
      | {
          idProducto: number;
          tipo: 'MERMA_CIERRE_BOLSA' | 'AJUSTE_MANUAL';
          cantidadKg: number;
          motivo: string;
          idLote?: number;
        }
      | {
          idProducto: number;
          tipo: 'AUDITORIA_INVENTARIO';
          stockFisicoKg: number;
          motivo: string;
          idLote?: number;
        },
  ) => apiFetch<AjusteStock>(`/sucursales/${idSucursal}/ajustes`, { method: 'POST', token, body }),

  // Ventas
  createVenta: (token: string, items: VentaItemInput[], metodoPago: MetodoPago = 'EFECTIVO') =>
    apiFetch<VentaRegistrada>('/ventas', { method: 'POST', token, body: { metodoPago, items } }),
  anularVenta: (token: string, idSucursal: number, idVenta: number, motivo: string) =>
    apiFetch<VentaRegistrada>(`/sucursales/${idSucursal}/ventas/${idVenta}/anular`, {
      method: 'POST',
      token,
      body: { motivo },
    }),
  editarVenta: (
    token: string,
    idSucursal: number,
    idVenta: number,
    body: { metodoPago?: MetodoPago; totalManual?: number; motivo: string },
  ) =>
    apiFetch<VentaRegistrada>(`/sucursales/${idSucursal}/ventas/${idVenta}`, {
      method: 'PATCH',
      token,
      body,
    }),
  listAuditoriaVentas: (token: string, idSucursal: number) =>
    apiFetch<AuditoriaVentaItem[]>(`/sucursales/${idSucursal}/auditoria-ventas`, { token }),
  listVentas: async (token: string, idSucursal: number, limit = 100) => {
    const res = await apiFetch<{
      data: VentaRegistrada[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(`/sucursales/${idSucursal}/ventas?limit=${limit}`, { token });
    return res.data;
  },

  // Conceptos de gasto (nomenclador) y Gastos fijos
  listConceptosGasto: (token: string) =>
    apiFetch<ConceptoGasto[]>('/conceptos-gasto', { token }),
  createConceptoGasto: (token: string, nombre: string) =>
    apiFetch<ConceptoGasto>('/conceptos-gasto', {
      method: 'POST',
      token,
      body: { nombre },
    }),
  listGastos: (token: string, idSucursal: number, params?: { periodo?: string; anio?: string }) => {
    const qs = new URLSearchParams();
    if (params?.periodo) qs.set('periodo', params.periodo);
    if (params?.anio) qs.set('anio', params.anio);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<GastoFijo[]>(`/sucursales/${idSucursal}/gastos${suffix}`, { token });
  },
  createGasto: (
    token: string,
    idSucursal: number,
    body: { idConcepto?: number; descripcion?: string; monto: number; periodo: string },
  ) => apiFetch<GastoFijo>(`/sucursales/${idSucursal}/gastos`, { method: 'POST', token, body }),
  updateGasto: (
    token: string,
    idSucursal: number,
    idGasto: number,
    body: { idConcepto?: number | null; descripcion?: string; monto?: number; periodo?: string },
  ) =>
    apiFetch<GastoFijo>(`/sucursales/${idSucursal}/gastos/${idGasto}`, {
      method: 'PATCH',
      token,
      body,
    }),
  deleteGasto: (token: string, idSucursal: number, idGasto: number) =>
    apiFetch<void>(`/sucursales/${idSucursal}/gastos/${idGasto}`, {
      method: 'DELETE',
      token,
    }),

  // Anotaciones
  listAnotaciones: (token: string, idSucursal: number) =>
    apiFetch<Anotacion[]>(`/sucursales/${idSucursal}/anotaciones`, { token }),
  createAnotacion: (token: string, idSucursal: number, contenido: string) =>
    apiFetch<Anotacion>(`/sucursales/${idSucursal}/anotaciones`, {
      method: 'POST',
      token,
      body: { contenido },
    }),
  updateAnotacion: (token: string, idSucursal: number, idAnotacion: number, contenido: string) =>
    apiFetch<Anotacion>(`/sucursales/${idSucursal}/anotaciones/${idAnotacion}`, {
      method: 'PATCH',
      token,
      body: { contenido },
    }),
  deleteAnotacion: (token: string, idSucursal: number, idAnotacion: number) =>
    apiFetch<void>(`/sucursales/${idSucursal}/anotaciones/${idAnotacion}`, {
      method: 'DELETE',
      token,
    }),

  // Contactos
  listContactos: (token: string, idSucursal: number) =>
    apiFetch<ContactoSucursal[]>(`/sucursales/${idSucursal}/contactos`, { token }),
  createContacto: (
    token: string,
    idSucursal: number,
    body: { nombre: string; telefono: string; detalle?: string },
  ) =>
    apiFetch<ContactoSucursal>(`/sucursales/${idSucursal}/contactos`, {
      method: 'POST',
      token,
      body,
    }),
  deleteContacto: (token: string, idSucursal: number, idContacto: number) =>
    apiFetch<void>(`/sucursales/${idSucursal}/contactos/${idContacto}`, {
      method: 'DELETE',
      token,
    }),

  // Reportes y Alertas
  getReporteMensual: (
    token: string,
    idSucursal: number,
    params: string | { periodo?: string; desde?: string; hasta?: string },
  ) => {
    const qs = new URLSearchParams();
    if (typeof params === 'string') {
      qs.set('periodo', params);
    } else {
      if (params.periodo) qs.set('periodo', params.periodo);
      if (params.desde) qs.set('desde', params.desde);
      if (params.hasta) qs.set('hasta', params.hasta);
    }
    return apiFetch<ReporteMensual>(
      `/sucursales/${idSucursal}/reportes/mensual?${qs.toString()}`,
      { token },
    );
  },
  getReporteConsolidado: (
    token: string,
    params: string | { periodo?: string; desde?: string; hasta?: string; idSucursal?: number },
  ) => {
    const qs = new URLSearchParams();
    if (typeof params === 'string') {
      qs.set('periodo', params);
    } else {
      if (params.periodo) qs.set('periodo', params.periodo);
      if (params.desde) qs.set('desde', params.desde);
      if (params.hasta) qs.set('hasta', params.hasta);
      if (params.idSucursal) qs.set('idSucursal', String(params.idSucursal));
    }
    return apiFetch<ReporteConsolidado>(`/admin/reportes/consolidado?${qs.toString()}`, {
      token,
    });
  },
  listAlertas: (token: string) =>
    apiFetch<AlertaActiva[]>('/admin/alertas?resuelta=false', { token }),
  listAlertasSucursal: (token: string, idSucursal: number) =>
    apiFetch<AlertaActiva[]>(`/sucursales/${idSucursal}/alertas?resuelta=false`, { token }),
  listAdminHistorialPrecios: (token: string, idSucursal?: number) => {
    const qs = idSucursal ? `?idSucursal=${idSucursal}` : '';
    return apiFetch<HistorialPrecioItem[]>(`/admin/historial-precios${qs}`, { token });
  },
  listTransferencias: (token: string) =>
    apiFetch<TransferenciaStockItem[]>('/admin/transferencias', { token }),
  createTransferencia: (
    token: string,
    body: {
      idSucursalOrigen: number;
      idSucursalDestino: number;
      idProducto: number;
      cantidadKg: number;
      motivo?: string;
    },
  ) => apiFetch<TransferenciaStockItem>('/admin/transferencias', { method: 'POST', token, body }),
};
