# Guía de Trabajo Colaborativo en Git

Flujo de trabajo acordado entre **Fausto (Frontend / Diseño)** y **Valentín (Backend)**.

---

## 1. Propiedad de Carpetas en el Monorepo

| Ruta | Responsable principal | Qué contiene |
| --- | --- | --- |
| `apps/mobile-web/` | Fausto | App React Native + Expo (Nativo + Web) + React Native Paper |
| `services/api/` | Valentín | Backend Express + Prisma ORM + MySQL + Producers/Consumers Kafka |
| `docs/` | Ambos *(cambios por PR)* | Reglas de negocio, contrato de API, wireframes y ADRs |
| `docker-compose.yml` | Valentín *(mantener)* / Ambos *(ejecutar)* | Contenedores locales de MySQL + Apache Kafka |

---

## 2. Reglas de Ramas y Commits
1. **No pushear directo a `main`** una vez iniciado el desarrollo de código.
2. Crear siempre una rama corta desde `main` actualizada:
   - Frontend: `feat/front-pos`, `feat/front-stock`, `a11y/font-scaling`
   - Backend: `feat/back-auth`, `feat/back-ventas-fifo`, `feat/back-kafka`
   - Documentación/contratos: `docs/api-contract-update`
3. Usar **Conventional Commits**:
   - `feat:` nueva funcionalidad
   - `fix:` corrección de bug
   - `a11y:` mejoras de accesibilidad / escalado de fuente
   - `tokens:` cambios en paleta o tokens visuales
   - `docs:` documentación y contratos
   - `sec:` seguridad / validaciones / headers
4. **Pull Requests:** todo cambio en `docs/API_CONTRACT.md` o `schema.prisma` requiere revisión del otro integrante antes de hacer merge a `main`.

---

## 3. Cómo Trabajar en Paralelo sin Bloquearse
- **Frontend:** usar los JSON definidos en [`API_CONTRACT.md`](./API_CONTRACT.md) para construir mocks tipados mientras se implementan los endpoints reales.
- **Backend:** respetar exactamente los nombres de campos, códigos de error y validaciones de [`API_CONTRACT.md`](./API_CONTRACT.md).
- **Regenerar PDFs tras actualizar documentación:**
```powershell
python scripts/build_docs_pdf.py
```
