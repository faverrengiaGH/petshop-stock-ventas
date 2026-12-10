# Contrato de API REST — Frontend / Backend (v2.0)

Fuente única de verdad entre **Frontend (`apps/mobile-web`)** y **Backend (`services/api`)** para todos los casos de uso (`CU-02` a `CU-25`).

---

## 1. Convenciones Generales
- **Base URL:** `/api/v1`
- **Autenticación:** `Authorization: Bearer <token_jwt>` (obligatorio en todos los endpoints excepto `/auth/login`).
- **Aislamiento Multi-Tenant (`ORGANIZACION`):**
  - El JWT incluye `{ idUsuario, idOrganizacion, idSucursal, rol }`.
  - El backend **nunca** confía en un `idOrganizacion` enviado por el cliente; siempre lo toma del JWT.
  - Para `ENCARGADO`, `idSucursal` también se toma del JWT (no puede operar ni consultar otras sucursales).
  - Para `ADMINISTRADOR`, `idSucursal` se recibe por parámetro/query y el backend valida que pertenezca a su `idOrganizacion`.
- **Unidades:** todo peso y stock se expresa en **kilogramos (`kg`)** (`number`, hasta 3 decimales). Todo importe monetario en pesos (`number`, 2 decimales). Fechas en **ISO-8601** (`YYYY-MM-DD` o `YYYY-MM-DDTHH:mm:ssZ`).
- **Formato estándar de error:**
```json
{
  "error": {
    "code": "STOCK_INSUFICIENTE",
    "message": "Stock insuficiente para completar la venta.",
    "details": { "disponibleKg": 4.5, "solicitadoKg": 20 }
  }
}
```
- **Códigos HTTP:** `200` OK · `201` Created · `400` Validación Zod · `401` No autenticado · `403` Sin permiso / otra organización · `404` No encontrado · `409` Conflicto de negocio (ej. email duplicado, stock insuficiente, precio debajo del costo) · `423` Cuenta bloqueada temporalmente (`RN-02-2`).

---

## 2. Autenticación (`CU-02`)

### `POST /auth/login`
- **Body:** `{ "email": "encargado@tienda.com", "password": "********" }`
- **200 OK:**
```json
{
  "token": "<jwt>",
  "usuario": {
    "idUsuario": 12,
    "idOrganizacion": 2,
    "idSucursal": 5,
    "nombre": "Alberto Verrengia",
    "rol": "ENCARGADO"
  }
}
```
- **Errores:** `401` (`CREDENCIALES_INVALIDAS`), `423` (`CUENTA_BLOQUEADA_15_MIN`).

### `GET /auth/me`
Devuelve los datos del usuario autenticado, su organización y sucursal (si aplica).

---

## 3. Administración (`ADMINISTRADOR` exclusivo)

### Sucursales (`CU-12`, `CU-16`, `CU-17`)
- `GET /sucursales` → lista sucursales de la organización (`?activa=true|false`).
- `POST /sucursales` → `{ "nombre": "Sucursal Norte", "direccion": "Av. Freyre 2410" }` → `201`.
- `PATCH /sucursales/:idSucursal` → `{ "nombre"?: string, "direccion"?: string }`.
- `POST /sucursales/:idSucursal/baja` → `{ "confirmado": true }` (si `confirmado: false` y tiene datos activos, devuelve `409` con advertencia `RN-17-2`; al confirmar desactiva sucursal y sus encargados).

### Encargados (`CU-13`, `CU-18`, `CU-19`)
- `GET /encargados` → lista encargados de la organización (`?idSucursal=5`).
- `POST /encargados` → `{ "nombre": string, "email": string, "password": string, "idSucursal": number }` → `201`. (Solo crea rol `ENCARGADO`).
- `PATCH /encargados/:idUsuario` → `{ "nombre"?: string, "email"?: string, "idSucursal"?: number }`.
- `POST /encargados/:idUsuario/baja` → `{ "confirmado": true }` (baja lógica `RN-19-1`).

---

## 4. Catálogo, Stock y Precios por Sucursal (`CU-04`, `CU-05`, `CU-06`, `CU-08`, `CU-09`, `CU-23`, `CU-24`)

> En los endpoints con `:idSucursal`, si el usuario es `ENCARGADO` debe coincidir con su `idSucursal` del JWT (si no, `403`).

### Catálogo de Productos de la Organización
- `GET /productos` → catálogo base (`idProducto`, `nombre`, `marca`, `categoria`, `pesoBolsaKg`).
- `POST /productos` → `{ "nombre": string, "marca": string, "categoria": string, "pesoBolsaKg": number }` → `201`.
- `PATCH /productos/:idProducto` *(exclusivo `ADMINISTRADOR`)* → `{ "nombre"?: string, "marca"?: string, "categoria"?: string, "pesoBolsaKg"?: number }` → `200`. Normaliza `marca` y `categoria` case-insensitive dentro de la organización.

### Stock y Precios en Sucursal
- `GET /sucursales/:idSucursal/stock?q=&categoria=&estado=normal|bajo|inactivo` (`CU-05`)
  - **200 OK:** lista de ítems:
