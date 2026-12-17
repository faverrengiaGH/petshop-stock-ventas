# Architecture Decision Records (ADRs)

## ADR-001: Multi-Tenant Model via `ORGANIZACION`
- **Context:** The project evolved from a single-store concept into a commercial product where the team provisions `Administrator` accounts for different pet shop clients.
- **Decision:** Introduce `ORGANIZACION` as the root isolation boundary. `SUCURSAL`, `USUARIO`, and `PRODUCTO` all belong to an `ORGANIZACION`. Branch name uniqueness is composite: `(id_organizacion, nombre)`.
- **Consequence:** Every backend query must filter by `id_organizacion` extracted from the authenticated JWT token.

## ADR-002: Normalizing Stock and Lots to Kilograms (`kg`) + "Bag Closure"
- **Context:** The same product is sold both as a closed bag and loose by kg, so a single base unit is required for accurate FIFO tracking.
- **Decision:** Add `peso_bolsa_kg` to `PRODUCTO` and normalize `LOTE` (`cantidad_ingresada_kg`, `cantidad_restante_kg`, `precio_compra_kg`) and `STOCK_SUCURSAL` (`cantidad_disponible_kg`) to kilograms. Introduce `AJUSTE_STOCK` to log physical bag closures (*Terminar bolsa*).
- **Consequence:** FIFO math stays consistent across bag and fractional sales, and weighing shrinkage is audited separately without distorting sales reports.

## ADR-003: Per-Branch Pricing and Commercial Settings
- **Context:** Different branches can maintain different retail prices and reorder thresholds for the same catalog product.
- **Decision:** Move `precio_venta_bolsa`, `precio_venta_kg`, `stock_minimo`, and `activo` from `PRODUCTO` to `STOCK_SUCURSAL`. Both the branch manager and administrator can update them.
- **Consequence:** `PRODUCTO` acts strictly as the shared catalog entry within an `ORGANIZACION`.

## ADR-004: Hybrid Synchronous + Apache Kafka Architecture
- **Context:** The system must guarantee strict transactional consistency at checkout while supporting continuous alerts and consolidated reporting across branches.
- **Decision:** Keep sales and stock intakes **synchronous** against MySQL (ACID + FIFO), and publish domain events to **Apache Kafka** (`venta.registrada`, `stock.ingresado`, `stock.ajustado`, `stock.bajo`, `precio.actualizado`, `gasto.registrado`) for background alerts and daily profitability metrics.
- **Consequence:** Prevents overselling from queue latency or concurrency while keeping the checkout response fast and decoupled from analytics.

## ADR-005: Hybrid App with React Native + Expo (Native + Web)
- **Context:** Both the counter app and the admin panel must run on mobile devices and desktop web browsers.
- **Decision:** Maintain a single frontend stack using **React Native + Expo** targeting Web (`react-native-web` / Expo Router) and native Android/iOS builds.
- **Consequence:** One frontend codebase and shared components, with adaptive layouts per role and viewport size.

## ADR-006: Living Knowledge Base in Git Instead of Static PDF RAG
- **Context:** The original academic PDF became outdated as architecture and domain rules evolved, while the team worked in parallel across frontend and backend.
- **Decision:** Maintain structured Markdown docs (`PRODUCT.md`, `DESIGN.md`, `docs/API_CONTRACT.md`, `docs/decisions.md`) versioned in Git as the single source of truth.
- **Consequence:** Every change to business rules or API contracts is reviewed alongside code via Pull Requests.

## ADR-007: JWT Security, FIFO Concurrency, `UTC-3` Timezone, and Kafka Idempotency
- **Context:** `services/api/` required immediate revocation of deactivated users/branches, temporary lockout (`RN-02-2`) without extra infrastructure, race-free FIFO consumption under concurrent checkouts, accurate monthly cutoffs for Argentina, and tolerance for Kafka *at-least-once* delivery.
- **Decision:**
  1. **Authentication:** password hashing via `node:crypto` (`scrypt` + `timingSafeEqual`), explicit `HS256` JWTs, `intentos_fallidos`/`bloqueado_hasta` stored in MySQL, and live active-status checks in `requireAuth`.
  2. **FIFO concurrency:** Prisma ACID transactions with `SELECT ... FOR UPDATE OF s` on `STOCK_SUCURSAL` (avoiding cross-branch locks on `PRODUCTO`) and `FOR UPDATE` on `LOTE` ordered by `id_producto ASC` and `(fecha_ingreso ASC, id_lote ASC)`, using exact `Prisma.Decimal` arithmetic.
  3. **Timezone:** day/month boundaries centralized in `src/lib/dates.ts` using fixed `UTC-3` (Argentina, no DST).
  4. **Idempotent Kafka alerts:** `ALERTA` table with unique `clave_unica` updated via `upsert` in the consumer after the MySQL ACID commit.
- **Trade-offs:** Zero native C++ dependencies and no extra Redis instance; overselling and deadlock prevention verified by automated tests against real MySQL and Kafka. Known trade-offs: `requireAuth` performs one lightweight primary-key lookup per request, and direct post-commit Kafka publishing prioritizes counter availability (documented to evolve into a *Transactional Outbox* before high-scale production).
