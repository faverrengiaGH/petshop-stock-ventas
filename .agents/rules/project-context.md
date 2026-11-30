---
trigger: always_on
---

# Regla del Workspace — PetShop Gestión (v2.0)

Antes de proponer cambios de arquitectura, endpoints, esquema Prisma o pantallas:
1. Consultar `AGENTS.md` en la raíz del repositorio para respetar las invariantes multi-tenant (`ORGANIZACION`), normalización a `kg`, FIFO ACID, eventos Kafka y división Frontend/Backend.
2. Cualquier nuevo endpoint o cambio de payload debe reflejarse primero en `docs/API_CONTRACT.md`.
3. Mantener `apps/mobile-web/` (Fausto) y `services/api/` (Valentín) desacoplados según `docs/GIT_WORKFLOW.md`.
