import type {
  Anotacion,
  GastoFijo,
  LoteItem,
  StockSucursalItem,
  SucursalResumen,
  Usuario,
  VentaRegistrada,
} from '../types/api';

export const MOCK_USERS: Record<string, { password: string; usuario: Usuario }> = {
  'encargado@tienda.com': {
    password: 'password123',
    usuario: {
      idUsuario: 12,
      idOrganizacion: 1,
      idSucursal: 1,
      sucursalNombre: 'Sucursal Centro',
      nombre: 'Alberto Verrengia',
      email: 'encargado@tienda.com',
      rol: 'ENCARGADO',
      activo: true,
    },
  },
  'norte@tienda.com': {
    password: 'password123',
    usuario: {
      idUsuario: 15,
      idOrganizacion: 1,
      idSucursal: 2,
      sucursalNombre: 'Sucursal Norte',
      nombre: 'Sofía Martínez',
      email: 'norte@tienda.com',
      rol: 'ENCARGADO',
      activo: true,
    },
  },
  'admin@tienda.com': {
    password: 'password123',
    usuario: {
      idUsuario: 1,
      idOrganizacion: 1,
      idSucursal: null,
      nombre: 'Fausto Verrengia',
      email: 'admin@tienda.com',
      rol: 'ADMINISTRADOR',
      activo: true,
    },
  },
};

export const INITIAL_SUCURSALES: SucursalResumen[] = [
  { idSucursal: 1, nombre: 'Sucursal Centro', direccion: 'Av. Freyre 2410', activa: true },
  { idSucursal: 2, nombre: 'Sucursal Norte', direccion: 'Aristóbulo del Valle 6100', activa: true },
];

export const INITIAL_STOCK: StockSucursalItem[] = [
  {
    idSucursal: 1,
    idProducto: 1,
    nombre: 'Dog Chow Adulto',
    marca: 'Purina',
    categoria: 'Perros',
    pesoBolsaKg: 20,
    cantidadDisponibleKg: 45.5,
    bolsasEquivalentes: 2.275,
    precioVentaBolsa: 60000,
    precioVentaKg: 3200,
    stockMinimoKg: 20,
    activo: true,
    estadoStock: 'NORMAL',
  },
  {
    idSucursal: 1,
    idProducto: 2,
    nombre: 'Pro Plan Cachorro',
    marca: 'Purina',
    categoria: 'Perros',
    pesoBolsaKg: 15,
    cantidadDisponibleKg: 8.0,
    bolsasEquivalentes: 0.533,
    precioVentaBolsa: 72000,
    precioVentaKg: 5100,
    stockMinimoKg: 15,
    activo: true,
    estadoStock: 'BAJO',
  },
  {
    idSucursal: 1,
    idProducto: 3,
    nombre: 'Royal Canin Urinary',
    marca: 'Royal Canin',
    categoria: 'Especialidad',
    pesoBolsaKg: 3,
    cantidadDisponibleKg: 12,
    bolsasEquivalentes: 4,
    precioVentaBolsa: 38500,
    precioVentaKg: null, // Solo bolsa cerrada
    stockMinimoKg: 6,
    activo: true,
    estadoStock: 'NORMAL',
  },
  {
    idSucursal: 2,
    idProducto: 1,
    nombre: 'Dog Chow Adulto',
    marca: 'Purina',
    categoria: 'Perros',
    pesoBolsaKg: 20,
    cantidadDisponibleKg: 60,
    bolsasEquivalentes: 3,
    precioVentaBolsa: 61000,
    precioVentaKg: 3250,
    stockMinimoKg: 20,
    activo: true,
    estadoStock: 'NORMAL',
  },
];

export const INITIAL_LOTES: LoteItem[] = [
  {
    idLote: 101,
    idSucursal: 1,
    idProducto: 1,
    cantidadIngresadaKg: 40,
    cantidadRestanteKg: 5.5,
    precioCompraKg: 2000,
    esStockInicial: true,
    fechaIngreso: '2026-12-01',
  },
  {
    idLote: 102,
    idSucursal: 1,
    idProducto: 1,
    cantidadIngresadaKg: 40,
    cantidadRestanteKg: 40,
    precioCompraKg: 2150,
    esStockInicial: false,
    fechaIngreso: '2026-12-02',
  },
  {
    idLote: 103,
    idSucursal: 1,
    idProducto: 2,
    cantidadIngresadaKg: 15,
    cantidadRestanteKg: 8.0,
    precioCompraKg: 3400,
    esStockInicial: true,
    fechaIngreso: '2026-12-01',
  },
  {
    idLote: 104,
    idSucursal: 1,
    idProducto: 3,
    cantidadIngresadaKg: 12,
    cantidadRestanteKg: 12,
    precioCompraKg: 9500,
    esStockInicial: true,
    fechaIngreso: '2026-12-01',
  },
  {
    idLote: 201,
    idSucursal: 2,
    idProducto: 1,
    cantidadIngresadaKg: 60,
    cantidadRestanteKg: 60,
    precioCompraKg: 2100,
    esStockInicial: true,
    fechaIngreso: '2026-12-01',
  },
];

export const INITIAL_VENTAS: VentaRegistrada[] = [
  {
    idVenta: 412,
    idSucursal: 1,
    fechaHora: '2026-12-03T10:15:00-03:00',
    vendedorNombre: 'Alberto Verrengia',
    total: 8000,
    costoFifoTotal: 5000,
    items: [
      {
        idProducto: 1,
        productoNombre: 'Dog Chow Adulto (20 kg)',
        formato: 'KG',
        cantidad: 2.5,
        kgDescontados: 2.5,
        precioAplicado: 3200,
        subtotal: 8000,
      },
    ],
  },
  {
    idVenta: 411,
    idSucursal: 2,
    fechaHora: '2026-12-03T09:40:00-03:00',
    vendedorNombre: 'Sofía Martínez',
    total: 61000,
    costoFifoTotal: 42000,
    items: [
      {
        idProducto: 1,
        productoNombre: 'Dog Chow Adulto (20 kg)',
        formato: 'BOLSA',
        cantidad: 1,
        kgDescontados: 20,
        precioAplicado: 61000,
        subtotal: 61000,
      },
    ],
  },
];

export const INITIAL_GASTOS: GastoFijo[] = [
  { idGasto: 1, idSucursal: 1, descripcion: 'Alquiler local', monto: 280000, periodo: '2026-12' },
  { idGasto: 2, idSucursal: 1, descripcion: 'Energía eléctrica', monto: 42000, periodo: '2026-12' },
  { idGasto: 3, idSucursal: 2, descripcion: 'Alquiler local', monto: 240000, periodo: '2026-12' },
];

export const INITIAL_ANOTACIONES: Anotacion[] = [
  {
    idAnotacion: 1,
    idSucursal: 1,
    autorNombre: 'Alberto Verrengia',
    contenido: 'Cliente Juan pidió reservar 1 bolsa de Dog Chow 20kg para el viernes.',
    fechaCreacion: '2026-12-03T08:50:00-03:00',
  },
];
