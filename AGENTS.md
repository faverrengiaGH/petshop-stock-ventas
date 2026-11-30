# AGENTS.md — Contexto Compartido del Proyecto (Antigravity)

Este archivo es leído automáticamente por Antigravity en cualquier máquina que clone este repositorio. Resume todas las decisiones cerradas hasta la fecha para que **Fausto (Frontend)** y **Valentín (Backend)** trabajen con exactamente las mismas reglas.

## 1. División de Trabajo y Límites
- **Fausto (`apps/mobile-web/`):** React Native + Expo (Android/iOS + Expo Web) + React Native Paper (MD3).
- **Valentín (`services/api/`):** Node.js + Express (TypeScript) + Prisma ORM + MySQL Community + Apache Kafka.
- **Fuente única de verdad (`docs/`):**
  - Reglas completas y DER (12 tablas): `docs/PROYECTO_COMPLETO.md`
  - Contrato REST exacto (`CU-02` a `CU-25`): `docs/API_CONTRACT.md`
  - Decisiones de arquitectura (`ADR-001`–`006`): `docs/decisions.md`
  - Flujo Git (ramas, PRs, commits): `docs/GIT_WORKFLOW.md`
  - Tokens visuales y accesibilidad: `DESIGN.md` y `PRODUCT.md`

## 2. Invariantes de Dominio y Seguridad (No Negociables)
1. **Multi-Tenant (`ORGANIZACION`):** Todo dato pertenece a una `ORGANIZACION`. Extraer `idOrganizacion` del JWT en el backend; nunca confiar en IDs del cliente. `SUCURSAL.nombre` es único por `(id_organizacion, nombre)`.
2. **Roles y Cuentas:**
   - No existe auto-registro (`CU-01` eliminado).
   - `ADMINISTRADOR` es provisionado externamente, tiene `id_sucursal = NULL`, opera múltiples sucursales de su `ORGANIZACION`, puede editar precios/stock/lotes de sus sucursales, y solo puede crear cuentas `ENCARGADO` (`CU-13`).
   - `ENCARGADO` tiene `id_sucursal` obligatorio. Solo opera y consulta ventas (`CU-25`) de su propia sucursal.
3. **Stock y Lotes Normalizados a `kg`:**
   - `PRODUCTO.peso_bolsa_kg` define el peso de la bolsa.
   - `LOTE` (`cantidad_ingresada_kg`, `cantidad_restante_kg`, `precio_compra_kg`) y `STOCK_SUCURSAL` (`cantidad_disponible_kg`) operan siempre en `kg`.
   - Venta en formato `BOLSA` descuenta `cantidad * peso_bolsa_kg` kg.
   - Carga inicial (Día 1 al inicio del mes) se registra como `LOTE` con `es_stock_inicial = true` y `precio_compra_kg > 0`.
4. **Precios y Baja por Sucursal:** `precio_venta_bolsa`, `precio_venta_kg`, `stock_minimo_kg` y `activo` viven en `STOCK_SUCURSAL`, no en `PRODUCTO`. Validación `RN-06-2`: el precio equivalente por kg no puede ser menor al `precio_compra_kg` del lote más reciente.
5. **"Terminar bolsa" (`CU-24`):** Registra una merma auditada en `AJUSTE_STOCK` (`MERMA_CIERRE_BOLSA`) descontando el remanente físico del lote FIFO más antiguo sin alterar ventas.
6. **Arquitectura Híbrida Síncrona + Kafka:**
   - Ventas (`CU-03`), ingresos (`CU-04`) y ajustes (`CU-24`) se confirman en **transacción ACID en MySQL** (FIFO estricto) antes de responder HTTP.
   - Luego el backend publica en **Apache Kafka** (partition key: `id_sucursal`) en los topics: `venta.registrada`, `stock.ingresado`, `stock.ajustado`, `stock.bajo`, `precio.actualizado`, `gasto.registrado`.
   - No existen transferencias físicas de stock entre sucursales.

## 3. Lineamientos Frontend (Expo + React Native Paper)
- **Paleta:** *Minimalist Elegance* (`#2D3142`, `#4F5D75`, `#BFC0C0`, `#FFFFFF`, `#F4F5F7`) + `#1985A1` / `#136A82` para flujo normal y navegación activa; `#EF8354` / `#FDF2EC` / `#9E3B14` **exclusivamente para alertas y mermas** (sin rojos duros, sin emojis).
- **Accesibilidad:** escalado automático según fuente del sistema del dispositivo (`PixelRatio.getFontScale()`), apilamiento vertical cuando `fontScale >= 1.3`, targets `>= 48dp`, contraste WCAG 2.2 AA+.