```json
[
  {
    "idProducto": 3,
    "nombre": "Dog Chow Adulto",
    "marca": "Purina",
    "categoria": "Alimento seco",
    "pesoBolsaKg": 20,
    "cantidadDisponibleKg": 45.5,
    "bolsasEquivalentes": 2.275,
    "precioVentaBolsa": 60000,
    "precioVentaKg": 3200,
    "stockMinimoKg": 20,
    "activo": true,
    "estadoStock": "NORMAL"
  }
]
```
- `GET /sucursales/:idSucursal/stock/:idProducto` (`CU-23`)
  - Incluye además `ultimoPrecioCompraKg`, `costoFifoKg` y `margenPorcentaje`.
- `PATCH /sucursales/:idSucursal/stock/:idProducto/precios` (`CU-06`)
  - **Body:** `{ "precioVentaBolsa"?: number, "precioVentaKg"?: number, "promocionPorcentaje"?: number | null, "stockMinimoKg"?: number }`
  - **Regla `RN-06-2`:** rechaza con `409` (`PRECIO_MENOR_AL_COSTO`) si el precio efectivo por kg (incluyendo descuento promocional) es menor al `precioCompraKg` del lote más reciente.
- `POST /sucursales/:idSucursal/stock/:idProducto/baja` (`CU-09`)
  - **Body:** `{ "confirmado": boolean }` (baja lógica en `STOCK_SUCURSAL.activo = false`).
- `POST /sucursales/:idSucursal/stock/:idProducto/reactivar` (`CU-09`)
  - Reactiva un producto dado de baja lógica en esa sucursal (`STOCK_SUCURSAL.activo = true`) y re-evalúa alertas de stock bajo.

### Ingreso de Mercadería / Stock Inicial (`CU-04`)
- `POST /sucursales/:idSucursal/lotes`
  - **Body:**
```json
{
  "idProducto": 3,
  "unidadIngreso": "BOLSA",
  "cantidad": 10,
  "precioCompraUnitario": 42000,
  "esStockInicial": true
}
```
  - Si `unidadIngreso === "BOLSA"`, el backend convierte `cantidadIngresadaKg = cantidad * pesoBolsaKg` y `precioCompraKg = precioCompraUnitario / pesoBolsaKg`. Publica evento Kafka `stock.ingresado`.

### Valorización FIFO (`CU-08`)
- `GET /sucursales/:idSucursal/valorizacion` → devuelve por producto `cantidadDisponibleKg`, `costoPromedioKg`, `valorTotalStock` y detalle de lotes con `cantidadRestanteKg > 0`.

### Terminar Bolsa / Merma y Auditoría de Stock (`CU-24`)
- `GET /sucursales/:idSucursal/stock/:idProducto/remanente-bolsa` → devuelve el `idLote` más antiguo y la `cantidadSugeridaKg` para prellenar el diálogo.
- `GET /sucursales/:idSucursal/ajustes?tipo=&idProducto=&desde=YYYY-MM-DD&hasta=YYYY-MM-DD` → devuelve historial auditable de mermas, cierres de bolsa y auditorías físicas (`idAjuste`, `idSucursal`, `idProducto`, `productoNombre`, `idLote`, `usuarioNombre`, `tipo`, `cantidadKg`, `stockVirtualKg`, `stockFisicoKg`, `diferenciaKg`, `costoMerma`, `impactoCosto`, `motivo`, `fechaHora`).
- `POST /sucursales/:idSucursal/ajustes`
  - **Body (Merma / Ajuste manual):**
```json
{
  "idProducto": 3,
  "tipo": "MERMA_CIERRE_BOLSA",
  "cantidadKg": 0.35,
  "motivo": "Cierre físico de bolsa en mostrador",
  "idLote": 12
}
```
  - **Body (Auditoría de inventario físico vs. virtual):**
```json
{
  "idProducto": 3,
  "tipo": "AUDITORIA_INVENTARIO",
  "stockFisicoKg": 18.5,
  "motivo": "Recuento físico semanal de depósito",
  "idLote": 12
}
```
  - Calcula `diferenciaKg = stockFisicoKg - stockVirtualKg` en transacción ACID (`FOR UPDATE`): si es faltante (`< 0`) descuenta FIFO (o del `idLote` indicado); si es sobrante (`> 0`) ajusta el `idLote` indicado o el último lote del producto. Publica evento Kafka `stock.ajustado`.

---

## 5. Ventas (`CU-03`, `CU-25`)

### Registrar Venta (`CU-03`, exclusivo `ENCARGADO`)
- `POST /ventas`
  - **Body:**
