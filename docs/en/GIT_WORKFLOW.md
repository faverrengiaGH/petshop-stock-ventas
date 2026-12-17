# Collaborative Git Workflow Guide

Workflow agreed between **Fausto (Frontend / Design)** and **Valentín (Backend)**. Technical and architectural decisions were made jointly; folder ownership was split strictly for parallel workflow efficiency.

---

## 1. Monorepo Folder Ownership

| Path | Primary owner | Contents |
| --- | --- | --- |
| `apps/mobile-web/` | Fausto | React Native + Expo app (Native + Web) + React Native Paper |
| `services/api/` | Valentín | Express backend + Prisma ORM + MySQL + Kafka producers/consumers |
| `docs/` | Both *(via PR)* | Domain rules, API contract, wireframes, and ADRs |
| `docker-compose.yml` | Valentín *(maintain)* / Both *(run)* | Local MySQL + Apache Kafka containers |

---

## 2. Branching and Commit Rules
1. **Never push directly to `main`** during active feature work.
2. Always cut a short-lived branch from an up-to-date `main`:
   - Frontend: `feat/front-pos`, `feat/front-stock`, `a11y/font-scaling`
   - Backend: `feat/back-auth`, `feat/back-ventas-fifo`, `feat/back-kafka`
   - Docs/contracts: `docs/api-contract-update`
3. Use **Conventional Commits**:
   - `feat:` new feature
   - `fix:` bug fix
   - `a11y:` accessibility / font scaling improvements
   - `tokens:` color palette or design token updates
   - `docs:` documentation and contracts
   - `sec:` security / validation / headers
4. **Pull Requests:** any change to `docs/API_CONTRACT.md` or `schema.prisma` requires review from the other teammate before merging to `main`.

---

## 3. Working in Parallel Without Blocking
- **Frontend:** use the JSON shapes defined in [`API_CONTRACT.md`](./API_CONTRACT.md) to build typed mocks while backend endpoints are in progress.
- **Backend:** match exact field names, error codes, and validations documented in [`API_CONTRACT.md`](./API_CONTRACT.md).
