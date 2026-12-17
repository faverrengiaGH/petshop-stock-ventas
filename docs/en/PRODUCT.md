# PRODUCT.md — Pet Shop Sales & Inventory Management System

## 1. Product Vision
Multi-tenant B2B SaaS platform for small and mid-sized pet food store chains (2 to 10 branches per client) selling both **closed bags** and **loose fractions by kilogram**. It replaces paper logs and manual spreadsheets with a fast, real-time workflow and exact cost traceability via **FIFO**.

## 2. Multi-Tenant Model
- The software serves separate pet shop chains (`ORGANIZACION`).
- **Strict isolation:** each `ORGANIZACION` owns its own `SUCURSALES` (branches), `USUARIOS` (users), `PRODUCTOS` (products), and records. No client can view or mutate another client's data.
- **Admin provisioning:** `ADMINISTRADOR` accounts are created exclusively by the provider team when onboarding a new client. There is no public self-signup screen.

## 3. Roles and Operational Scope
| Role | Scope | Primary device |
| --- | --- | --- |
| **Administrator (Owner/Client)** | Manages multiple branches within their `ORGANIZACION`. Creates, edits, and deactivates branches and branch managers. Edits prices/products per branch, executes FIFO branch transfers, and views stock, valuation, audit logs, and consolidated reports. | Web or Mobile (Expo) |
| **Branch Manager (`ENCARGADO`)** | Operates strictly within their assigned `SUCURSAL`. Starts on the `Inicio` screen (visible notes, low-stock and expiration alerts, plus quick actions); records and queries branch sales (bag or kg with rounding and bag closure); creates products; intakes lots; edits branch prices/promotions (`%`); manages fixed expenses, notes, and supplier contacts. | Mobile Android/iOS or Web (Expo) |

## 4. Core Domain Rules
1. **Unified stock in kilograms (`kg`):** every lot and available stock record is stored in `kg`. Selling a closed bag deducts `peso_bolsa_kg` kg.
2. **Bag closure (`Terminar bolsa` / operational shrinkage):** when manual weighing leaves a small discrepancy as a bag empties, the manager can trigger *Terminar bolsa* to clear the remaining balance of the active lot as an audited shrinkage adjustment (`AJUSTE_STOCK`), without falsifying sale weights.
3. **Per-branch pricing, promotions, and thresholds:** each branch defines its own bag/kg sale prices, promotion percentage (`%`), minimum stock threshold, and active flag (`STOCK_SUCURSAL`). At checkout, rounding differences are tracked under monthly discounts/promotions.
4. **Initial stock onboarding:** existing stock is loaded as an initial lot with `precio_compra_unitario > 0` (estimated or current replacement cost) so FIFO valuation works from day one.
5. **Audited branch transfers:** administrators can transfer stock between branches of the same organization by bags or kilograms, deducting FIFO at the source and preserving the original cost at the destination.

## 5. Out of Scope (MVP)
- Electronic invoicing / tax authority integration (AFIP).
- Customer loyalty programs / open credit accounts.
- Payroll or public e-commerce storefront.
- Barcode scanning and voice-based checkout.