```json
{
  "items": [
    { "idProducto": 3, "formato": "KG", "cantidad": 2.5, "subtotalManual": 7000, "terminarBolsa": true, "motivoCierreBolsa": "Bolsa vacía al finalizar venta" },
    { "idProducto": 7, "formato": "BOLSA", "cantidad": 1 }
  ]
}
```
  - Si `subtotalManual` difiere del precio de lista/promo, la diferencia (`>= 0`) se registra en `descuentoPromocion` para el reporte mensual.
  - Si `formato === "KG"` y `terminarBolsa: true`, en la misma transacción ACID se descuenta como `AJUSTE_STOCK` (`MERMA_CIERRE_BOLSA`) el remanente de la bolsa abierta del lote FIFO más antiguo con `motivoCierreBolsa` (o motivo por defecto auditable).
  - **201 Created:** devuelve `{ idVenta, idSucursal, fechaHora, vendedorNombre, total, costoFifoTotal, items: [{ idProducto, productoNombre, formato, cantidad, kgDescontados, precioAplicado, descuentoPromocion, subtotal }], ajustes }`. Publica evento Kafka `venta.registrada` (y `stock.ajustado` si corresponde).

### Consultar Ventas de Sucursal (`CU-25`)
- `GET /sucursales/:idSucursal/ventas?desde=YYYY-MM-DD&hasta=YYYY-MM-DD&page=1&limit=20`
  - El `ENCARGADO` solo accede a su propio `:idSucursal` (`RN-25-1`).
- `GET /sucursales/:idSucursal/ventas/:idVenta` → detalle completo de ítems de esa venta.

---

## 6. Gastos Fijos Nomenclados y Anotaciones (`CU-10`, `CU-11`, `CU-15`)
- `GET /conceptos-gasto` → lista nomenclador de conceptos de gasto de la organización (precarga conceptos estándar como Alquiler, Energía eléctrica, Agua, Internet / Teléfono, Sueldos, Impuestos / Monotributo, Fletes / Envíos, Mantenimiento, Otros).
- `POST /conceptos-gasto` → `{ "nombre": string }` → `201` (sin duplicados por mayúsculas/minúsculas dentro de la organización; `409 CONCEPTO_DUPLICADO` si ya existe).
- `GET /sucursales/:idSucursal/gastos?periodo=AAAA-MM&anio=AAAA` → devuelve `idGasto`, `idSucursal`, `idConcepto`, `conceptoNombre`, `descripcion`, `monto`, `periodo`.
- `POST /sucursales/:idSucursal/gastos` → `{ "idConcepto"?: number, "descripcion"?: string, "monto": number, "periodo": "AAAA-MM" }` → `201` (publica `gasto.registrado`). Si se indica `idConcepto`, valida pertenencia a la organización.
- `PATCH /sucursales/:idSucursal/gastos/:idGasto` → `{ "idConcepto"?: number | null, "descripcion"?: string, "monto"?: number, "periodo"?: "AAAA-MM" }`.
- `DELETE /sucursales/:idSucursal/gastos/:idGasto` → `204`.
- `GET /sucursales/:idSucursal/anotaciones` (`CU-15`, orden descendente).
- `POST /sucursales/:idSucursal/anotaciones` (`CU-10`) → `{ "contenido": string }`.
- `PATCH /sucursales/:idSucursal/anotaciones/:idAnotacion` → `{ "contenido": string }`.
- `DELETE /sucursales/:idSucursal/anotaciones/:idAnotacion` → `204`.
- `GET /sucursales/:idSucursal/contactos` → agenda rápida de teléfonos de la sucursal.
- `POST /sucursales/:idSucursal/contactos` → `{ "nombre": string, "telefono": string, "detalle"?: string }`.
- `DELETE /sucursales/:idSucursal/contactos/:idContacto` → `204`.

---

## 7. Reportes y Alertas (`CU-07`, `CU-14`, `CU-20`, `CU-21`, `CU-22`)
- `GET /sucursales/:idSucursal/reportes/mensual?periodo=AAAA-MM` (o `?desde=AAAA-MM-DD&hasta=AAAA-MM-DD`, `CU-07`): total facturado, costo FIFO de compras, ganancia bruta, `margenBrutoPorcentaje`, mermas, gastos fijos y `gastosPorConcepto`, rentabilidad neta, `margenNetoPorcentaje`, top 5 por cantidad/monto y comparativo mes anterior (cuando se filtra por `periodo`).
- `GET /admin/reportes/consolidado?periodo=AAAA-MM` (o `?desde=AAAA-MM-DD&hasta=AAAA-MM-DD`, opcional `&idSucursal=N`, `CU-14`, `CU-20`, `CU-21`, `CU-22`, exclusivo `ADMINISTRADOR`):
  - Devuelve `ventasPorSucursal`, `totalVentas`, `costoFifoTotal`, `gananciaBrutaTotal`, `margenBrutoPorcentaje`, `topProductosPorCantidad`, `topProductosPorMonto`, `gastosPorSucursal`, `gastosPorConcepto`, `totalGastos`, `totalMermas`, `rentabilidadNetaPorSucursal`, `rentabilidadNetaTotal` y `margenNetoPorcentaje`.
- `GET /admin/alertas?resuelta=false` → alertas activas de toda la organización (`stock.bajo`, rentabilidad negativa).
- `GET /sucursales/:idSucursal/alertas?resuelta=false` → alertas activas de una sucursal (accesible para `ENCARGADO` de esa sucursal y `ADMINISTRADOR`, usado para avisos automáticos en Anotaciones).
