# Brief de Sincronización para Valentín (Backend + Frontend)

**Fecha:** 2026-12-07  
**Ramas publicadas por Fausto:**
1. `feat/front-api-integration` (desde `main` `369f408`): conexión completa del frontend con `services/api`.
2. `feat/front-ui-polish` (desde `feat/front-api-integration`): mejoras de UI/UX, ergonomía *pulgar primero*, logo isométrico, seed de 20 productos y edición completa de producto en `Sucursales`.

---

## 1. Cambios realizados en el Backend (`services/api`)

Para soportar la edición completa de productos desde Administración y pruebas realistas de navegación/scroll, se realizaron dos cambios acotados en `services/api`:

1. **Nuevo endpoint `PATCH /api/v1/productos/:idProducto`** ([productos.routes.ts](file:///C:/Users/xixse/.gemini/antigravity/scratch/petshop-stock-ventas/services/api/src/routes/productos.routes.ts)):
   - **Permisos:** `requireAuth` + `requireRole('ADMINISTRADOR')`, con aislamiento por `idOrganizacion`.
   - **Body (Zod `.partial()` con al menos 1 campo):** `{ nombre?, marca?, categoria?, pesoBolsaKg? }`.
   - **Comportamiento:** normaliza `marca` y `categoria` case-insensitive dentro de la organización (igual que `POST /productos`) y devuelve `200` con el producto serializado.
   - Documentado en [API_CONTRACT.md](file:///C:/Users/xixse/.gemini/antigravity/scratch/petshop-stock-ventas/docs/API_CONTRACT.md).
2. **Seed ampliado a 20 productos** ([seed.ts](file:///C:/Users/xixse/.gemini/antigravity/scratch/petshop-stock-ventas/services/api/prisma/seed.ts)):
   - Se mantuvieron intactos los 3 productos originales (`Dog Chow Adulto`, `Pro Plan Cachorro`, `Royal Canin Urinary`) y se agregaron 17 productos variados en `Sucursal Centro` para probar scroll, filtros (`Stock bajo`, `Solo bolsa cerrada`) y búsqueda.
   - Sigue siendo idempotente (`npm run db:seed`).

---

## 2. Resumen de cambios en el Frontend (`apps/mobile-web`)

### Integración con API Real (`feat/front-api-integration`)
- `USE_MOCKS` quedó desactivado por defecto (`process.env.EXPO_PUBLIC_USE_MOCKS === 'true'` para modo offline) apuntando a `http://localhost:3000/api/v1`.
- [apiClient.ts](file:///C:/Users/xixse/.gemini/antigravity/scratch/petshop-stock-ventas/apps/mobile-web/src/services/apiClient.ts) y [StoreContext.tsx](file:///C:/Users/xixse/.gemini/antigravity/scratch/petshop-stock-ventas/apps/mobile-web/src/context/StoreContext.tsx) hidratan datos reales al hacer login según rol (`ENCARGADO` / `ADMINISTRADOR`) y ejecutan todas las mutaciones de forma asíncrona contra la API con `Authorization: Bearer <JWT>`.

### Pulido de UI/UX (`feat/front-ui-polish`)
- **Navegación sin cortes:** se ocultaron las barras de título nativas redundantes (`headerShown: false`) y se aplicó `SafeAreaView` en `ScreenBackground` y layout móvil de Admin.
- **Identidad y Login:** nuevo componente `BrandLogo` (caja isométrica de 3 caras con huellita impresa en la cara lateral derecha), sheet inferior redondeado en `Login` y fondo con gradiente luminoso animado, ruido sutil tipo tela en la zona brillante y 4 huellitas completas sin recortar (respetando `Reduce Motion`). Botones temporales de acceso rápido (`Encargado` / `Admin`) protegidos bajo `__DEV__`.
- **Ergonomía *pulgar primero*:**
  - `Inicio`: grilla 2×2 centrada con `Vender` destacado arriba a la derecha (diseño anterior de botones apilados guardado bajo `const USE_GRID_ACTIONS = true`).
  - `Vender` y `Stock`: barra de búsqueda fija abajo sobre la barra de tabs (en `Stock`, acompañada de `Cargar lote` y `Nuevo producto`, mientras `Valorización FIFO` pasó arriba mostrando el total en pesos).
  - **Valorización FIFO total y desglose por bolsas:** en `valorizacion.tsx` se agregó la tarjeta resumen con la valorización FIFO total de la sucursal (`$`, kg totales y productos activos), y en `stock.tsx` cada producto suma el botón **Ver bolsas** (`BolsasFifoDialog.tsx`) para ver visualmente los lotes activos en orden FIFO (`Próximo en salir (FIFO)`), bolsas equivalentes y costo por bolsa/kg antes de un aumento.
  - `FadedScrollView`: difuminación inferior (`28px`) y rebote natural en listas de productos.
  - `ProductTitle`: peso de bolsa integrado inline al mismo tamaño tipográfico delante del nombre para evitar líneas partidas.
- **Diferenciación visual:** fondo oscuro Deep Teal para el "camino feliz" (`Login`, `Inicio`, `Vender`, `Ventas`) y fondo claro con gradiente y huellitas para gestiones administrativas (`Stock`, `Más`, `Valorización`, `Gastos`, `Reporte`, `Anotaciones`, `Ingresar lote`, `Detalle producto`).
- **Admin → Sucursales → Ver stock:** tarjetas blancas separadas por producto, buscador interno y modal **Editar producto** (nombre, marca, categoría, peso, precios, promoción y stock mínimo).

---

## 3. Qué revisar / considerar del lado de Valentín (Backend)

1. **Test para `PATCH /api/v1/productos/:idProducto`:**
   - Los 31 tests existentes en `services/api/tests/*.test.ts` pasan tras el cambio, pero todavía no hay un test unitario/integración específico para `PATCH /productos/:idProducto` (validación de rol `ENCARGADO -> 403`, aislamiento multi-tenant `404` y normalización de `marca`/`categoria`). Conviene sumarlo a `stock-lotes-precios.test.ts` si querés cobertura completa.
2. **Endpoints opcionales para el próximo sprint (no bloquean hoy):**
   - **Listado de ajustes/mermas (`GET /api/v1/sucursales/:idSucursal/ajustes`):** hoy `ajustes.routes.ts` solo expone `POST /ajustes` y `GET .../remanente-bolsa`. Los reportes del servidor (`/reportes/mensual` y `/admin/reportes/consolidado`) ya incluyen mermas históricas en el cálculo de rentabilidad, pero las pantallas de reporte del front todavía no consumen esos endpoints del servidor (usan el estado en memoria de `ventas`/`gastos`/`ajustes`). En el próximo sprint conviene conectar `reporte.tsx`, `reportes.tsx` y `resumen.tsx` directamente a `obtenerReporteMensual` y `obtenerReporteConsolidado` (ya preparados en `StoreContext.tsx`).
   - **Reactivación de productos dados de baja:** hoy `POST /sucursales/:id/stock/:idProducto/baja` solo desactiva (`activo: false`). Si queremos reactivar productos inactivos desde `producto/[id].tsx`, haría falta un `POST .../reactivar` o habilitar `activo` en `PATCH .../precios`.
   - **Nota de entorno local Windows:** en máquinas con MySQL local corriendo en el puerto `3306`, `docker-compose.yml` ya soporta `MYSQL_PORT=3307` vía `.env` (ignorado por Git).
