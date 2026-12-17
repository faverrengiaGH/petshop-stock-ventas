# REST API Contract — Frontend / Backend (v2.0)

Single source of truth between **Frontend (`apps/mobile-web`)** and **Backend (`services/api`)**.

> Note: JSON field names and route paths remain in Spanish to match the actual database schema and API implementation.

---

## 1. General Conventions
- **Base URL:** `/api/v1`
- **Authentication:** `Authorization: Bearer <jwt_token>` (required on every endpoint except `/auth/login`).
- **Multi-Tenant Isolation (`ORGANIZACION`):**
  - The JWT carries `{ idUsuario, idOrganizacion, idSucursal, rol }`.
  - The backend **never** trusts an `idOrganizacion` sent by the client; it always reads it from the JWT.
  - For `ENCARGADO`, `idSucursal` is also taken strictly from the JWT (cannot read or mutate other branches).
  - For `ADMINISTRADOR`, `idSucursal` comes from path/query params and the backend verifies it belongs to their `idOrganizacion`.
- **Units:** all weights and stock quantities use **kilograms (`kg`)** (`number`, up to 3 decimals). Monetary amounts use `number` (2 decimals). Dates use **ISO-8601** (`YYYY-MM-DD` or `YYYY-MM-DDTHH:mm:ssZ`).
- **Standard error shape:**
```json
{
  "error": {
    "code": "STOCK_INSUFICIENTE",
    "message": "Stock insuficiente para completar la venta.",
    "details": { "disponibleKg": 4.5, "solicitadoKg": 20 }
  }
}
```
- **HTTP status codes:** `200` OK · `201` Created · `400` Zod validation error · `401` Unauthenticated · `403` Forbidden / cross-tenant · `404` Not found · `409` Business conflict (duplicate email, insufficient stock, price below cost) · `423` Temporarily locked (`RN-02-2`).

---

## 2. Authentication
- `POST /auth/login` — Body: `{ "email": "encargado@tienda.com", "password": "********" }` → returns `{ token, usuario }`. Errors: `401` (`CREDENCIALES_INVALIDAS`), `423` (`CUENTA_BLOQUEADA_15_MIN`).
- `GET /auth/me` — Returns the authenticated user, organization, and assigned branch (if applicable).

---

## 3. Administration (`ADMINISTRADOR` only)

### Branches
- `GET /sucursales?activa=true|false` — Lists organization branches.
- `POST /sucursales` — `{ "nombre": "Sucursal Norte", "direccion": "Calle Falsa 123" }` → `201`.
- `PATCH /sucursales/:idSucursal` — `{ "nombre"?: string, "direccion"?: string }`.
- `POST /sucursales/:idSucursal/baja` — `{ "confirmado": true }` (deactivates branch and its managers after confirmation).

### Branch Managers
- `GET /encargados?idSucursal=5` — Lists branch managers.
- `POST /encargados` — `{ "nombre", "email", "password", "idSucursal" }` → `201` (only creates `ENCARGADO` role).
- `PATCH /encargados/:idUsuario` — `{ "nombre"?, "email"?, "idSucursal"?, "password"? }`.
- `POST /encargados/:idUsuario/baja` — `{ "confirmado": true }` (soft delete).

---

## 4. Catalog, Stock, and Per-Branch Pricing

### Organization Product Catalog
- `GET /productos` — Base catalog (`idProducto`, `nombre`, `marca`, `categoria`, `pesoBolsaKg`).
- `POST /productos` — `{ "nombre", "marca", "categoria", "pesoBolsaKg" }` → `201`.
- `PATCH /productos/:idProducto` *(admin only)* — Updates catalog fields; normalizes `marca` and `categoria` case-insensitively.

### Branch Stock & Pricing
- `GET /sucursales/:idSucursal/stock?q=&categoria=&estado=normal|bajo|inactivo` — Lists branch stock items with prices, equivalent bags, and stock status (`NORMAL`, `BAJO`, `AGOTADO`).
- `GET /sucursales/:idSucursal/stock/:idProducto` — Includes `ultimoPrecioCompraKg`, `costoFifoKg`, and `margenPorcentaje`.
- `PATCH /sucursales/:idSucursal/stock/:idProducto/precios` — Updates prices, promotion `%`, and minimum threshold. Rejects with `409` (`PRECIO_MENOR_AL_COSTO`) if the effective price per kg is below the latest lot cost (`RN-06-2`).
- `POST /sucursales/:idSucursal/stock/:idProducto/baja` / `/reactivar` — Soft delete or reactivate a product in a branch.

### Lot Intake / Initial Stock
- `POST /sucursales/:idSucursal/lotes` — `{ idProducto, unidadIngreso: "BOLSA" | "KG", cantidad, precioCompraUnitario, fechaVencimiento?, esStockInicial? }`. Automatically converts bags to kg using `pesoBolsaKg` and publishes Kafka event `stock.ingresado`.

### FIFO Valuation & Stock Adjustments
- `GET /sucursales/:idSucursal/valorizacion` — Per-product FIFO valuation and active lot breakdown (`cantidadRestanteKg > 0`).
- `GET /sucursales/:idSucursal/stock/:idProducto/remanente-bolsa` — Returns the oldest `idLote` and suggested remaining kg for *Terminar bolsa*.
- `GET /sucursales/:idSucursal/ajustes` — Audited history of shrinkage, bag closures, and physical inventory audits.
- `POST /sucursales/:idSucursal/ajustes` — Creates `MERMA_CIERRE_BOLSA` or `AUDITORIA_INVENTARIO` adjustment inside an ACID transaction (`FOR UPDATE`) and publishes `stock.ajustado`.

---

## 5. Sales
- `POST /ventas` *(manager only)* — Registers a sale with `items` (`BOLSA` or `KG`, optional `subtotalManual`, `terminarBolsa`, `motivoCierreBolsa`) and `metodoPago` (`EFECTIVO | TRANSFERENCIA | DEBITO | CREDITO`). Runs inside an ACID transaction (`FOR UPDATE`), deducts FIFO lots, optionally records bag-closure shrinkage, and publishes `venta.registrada`.
- `GET /sucursales/:idSucursal/ventas?desde=&hasta=&page=&limit=` — Branch sales history.
- `GET /sucursales/:idSucursal/ventas/:idVenta` — Full sale item breakdown.
- Sale edit and void endpoints require a mandatory `motivo` and write immutable records to `AUDITORIA_VENTA`; voiding restores consumed kilograms to the exact original FIFO lots.

---

## 6. Fixed Expenses, Notes, and Supplier Contacts
- `GET / POST /conceptos-gasto` — Standardized expense categories per organization.
- `GET / POST / PATCH / DELETE /sucursales/:idSucursal/gastos` — Fixed expenses by period (`YYYY-MM`).
- `GET / POST / PATCH / DELETE /sucursales/:idSucursal/anotaciones` — Branch notes.
- `GET / POST / DELETE /sucursales/:idSucursal/contactos` — Per-branch supplier directory (`nombre`, `telefono`, `detalle`).

---

## 7. Reports and Alerts
- `GET /sucursales/:idSucursal/reportes/mensual?periodo=YYYY-MM` (or `desde` / `hasta`) — Revenue, FIFO cost, gross profit, shrinkage, fixed expenses, net profitability, top products, and prior-month comparison.
- `GET /admin/reportes/consolidado` *(admin only)* — Consolidated metrics across all branches (optionally filtered by `idSucursal`).
- `GET /admin/alertas?resuelta=false` & `GET /sucursales/:idSucursal/alertas?resuelta=false` — Active low-stock and negative-profitability alerts produced by the Kafka consumer.
