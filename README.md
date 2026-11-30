# Sistema de Gestión de Ventas y Stock — Pet Shops (Multi-sucursal)

Aplicación híbrida (**React Native + Expo** para Android/iOS y Web) con backend centralizado (**Node.js + Express + Prisma + MySQL**) y mensajería orientada a eventos (**Apache Kafka**) para la gestión de ventas, stock fraccionado por kg, valorización FIFO y rentabilidad de cadenas de tiendas de alimentos para mascotas.

> **Autores:** Lasso Valentín (Backend) · Verrengia Fausto (Frontend)  
> **Institución:** Instituto de Estudios Superiores de Santa Fe — Práctica Profesionalizante 2 (2026)

---

## Base de Conocimiento Viva (Single Source of Truth)

Este repositorio funciona como fuente única de verdad compartida entre Frontend y Backend:

- [`PRODUCT.md`](./PRODUCT.md) — Contexto del producto, roles, modelo multi-cliente y alcance.
- [`DESIGN.md`](./DESIGN.md) — Lineamientos visuales, accesibilidad y arquitectura de UI (Expo Native + Web).
- [`docs/PROYECTO_COMPLETO.md`](./docs/PROYECTO_COMPLETO.md) — Especificación técnica completa actualizada (Casos de Uso, Reglas de Negocio, DER, Modelo Relacional, Arquitectura y Eventos Kafka).
- [`docs/CAMBIOS_DESDE_PDF.md`](./docs/CAMBIOS_DESDE_PDF.md) — Detalle punto por punto de todo lo que cambió respecto al documento PDF original.
- [`docs/decisions.md`](./docs/decisions.md) — Registro de decisiones de arquitectura (ADRs).

---

## Stack Tecnológico

| Capa | Tecnología |
| --- | --- |
| **Frontend (App + Panel Admin)** | React Native + Expo (Android/iOS nativo + Expo Web) |
| **Backend (API REST)** | Node.js + Express (TypeScript) |
| **ORM & Base de Datos** | Prisma ORM + MySQL Community (transacciones ACID) |
| **Mensajería / Eventos** | Apache Kafka (eventos de stock, ventas, alertas y consolidación) |
| **Autenticación** | JWT + bcrypt/argon2 (cuentas provisionadas sin auto-registro) |

---

## Estructura Planificada del Monorepo

```text
petshop-stock-ventas/
├── PRODUCT.md
├── DESIGN.md
├── README.md
├── docs/
│   ├── PROYECTO_COMPLETO.md
│   ├── CAMBIOS_DESDE_PDF.md
│   └── decisions.md
├── apps/
│   └── mobile-web/          # React Native + Expo (Encargado + Panel Admin)
└── services/
    └── api/                 # Node.js + Express + Prisma + Kafka Producers/Consumers
```

---

## Estado Actual

- [x] Relevamiento, entrevista y análisis inicial (Etapa 1–4 PDF).
- [x] Revisión crítica, definición de arquitectura multi-cliente, Kafka, stock en kg y cierre de bolsa.
- [x] Inicialización de repositorio Git y base de conocimiento viva.
- [ ] Setup de `docker-compose.yml` (MySQL + Kafka) y esquema Prisma.
- [ ] Implementación de API REST + Eventos Kafka (Backend).
- [ ] Implementación de App Híbrida + Panel Admin (Frontend).
