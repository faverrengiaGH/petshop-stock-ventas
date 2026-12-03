# AGENTS.md — Contexto Compartido del Proyecto (Antigravity)

Este archivo es leído automáticamente por Antigravity en cualquier máquina que clone este repositorio. Resume todas las decisiones cerradas hasta la fecha para que **Fausto (Frontend)** y **Valentín (Backend)** trabajen con exactamente las mismas reglas.

## 1. División de Trabajo y Límites
- **Fausto (`apps/mobile-web/`):** React Native + Expo (Android/iOS + Expo Web) + React Native Paper (MD3) + Expo Router (`<Stack>` + `<Tabs>`). **MVP Frontend implementado en rama `feat/front-setup` con mocks (`USE_MOCKS = true`).**
- **Valentín (`services/api/`):** Node.js + Express (TypeScript) + Prisma ORM + MySQL Community + Apache Kafka.
- **Fuente única de verdad (`docs/`):**
  - Reglas completas y DER: `docs/PROYECTO_COMPLETO.md` (y `PROYECTO_COMPLETO_V2.pdf`)
  - Contrato REST exacto (`CU-02` a `CU-25` + contactos, promos y redondeo): `docs/API_CONTRACT.md`
  - Decisiones de arquitectura (`ADR-001`–`006`): `docs/decisions.md`
  - Flujo Git (ramas, PRs, commits): `docs/GIT_WORKFLOW.md`
  - Tokens visuales y accesibilidad: `DESIGN.md` y `PRODUCT.md`

## 2. Invariantes de Dominio y Seguridad (No Negociables)
1. **Multi-Tenant (`ORGANIZACION`):** Todo dato pertenece a una `ORGANIZACION`. Extraer `idOrganizacion` del JWT en el backend; nunca confiar en IDs del cliente. `SUCURSAL.nombre` es único por `(id_organizacion, nombre)`.
2. **Roles y Cuentas:**
   - No existe auto-registro (`CU-01` eliminado).
   - `ADMINISTRADOR` es provisionado externamente, tiene `id_sucursal = NULL`, opera múltiples sucursales de su `ORGANIZACION`, puede editar precios/promos/stock/lotes de sus sucursales, y solo puede crear cuentas `ENCARGADO` (`CU-13`, con contraseña mín. 8 caracteres y posibilidad de resetearla en `CU-18`).
   - `ENCARGADO` tiene `id_sucursal` obligatorio. Solo opera y consulta ventas (`CU-25`) de su propia sucursal. También puede dar de alta productos nuevos en catálogo (`POST /productos`) con marca y categoría normalizadas (sin duplicados por mayúsculas/minúsculas).
3. **Stock y Lotes Normalizados a `kg`:**
   - `PRODUCTO.peso_bolsa_kg` define el peso de la bolsa.
   - `LOTE` (`cantidad_ingresada_kg`, `cantidad_restante_kg`, `precio_compra_kg`) y `STOCK_SUCURSAL` (`cantidad_disponible_kg`) operan siempre en `kg`.
   - Venta en formato `BOLSA` descuenta `cantidad * peso_bolsa_kg` kg. En el POS, la venta por `KG` usa dos campos (`KG` default `0` + `Gramos`) y oculta `Por Kg` si `precio_venta_kg` es `NULL`.
   - Carga inicial (Día 1 al inicio del mes) se registra como `LOTE` con `es_stock_inicial = true` y `precio_compra_kg > 0`.
4. **Precios, Promociones (`%`), Redondeo en Venta y Baja por Sucursal:**
   - `precio_venta_bolsa`, `precio_venta_kg` (opcional), `promocion_porcentaje` (opcional), `stock_minimo_kg` y `activo` viven en `STOCK_SUCURSAL`, editables por Encargado y Admin.
   - Validación `RN-06-2`: el precio efectivo por kg (aplicando `promocion_porcentaje`) no puede ser menor al `precio_compra_kg` del lote más reciente.
   - **Redondeo al vender (`subtotalManual`):** el Encargado puede editar el total a cobrar por ítem al vender (ej. `7100` → `7000`); la diferencia respecto al precio de lista se registra en `descuento_promocion` para el reporte mensual (`CU-07`).
5. **"Terminar bolsa" (`CU-24`):** En el POS (solo cuando `formato === 'KG'`), es un toggle directo sin confirmación que cambia el botón a `"Vender y terminar bolsa"` y descuenta como merma auditada (`AJUSTE_STOCK`) el remanente de la bolsa abierta en el lote FIFO más antiguo.
6. **Gastos Fijos y Anotaciones + Contactos:**
   - `GASTO_FIJO` soporta creación, edición (`PATCH`) y eliminación (`DELETE`).
   - `ANOTACION` soporta creación, edición y eliminación; incluye el apartado `CONTACTO_SUCURSAL` (`nombre`, `telefono`, `detalle`) para agenda rápida de teléfonos de la sucursal.
7. **Arquitectura Híbrida Síncrona + Kafka:**
   - Ventas (`CU-03`), ingresos (`CU-04`) y ajustes (`CU-24`) se confirman en **transacción ACID en MySQL** (FIFO estricto) antes de responder HTTP.
   - Luego el backend publica en **Apache Kafka** (partition key: `id_sucursal`) en los topics: `venta.registrada`, `stock.ingresado`, `stock.ajustado`, `stock.bajo`, `precio.actualizado`, `gasto.registrado`.

## 3. Lineamientos Frontend (Expo + React Native Paper)
- **Paleta:** *05. Deep Teal* (`#17645E`, `#63A49A`, `#D8EAE7`, `#F1F7F6`, `#FFFFFF`, `#183634`, `#506966`) + semánticos `> 7:1` (`#1F5B3A/#E5F3E8`, `#754600/#FFF0CC`, `#8B2525/#FCE8E6`). Fondo oscuro con gradiente y huellitas claras, headers integrados en `#17645E` sin repetir nombre de sucursal.
- **Tipografía y Accesibilidad:** **Source Sans 3**, números tabulares, escalado automático según fuente del dispositivo (`fontScale >= 1.3`), targets `>= 48dp`, y pantalla `Inicio` con anotaciones scrolleables arriba y 4 botones fijos abajo.
