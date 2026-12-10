export type Rol = 'ENCARGADO' | 'ADMINISTRADOR';
export type FormatoVenta = 'BOLSA' | 'KG';
export type EstadoStock = 'NORMAL' | 'BAJO' | 'AGOTADO' | 'INACTIVO';
export type MetodoPago = 'EFECTIVO' | 'TRANSFERENCIA' | 'DEBITO' | 'CREDITO';

export interface Usuario {
  idUsuario: number;
  idOrganizacion: number;
  idSucursal: number | null;
  sucursalNombre?: string;
  nombre: string;
  email: string;
  rol: Rol;
  activo?: boolean;
}

export interface LoginResponse {
  token: string;
  usuario: Usuario;
}

export interface LoteItem {
  idLote: number;
  idSucursal: number;
  idProducto: number;
  cantidadIngresadaKg: number;
  cantidadRestanteKg: number;
  precioCompraKg: number;
  esStockInicial: boolean;
  fechaIngreso: string;
  fechaVencimiento?: string | null;
}

export interface StockSucursalItem {
  idSucursal: number;
  idProducto: number;
  nombre: string;
  marca: string;
  categoria: string;
  pesoBolsaKg: number;
  cantidadDisponibleKg: number;
  bolsasEquivalentes: number;
  precioVentaBolsa: number | null;
  precioVentaKg: number | null;
  promocionPorcentaje?: number | null;
  stockMinimoKg: number;
  activo: boolean;
  estadoStock: EstadoStock;
}

export interface VentaItemInput {
  idProducto: number;
  formato: FormatoVenta;
  cantidad: number;
  subtotalManual?: number;
  terminarBolsa?: boolean;
  motivoCierreBolsa?: string;
}

export interface VentaRegistrada {
  idVenta: number;
  idSucursal: number;
  fechaHora: string;
  vendedorNombre: string;
  total: number;
  metodoPago: MetodoPago;
  anulada: boolean;
  fechaAnulacion?: string | null;
  motivoAnulacion?: string | null;
  usuarioAnulacionNombre?: string | null;
  costoFifoTotal: number;
  items: {
    idProducto: number;
    productoNombre: string;
    formato: FormatoVenta;
    cantidad: number;
    kgDescontados: number;
    precioAplicado: number;
    descuentoPromocion?: number;
    subtotal: number;
  }[];
}

export interface HistorialPrecioItem {
  idHistorial: number;
  idSucursal: number;
  sucursalNombre: string;
  idProducto: number;
  productoNombre: string;
  pesoBolsaKg: number;
  usuarioNombre: string;
  precioBolsaAnterior: number | null;
  precioBolsaNuevo: number | null;
  precioKgAnterior: number | null;
  precioKgNuevo: number | null;
  variacionBolsaPct: number | null;
  variacionKgPct: number | null;
  fechaHora: string;
}

export interface TransferenciaStockItem {
  idTransferencia: number;
  idSucursalOrigen: number;
  sucursalOrigenNombre: string;
  idSucursalDestino: number;
  sucursalDestinoNombre: string;
  idProducto: number;
  productoNombre: string;
  pesoBolsaKg: number;
  usuarioNombre: string;
  cantidadKg: number;
  costoFifoTotal: number;
  motivo?: string | null;
  fechaHora: string;
}

export interface AuditoriaVentaItem {
  idAuditoria: number;
  idSucursal: number;
  idVenta: number;
  usuarioNombre: string;
  accion: 'EDICION' | 'ANULACION' | string;
  motivo: string;
  resumenAnterior: string;
  resumenNuevo: string;
  fechaHora: string;
}

export interface ContactoSucursal {
  idContacto: number;
  idSucursal: number;
  nombre: string;
  telefono: string;
  detalle?: string;
}

export type TipoAjusteStock = 'MERMA_CIERRE_BOLSA' | 'AJUSTE_MANUAL' | 'AUDITORIA_INVENTARIO';

export interface AjusteStock {
  idAjuste: number;
  idSucursal: number;
  idProducto: number;
  productoNombre: string;
  idLote: number;
  usuarioNombre?: string;
  tipo: TipoAjusteStock;
  cantidadKg: number;
  stockVirtualKg?: number | null;
  stockFisicoKg?: number | null;
  diferenciaKg?: number | null;
  costoMerma: number;
  impactoCosto?: number;
  motivo: string;
  fechaHora: string;
}

