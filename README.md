**Español** | [English](./README.en.md)

# PetShop Gestión

**[Demo en vivo (Vercel, datos en memoria)](https://petshop-gestion-sf.vercel.app/)** — no hace falta crear cuenta; usá los botones rápidos `Encargado` o `Admin`.

Sistema multi-sucursal de ventas y stock pensado para tiendas de alimentos para mascotas que compran mercadería en bolsas cerradas (con costos que varían por inflación) y la venden tanto cerrada como fraccionada por kilo o gramos.

Reemplaza el registro manual en papel o planillas por un flujo ágil en mostrador (móvil) y control administrativo en escritorio (web), con descuento de inventario por lotes **FIFO**, manejo de mermas y auditoría de cada operación crítica.

> **Nota sobre este repositorio:** esta es la **versión demo pública** destinada a portfolio y evaluación técnica. Incluye datos ficticios y accesos rápidos de prueba. Tras validar el sistema con el cliente, el desarrollo comercial continúa en un repositorio privado separado.

---

## Origen y problema

El proyecto nació a partir de un pedido real: el encargado de una tienda de mascotas no encontraba en el mercado una aplicación adaptada a su forma de trabajo. Llevaba el control diario con papel y lapicera, lo que le hacía perder tiempo en cada auditoría de stock, precisión al fraccionar bolsas y visibilidad sobre estadísticas útiles del negocio.

A partir del relevamiento y la entrevista con el cliente se definieron cinco requisitos centrales que guiaron tanto la arquitectura como la interfaz:

- **Valorización de stock FIFO:** registrar cada ingreso como un lote independiente y descontar siempre de las bolsas más viejas para conocer el costo real de cada venta.
- **Accesibilidad:** interfaz clara y legible tanto en celular (uso con una sola mano en mostrador) como en computadora de escritorio.
- **Agilidad en mostrador:** responder al instante al cobrar, delegando alertas y cálculos secundarios a procesos en segundo plano.
- **Manejo entre sucursales:** roles separados, reportes consolidados y transferencias de mercadería sin distorsionar costos.
- **Flexibilidad al vender:** permitir vender un mismo producto por bolsa cerrada, por kilo/gramos o por importe, además de admitir redondeos, promociones y correcciones auditadas.

---

## Probar el sistema

### Opción 1: Demo en vivo (sin instalar nada)

Abrí **[petshop-gestion-sf.vercel.app](https://petshop-gestion-sf.vercel.app/)** y tocá **Encargado** o **Admin** en la pantalla de ingreso.

- Corre el frontend Expo Web compilado en **modo mock en memoria** (sin backend ni base de datos).
- Los cambios son locales a tu sesión y se reinician al recargar la página.

### Opción 2: Stack completo con Docker (base real y Kafka)

Requiere **Docker Desktop** activo. Levanta MySQL 8.4, Apache Kafka 3.9 (KRaft), la API REST, las migraciones, el seed de datos de prueba y la aplicación web en Nginx con un solo comando:

```bash
docker compose -f docker-compose.demo.yml up -d --build
```

Una vez iniciado (la primera vez tarda alrededor de 1 minuto):

- **Aplicación web:** `http://localhost:8081`
- **API REST:** `http://localhost:3000/api/v1` (`GET /health` para verificar estado)

Para detener y eliminar los contenedores:

```bash
docker compose -f docker-compose.demo.yml down
```

### Opción 3: Solo frontend en modo demo local (sin Docker)

Si solo querés revisar la interfaz y los flujos con datos locales en memoria (requiere **Node.js 20+**):

```bash
cd apps/mobile-web
npm install
```

En Windows PowerShell:

```powershell
$env:EXPO_PUBLIC_USE_MOCKS="true"
$env:EXPO_PUBLIC_SHOW_DEMO_BUTTONS="true"
npm run web
```

En macOS / Linux:

```bash
EXPO_PUBLIC_USE_MOCKS=true EXPO_PUBLIC_SHOW_DEMO_BUTTONS=true npm run web
```

### Opción 4: Desplegar tu propia preview estática en Vercel

[`apps/mobile-web/vercel.json`](./apps/mobile-web/vercel.json) ya está configurado para compilar Expo Web en modo mock (`EXPO_PUBLIC_USE_MOCKS=true`, `EXPO_PUBLIC_SHOW_DEMO_BUTTONS=true`), con rewrites SPA y cabeceras de seguridad. Importá el repositorio en Vercel y configurá **Root Directory** en `apps/mobile-web` (sin variables extra).

### Cuentas de prueba

La pantalla de ingreso incluye **botones de acceso rápido** (`Encargado` y `Admin`). También podés iniciar sesión manualmente (contraseña `password123` para todas las cuentas de demo):

| Rol | Email | Nombre | Alcance |
| :--- | :--- | :--- | :--- |
| `ADMINISTRADOR` | `admin@tienda.com` | Fausto Verrengia | Todas las sucursales |
| `ENCARGADO` | `encargado@tienda.com` | Fulano Pérez | Sucursal Centro |
| `ENCARGADO` | `norte@tienda.com` | Sofía Martínez | Sucursal Norte |

---

## Capturas de pantalla

### Vista móvil (mostrador, diseño "pulgar primero")

| Login | Inicio (Anotaciones y grilla 2×2) | Proveedores (Llamar y WhatsApp) |
| :---: | :---: | :---: |
| ![Login móvil](./docs/screenshots/login-mobile.png) | ![Inicio móvil](./docs/screenshots/inicio-mobile.png) | ![Proveedores móvil](./docs/screenshots/proveedores-mobile.png) |

### Vista escritorio (tienda web y panel de administración)

**Punto de venta (Vender)**  
![Vender escritorio](./docs/screenshots/vender-desktop.png)

**Stock y lotes FIFO (`Ver bolsas` con ajuste directo por lote)**  
![Stock FIFO escritorio](./docs/screenshots/stock-fifo-desktop.png)

**Reportes consolidados y desglose por sucursal (Administrador)**  
![Reportes escritorio](./docs/screenshots/admin-reportes-desktop.png)

---

## Funcionalidades principales

- **Ventas flexibles con FIFO automático:** venta por bolsa cerrada, kilos/gramos o importe, con selección de método de pago (Efectivo, Transferencia, Débito o Crédito). Descuenta primero de los lotes más antiguos y guarda el costo exacto de cada lote consumido.
- **Cierre de bolsa y mermas:** opción *Terminar bolsa* durante la venta para registrar en la misma transacción el remanente virtual sobrante al vaciar una bolsa abierta, sin distorsionar ventas ni márgenes.
- **Stock por lotes y vencimientos:** visualización de valorización FIFO total, detalle de bolsas restantes por precio (*Ver bolsas*), ajuste de stock físico por lote y alertas automáticas de stock bajo o lotes próximos a vencer.
- **Edición y anulación de ventas:** ambas acciones exigen un motivo obligatorio y quedan registradas en auditoría. Al anular una venta, los kilos se devuelven a los mismos lotes FIFO originales.
- **Transferencias entre sucursales:** envío de mercadería desde el panel de administrador por bolsas o por kilos, descontando FIFO en origen y conservando el costo original en destino.
- **Contacto directo a proveedores:** agenda por sucursal con botones para iniciar llamada (`tel:`) o abrir WhatsApp (`wa.me`) con normalización automática de números locales.
- **Historial de precios y reportes:** registro de aumentos/bajas de precios, carga de gastos fijos, anotaciones internas del administrador hacia cada sucursal y cálculo de rentabilidad neta real (consolidado o por sucursal).

---

## Arquitectura

![Arquitectura del sistema](./docs/screenshots/arquitectura.png)

El sistema está organizado en tres capas clásicas más mensajería asíncrona:

1. **Presentación (`apps/mobile-web`):** una sola base de código en React Native + Expo. Se adapta a móvil (navegación inferior y controles alcanzables con una mano) y a escritorio (barra lateral y tarjetas tipo tienda). En la demo Docker, Nginx sirve la SPA web y la app móvil consume la API directamente.
2. **Lógica de negocio (`services/api`):** monolito modular en Node.js + Express 5 con autenticación JWT, hash de contraseñas con `scrypt`, aislamiento multi-tenant y validación de payloads con Zod.
3. **Datos y eventos:** MySQL 8.4 (InnoDB) vía Prisma ORM con transacciones ACID y bloqueo pesimista (`SELECT ... FOR UPDATE`) para evitar sobreventas concurrentes. Al confirmar una venta, se publica `venta.registrada` en Apache Kafka para que un consumidor en segundo plano actualice métricas diarias y genere alertas de stock bajo sin frenar la caja.

---

## Seguridad y roles (modelo B2B)

- **Dos roles con aislamiento multi-tenant:** `ADMINISTRADOR` accede a todas las sucursales de su organización (reportes, transferencias, cambios de precios, anotaciones y auditoría global); `ENCARGADO` opera únicamente su sucursal asignada.
- **Sin auto-registro público:** las cuentas de administrador las provisiona el equipo técnico (en esta etapa mediante scripts) y cada administrador da de alta a sus propios encargados. Esto reduce la superficie de ataque, evita cuentas automáticas y asegura un onboarding acompañado para cada comercio.
- **Trazabilidad:** contraseñas hasheadas con `scrypt`, sesiones firmadas con JWT, validación de entradas con Zod y cabeceras HTTP con Helmet. Las operaciones sensibles (edición/anulación de ventas, ajustes de stock, transferencias y cambios de precio) quedan registradas de forma inmutable.

*(En el repositorio privado comercial se incorpora además un panel interno de Super-Admin para alta guiada de organizaciones, recuperación asistida de acceso y pausa/reactivación de cuentas.)*

---

## Stack tecnológico

| Capa | Tecnología |
| :--- | :--- |
| Frontend (móvil y web) | React Native, Expo, Expo Router, React Native Paper |
| Lenguaje | TypeScript (frontend y backend) |
| Backend / API | Node.js, Express 5, Zod |
| Base de datos y ORM | MySQL 8.4 (InnoDB), Prisma ORM |
| Seguridad | JWT, `scrypt`, Helmet, aislamiento multi-tenant |
| Mensajería asíncrona | Apache Kafka 3.9 (KRaft), KafkaJS |
| Contenedores y servido web | Docker, Docker Compose, Nginx |

---

## Metodología y uso de la documentación

La documentación no se escribió al final como entrega formal, sino que funcionó como **base viva de coordinación** durante todo el desarrollo, dividiendo el trabajo en paralelo entre frontend y backend mediante ramas y Pull Requests en GitHub:

1. **Wireframes antes del código:** las pantallas se diseñaron a partir de los casos de uso relevados para alinear flujos antes de implementar.
2. **Contratos compartidos:** [`PRODUCT.md`](./PRODUCT.md), [`DESIGN.md`](./DESIGN.md), [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md) y los registros de decisión ([`docs/decisions.md`](./docs/decisions.md)) permitieron avanzar en ambos frentes sin suponer payloads ni duplicar reglas.
3. **Ciclo iterativo con contexto actualizado:** al cierre de cada iteración (implementación, pruebas y ajuste) se actualizaba la documentación interna, las reglas de `AGENTS.md` y un brief corto de cambios para mantener sincronizado el contexto del proyecto y los agentes de desarrollo asistido (Google Antigravity), evitando errores de integración.
4. **Verificación continua:** la IA propuso implementaciones y revisiones, pero cada regla de negocio, cálculo FIFO y decisión de diseño se validó con `tsc --noEmit`, 36 tests automatizados de backend (8 suites) y pruebas end-to-end en navegador real.

---

## Desarrollo local y pruebas

### Backend (`services/api`)

```bash
docker compose up -d
cd services/api
npm install
cp .env.example .env
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Pruebas automatizadas (36 tests en 8 suites) y chequeo de tipos:

```bash
npm run typecheck
npm test
```

### Frontend (`apps/mobile-web`)

```bash
cd apps/mobile-web
npm install
npm run typecheck
npm run web
```

Para ejecutarlo en un celular físico con **Expo Go**, usar `npx expo start --lan --port 8082` definiendo `EXPO_PUBLIC_API_URL=http://<TU_IP_LOCAL>:3000/api/v1`.

---

## Documentación técnica

| Archivo | Contenido |
| :--- | :--- |
| [`PRODUCT.md`](./PRODUCT.md) | Contexto del producto, roles, reglas de negocio y alcance |
| [`DESIGN.md`](./DESIGN.md) | Sistema de diseño, paleta, contraste y tipografía |
| [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md) | Endpoints REST, payloads y códigos de error |
| [`docs/decisions.md`](./docs/decisions.md) | Registro de decisiones de arquitectura (ADRs) |
| [`docs/PROYECTO_COMPLETO.md`](./docs/PROYECTO_COMPLETO.md) | Especificación funcional completa y relevamiento |
| [`docs/WIREFRAMES.md`](./docs/WIREFRAMES.md) | Mapa de navegación y wireframes de pantallas |

---

## Autores

- **Fausto Verrengia** — Frontend y Diseño
- **Valentín Lasso** — Backend y Base de Datos

Las decisiones técnicas, de arquitectura y de producto fueron tomadas en conjunto; la división por áreas respondió únicamente a una cuestión de organización y flujo de trabajo en paralelo.

Proyecto desarrollado para Práctica Profesionalizante 2 — Instituto de Estudios Superiores de Santa Fe (2026).
