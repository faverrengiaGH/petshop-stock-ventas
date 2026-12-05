# Sistema de Gestión de Ventas y Stock — Pet Shops (Multi-sucursal)

Aplicación híbrida (**React Native + Expo + React Native Paper** para Android/iOS y Web) con backend centralizado (**Node.js + Express + Prisma + MySQL**) y mensajería orientada a eventos (**Apache Kafka**) para la gestión de ventas, stock fraccionado por kg, valorización FIFO y rentabilidad de cadenas de tiendas de alimentos para mascotas.

> **Autores:** Lasso Valentín (Backend) · Verrengia Fausto (Frontend & Diseño)  
> **Institución:** Instituto de Estudios Superiores de Santa Fe — Práctica Profesionalizante 2 (2026)

---

## Base de Conocimiento Viva (Single Source of Truth)

| Documento | Propósito |
| --- | --- |
| [`PRODUCT.md`](./PRODUCT.md) | Contexto del producto, modelo multi-cliente, roles y alcance MVP |
| [`DESIGN.md`](./DESIGN.md) | Paleta *Minimalist Elegance* + `#1985A1`, contraste WCAG 2.2 AA+ y escalado nativo de fuente |
| [`docs/PROYECTO_COMPLETO.md`](./docs/PROYECTO_COMPLETO.md) | Especificación completa (Etapas 1–4) + [PDF v2.0](./docs/PROYECTO_COMPLETO_V2.pdf) |
| [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md) | Contrato oficial de endpoints REST, errores y payloads entre Frontend y Backend |
| [`docs/WIREFRAMES.md`](./docs/WIREFRAMES.md) | Mapa de navegación + [Wireframes Visuales PDF](./docs/WIREFRAMES.pdf) / [HTML](./docs/WIREFRAMES.html) |
| [`docs/CAMBIOS_DESDE_PDF.md`](./docs/CAMBIOS_DESDE_PDF.md) | Detalle de cambios respecto al PDF original |
| [`docs/decisions.md`](./docs/decisions.md) | Registro de decisiones de arquitectura (`ADR-001` a `ADR-006`) |
| [`docs/GIT_WORKFLOW.md`](./docs/GIT_WORKFLOW.md) | Reglas de ramas, PRs y trabajo paralelo Frontend / Backend |

---

## Stack Tecnológico

| Capa | Tecnología |
| --- | --- |
| **Frontend (App + Panel Admin)** | React Native + Expo (Android/iOS nativo + Expo Web) + React Native Paper (MD3) |
| **Backend (API REST + Workers)** | Node.js + Express (TypeScript) |
| **ORM & Base de Datos** | Prisma ORM + MySQL Community (transacciones ACID) |
| **Mensajería / Eventos** | Apache Kafka (eventos de stock, ventas, alertas y consolidación) |
| **Autenticación** | JWT + hash seguro (provisionamiento sin auto-registro público) |

---

## Estado del Proyecto

- [x] Relevamiento, entrevista y análisis inicial (Etapa 1–4 PDF).
- [x] Revisión crítica: multi-cliente (`ORGANIZACION`), Kafka, stock en `kg`, *"Terminar bolsa"* (`CU-24`) y ventas por sucursal (`CU-25`).
- [x] Sistema de diseño (*Minimalist Elegance* + `#1985A1` flujo / `#EF8354` alertas) y wireframes visuales responsivos a fuente del dispositivo.
- [x] Contrato de API REST (`docs/API_CONTRACT.md`) y guía de flujo Git (`docs/GIT_WORKFLOW.md`).
- [x] App Híbrida + Panel Admin (`apps/mobile-web` en rama `feat/front-setup`, funcionando con mocks tipados).
- [ ] Scaffolding Backend: `docker-compose.yml` (MySQL + Kafka), `schema.prisma` y API REST (`services/api`).
- [ ] Integración Front ↔ Back (`USE_MOCKS = false`).
