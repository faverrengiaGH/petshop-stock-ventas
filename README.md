**English** | [Español](./README.es.md)

# PetShop Gestión

**[Live Demo (Vercel, in-memory mock data)](https://petshop-gestion-sf.vercel.app/)** — no login credentials required; use the quick-access `Encargado` or `Admin` buttons.

Multi-branch point-of-sale and inventory management system built for pet food stores that buy stock in closed bags (with costs shifting due to inflation) and sell both whole bags and loose fractions by kilogram or grams.

It replaces paper logs and manual spreadsheets with a fast counter workflow on mobile and consolidated administration on desktop, using **FIFO** lot-based inventory tracking, shrinkage handling, and immutable audit trails for every critical operation.

> **Notes on this repository:**
> - This is the **public demo repository** maintained for portfolio and technical review. It uses fictional data and quick-access demo buttons. After validating the system with the client, ongoing commercial development moved to a separate private repository.
> - **UI language:** the application interface itself is in **Spanish**, as it was built for a real pet shop in Argentina.

---

## Origin and Problem

This project started from a real request by a pet shop manager who could not find an off-the-shelf tool that matched how his store actually operated. He tracked daily activity with pen and paper, which cost time during every stock audit, reduced accuracy when weighing loose fractions, and left the business without reliable statistics.

From discovery and a client interview, five core requirements shaped both the architecture and the interface:

- **FIFO inventory valuation:** record every stock intake as an independent lot and always deduct from the oldest bags first to compute the true cost of each sale.
- **Accessibility:** clear, readable UI on both mobile (one-handed, thumb-first layout at the counter) and desktop.
- **Counter speed:** respond immediately on checkout by offloading alerts and secondary metrics to background processing.
- **Multi-branch management:** separated roles, consolidated reports, and branch-to-branch transfers without distorting costs.
- **Flexible sales:** sell the same product by closed bag, kilograms/grams, or cash amount, with rounding, discounts, and audited edits/voids.

---

## Try the System

### Option 1: Live demo (no setup)

Open **[petshop-gestion-sf.vercel.app](https://petshop-gestion-sf.vercel.app/)** and click **Encargado** or **Admin** on the login screen.

- Runs the compiled Expo Web frontend in **in-memory mock mode** (no backend or database required).
- Changes are local to your browser session and reset on reload.

### Option 2: Full stack with Docker (real database & Kafka)

Requires **Docker Desktop** running. Spins up MySQL 8.4, Apache Kafka 3.9 (KRaft), the REST API, database migrations, the demo seed, and the web app served by Nginx with a single command:

```bash
docker compose -f docker-compose.demo.yml up -d --build
```

Once running (first startup takes roughly 1 minute):

- **Web app:** `http://localhost:8081`
- **REST API:** `http://localhost:3000/api/v1` (`GET /health` for readiness)

To stop and remove the containers:

```bash
docker compose -f docker-compose.demo.yml down
```

### Option 3: Frontend-only in mock mode locally (no Docker)

To explore the UI and flows locally with in-memory mock data (requires **Node.js 20+**):

```bash
cd apps/mobile-web
npm install
EXPO_PUBLIC_USE_MOCKS=true EXPO_PUBLIC_SHOW_DEMO_BUTTONS=true npm run web
```

*(On Windows PowerShell, set `$env:EXPO_PUBLIC_USE_MOCKS="true"` and `$env:EXPO_PUBLIC_SHOW_DEMO_BUTTONS="true"` before `npm run web`.)*

### Option 4: Deploy your own static preview on Vercel

[`apps/mobile-web/vercel.json`](./apps/mobile-web/vercel.json) is preconfigured to export Expo Web in in-memory mock mode (`EXPO_PUBLIC_USE_MOCKS=true`, `EXPO_PUBLIC_SHOW_DEMO_BUTTONS=true`) with SPA rewrites and security headers. Import the repository into Vercel and set **Root Directory** to `apps/mobile-web` (no extra environment variables required).

### Demo Accounts

The login screen includes **quick-access demo buttons** (`Encargado` and `Admin`). You can also sign in manually (password `password123` for all demo accounts):

| Role | Email | Name | Scope |
| :--- | :--- | :--- | :--- |
| `ADMINISTRADOR` | `admin@tienda.com` | Fausto Verrengia | All branches |
| `ENCARGADO` | `encargado@tienda.com` | Fulano Pérez | Sucursal Centro |
| `ENCARGADO` | `norte@tienda.com` | Sofía Martínez | Sucursal Norte |

---

## Screenshots

### Mobile view (counter, "thumb-first" layout)

| Login | Home (Notes and 2×2 action grid) | Suppliers (Call & WhatsApp) |
| :---: | :---: | :---: |
| ![Mobile login](./docs/screenshots/login-mobile.png) | ![Mobile home](./docs/screenshots/inicio-mobile.png) | ![Mobile suppliers](./docs/screenshots/proveedores-mobile.png) |

### Desktop view (web storefront and admin panel)

**Point of sale (`Vender`)**  
![Desktop POS](./docs/screenshots/vender-desktop.png)

**Stock and FIFO lots (`Ver bolsas` with direct per-lot adjustment)**  
![Desktop FIFO stock](./docs/screenshots/stock-fifo-desktop.png)

**Consolidated reports and branch breakdown (Admin)**  
![Desktop admin reports](./docs/screenshots/admin-reportes-desktop.png)

---

## Key Features

- **Flexible sales with automatic FIFO:** sell by closed bag, kilograms/grams, or amount, with payment method selection (cash, transfer, debit, or credit). Automatically deducts from the oldest active lots and records the exact cost of each consumed lot.
- **Bag closure and shrinkage:** the *Terminar bolsa* option during checkout clears any remaining virtual discrepancy when a physical bag runs empty, logging an audited shrinkage adjustment within the same transaction without distorting sales figures.
- **Lot-level stock and expirations:** total FIFO valuation, per-price bag breakdown (*Ver bolsas*), physical stock adjustments per lot, and automatic alerts for low stock or lots nearing expiration.
- **Sale editing and voiding:** both require a mandatory reason and are written to an audit log. Voiding a sale restores the exact kilograms back to the original FIFO lots.
- **Branch-to-branch transfers:** move stock from the admin panel by bags or kilograms, deducting FIFO at the source branch and preserving the original cost at the destination.
- **Direct supplier contact:** per-branch directory with one-tap call (`tel:`) and WhatsApp (`wa.me`) actions, including automatic normalization for local Argentine phone numbers.
- **Price history and reporting:** tracks price increases/decreases, fixed expenses, admin-to-branch notes, and real net profitability (consolidated or per branch).

---

## Architecture

![System architecture](./docs/screenshots/arquitectura.png)

The system follows a classic three-layer architecture paired with asynchronous event messaging:

1. **Presentation (`apps/mobile-web`):** single codebase in React Native + Expo. Adapts to mobile (bottom navigation and one-handed controls) and desktop (left sidebar and storefront-style cards). In the Docker demo, Nginx serves the compiled web SPA while the mobile app talks directly to the API.
2. **Business logic (`services/api`):** modular monolith in Node.js + Express 5 with JWT authentication, `scrypt` password hashing, multi-tenant isolation, and Zod payload validation.
3. **Data and events:** MySQL 8.4 (InnoDB) via Prisma ORM using ACID transactions and row-level locking (`SELECT ... FOR UPDATE`) to prevent concurrent overselling. After a sale commits, `venta.registrada` is published to Apache Kafka so a background consumer updates daily metrics and raises low-stock alerts without blocking the counter.

---

## Security and Roles (B2B Model)

- **Two roles with multi-tenant isolation:** `ADMINISTRADOR` has access to all branches within their organization (reports, transfers, price changes, notes, and global audit logs); `ENCARGADO` is strictly scoped to their assigned branch.
- **No public self-signup:** administrator accounts are provisioned by the team (currently via scripts), and each admin manages their own branch managers. This shrinks the attack surface, prevents automated spam accounts, and ensures guided onboarding for real stores.
- **Traceability:** passwords hashed with `scrypt`, JWT-signed sessions, Zod input validation, and Helmet HTTP headers. Sensitive operations (sale edits/voids, stock adjustments, transfers, and price changes) are recorded immutably.

*(The private commercial repository adds an internal Super-Admin panel for guided organization onboarding, assisted password recovery, and account pause/reactivation.)*

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend (mobile & web) | React Native, Expo, Expo Router, React Native Paper |
| Language | TypeScript (frontend and backend) |
| Backend / API | Node.js, Express 5, Zod |
| Database & ORM | MySQL 8.4 (InnoDB), Prisma ORM |
| Security | JWT, `scrypt`, Helmet, multi-tenant isolation |
| Async messaging | Apache Kafka 3.9 (KRaft), KafkaJS |
| Containers & web serving | Docker, Docker Compose, Nginx |

---

## Methodology and Documentation

Documentation was not written at the end as a formality; it acted as a **living source of truth** to coordinate parallel frontend and backend work through GitHub branches and Pull Requests:

1. **Wireframes before code:** screens were designed from documented use cases to align flows before implementation.
2. **Shared contracts:** [`PRODUCT.md`](./docs/en/PRODUCT.md), [`DESIGN.md`](./docs/en/DESIGN.md), [`API_CONTRACT.md`](./docs/en/API_CONTRACT.md), and architecture decision records ([`decisions.md`](./docs/en/decisions.md)) let both tracks move forward without guessing payloads or duplicating rules.
3. **Iterative loop with live context:** at the end of each iteration (build, test, refine), internal docs, `AGENTS.md` rules, and a short sync brief were updated to keep both the repository and AI-assisted development agents (Google Antigravity) aligned, cutting down integration bugs.
4. **Continuous verification:** while AI assisted with proposals and reviews, every business rule, FIFO calculation, and design choice was verified with `tsc --noEmit`, 36 automated backend tests (8 suites), and end-to-end checks in a real browser.

---

## Local Development and Tests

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

Automated tests (36 tests across 8 suites) and type-checking:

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

To run on a physical phone with **Expo Go**, use `npx expo start --lan --port 8082` with `EXPO_PUBLIC_API_URL=http://<YOUR_LOCAL_IP>:3000/api/v1`.

---

## Technical Documentation

| Document (English) | Document (Spanish) | Contents |
| :--- | :--- | :--- |
| [`docs/en/PRODUCT.md`](./docs/en/PRODUCT.md) | [`PRODUCT.md`](./PRODUCT.md) | Product context, roles, domain rules, and scope |
| [`docs/en/DESIGN.md`](./docs/en/DESIGN.md) | [`DESIGN.md`](./DESIGN.md) | Design system, palette, contrast, and typography |
| [`docs/en/API_CONTRACT.md`](./docs/en/API_CONTRACT.md) | [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md) | REST endpoints, payloads, and error codes |
| [`docs/en/decisions.md`](./docs/en/decisions.md) | [`docs/decisions.md`](./docs/decisions.md) | Architecture Decision Records (ADRs) |
| [`docs/en/GIT_WORKFLOW.md`](./docs/en/GIT_WORKFLOW.md) | [`docs/GIT_WORKFLOW.md`](./docs/GIT_WORKFLOW.md) | Branching, commits, and parallel workflow |
| — | [`docs/PROYECTO_COMPLETO.md`](./docs/PROYECTO_COMPLETO.md) | Full academic specification and interview (ES) |
| — | [`docs/WIREFRAMES.md`](./docs/WIREFRAMES.md) | Navigation map and wireframes (ES) |

---

## Authors

- **Fausto Verrengia** — Frontend & Design
- **Valentín Lasso** — Backend & Database

All technical, architectural, and product decisions were made jointly; splitting implementation by area was strictly for organization and parallel workflow.

Built for *Práctica Profesionalizante 2* — Instituto de Estudios Superiores de Santa Fe (2026).