export interface ConceptoGasto {
  idConcepto: number;
  nombre: string;
}

export interface GastoFijo {
  idGasto: number;
  idSucursal: number;
  idConcepto?: number | null;
  conceptoNombre?: string;
  descripcion: string;
  monto: number;
  periodo: string; // AAAA-MM
}

export interface Anotacion {
  idAnotacion: number;
  idSucursal: number;
  autorNombre: string;
  contenido: string;
  fechaCreacion: string;
}

export interface SucursalResumen {
  idSucursal: number;
  nombre: string;
  direccion: string;
  activa: boolean;
}

export interface AlertaActiva {
  id: string;
  idSucursal: number;
  sucursalNombre: string;
  idProducto?: number | null;
  tipo: 'STOCK_BAJO' | 'RENTABILIDAD_NEGATIVA';
  mensaje: string;
}

export interface ProductoCatalogo {
  idProducto: number;
  nombre: string;
  marca: string;
  categoria: string;
  pesoBolsaKg: number;
}

export interface StockDetailItem extends StockSucursalItem {
  ultimoPrecioCompraKg: number | null;
  costoFifoKg: number | null;
  margenPorcentaje: number | null;
}

export interface ValorizacionProducto {
  idProducto: number;
  nombre: string;
  marca: string;
  categoria: string;
  pesoBolsaKg: number;
  cantidadDisponibleKg: number;
  costoPromedioKg: number;
  valorTotalStock: number;
  lotes: Omit<LoteItem, 'idSucursal' | 'idProducto'>[];
}

export interface RemanenteBolsaResponse {
  idLote: number;
  cantidadRestanteLoteKg: number;
  cantidadSugeridaKg: number;
}

export interface ReporteProductoMetric {
  idProducto: number;
  nombre: string;
  cantidadKg: number;
  monto: number;
  descuentoPromocion: number;
}

export interface GastoPorConceptoMetric {
  concepto: string;
  monto: number;
}

export interface ReporteMensual {
  idSucursal: number;
  periodo: string;
  desde?: string | null;
  hasta?: string | null;
  cantidadVentas: number;
  totalFacturado: number;
  totalDescuentosPromocion: number;
  costoFifoTotal: number;
  gananciaBrutaFifo: number;
  margenBrutoPorcentaje: number | null;
  totalMermas: number;
  totalGastosFijos: number;
  gastosPorConcepto: GastoPorConceptoMetric[];
  rentabilidadNeta: number;
  margenNetoPorcentaje: number | null;
  topProductosPorCantidad: ReporteProductoMetric[];
  topProductosPorMonto: ReporteProductoMetric[];
  comparativoMesAnterior: {
    periodoAnterior: string;
    totalFacturadoAnterior: number;
    rentabilidadNetaAnterior: number;
    variacionFacturadoPorcentaje: number | null;
  } | null;
}

export interface ReporteConsolidado {
  periodo: string;
  desde?: string | null;
  hasta?: string | null;
  ventasPorSucursal: {
    idSucursal: number;
    nombre: string;
    cantidadVentas: number;
    totalVentas: number;
    totalDescuentosPromocion: number;
  }[];
  totalVentas: number;
  totalDescuentosPromocion: number;
  costoFifoTotal: number;
  gananciaBrutaTotal: number;
  margenBrutoPorcentaje: number | null;
  topProductosPorCantidad: (ReporteProductoMetric & {
    desgloseSucursales: { idSucursal: number; nombre: string; cantidadKg: number; monto: number }[];
  })[];
  topProductosPorMonto: (ReporteProductoMetric & {
    desgloseSucursales: { idSucursal: number; nombre: string; cantidadKg: number; monto: number }[];
  })[];
  gastosPorSucursal: { idSucursal: number; nombre: string; totalGastos: number }[];
  gastosPorConcepto: GastoPorConceptoMetric[];
  totalGastos: number;
  totalMermas: number;
  rentabilidadNetaPorSucursal: {
    idSucursal: number;
    nombre: string;
    totalVentas: number;
    costoFifoTotal: number;
    gananciaBrutaFifo: number;
    margenBrutoPorcentaje: number | null;
    totalMermas: number;
    totalGastos: number;
    rentabilidadNeta: number;
    margenNetoPorcentaje: number | null;
    alertaNegativa: boolean;
  }[];
  rentabilidadNetaTotal: number;
  margenNetoPorcentaje: number | null;
}
