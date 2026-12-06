# Registro de Decisiones de Arquitectura (ADRs)

## ADR-001: Modelo Multi-Tenant por `ORGANIZACION`
- **Contexto:** El proyecto pasó de un planteo genérico a un producto comercializable donde los autores provisionan cuentas de `Administrador` para distintos clientes.
- **Decisión:** Introducir la entidad `ORGANIZACION` como raíz de aislamiento. `SUCURSAL`, `USUARIO` y `PRODUCTO` pertenecen a una `ORGANIZACION`. La unicidad de `SUCURSAL.nombre` pasa a ser compuesta: `(id_organizacion, nombre)`.
- **Consecuencia:** Toda consulta en el backend debe filtrar obligatoriamente por `id_organizacion` extraído del token JWT autenticado.

## ADR-002: Normalización de Stock y Lotes a Kilogramos (`kg`) + "Terminar Bolsa"
- **Contexto:** Un mismo producto se vende por bolsa cerrada y por kg suelto, pero el DER original no definía el peso de la bolsa ni la unidad base de `LOTE` y `STOCK_SUCURSAL`.
- **Decisión:** Agregar `peso_bolsa_kg` en `PRODUCTO` y normalizar `LOTE` (`cantidad_ingresada_kg`, `cantidad_restante_kg`, `precio_compra_kg`) y `STOCK_SUCURSAL` (`cantidad_disponible_kg`) a kilogramos. Incorporar la entidad `AJUSTE_STOCK` para registrar el cierre físico de bolsas ("Terminar bolsa").
- **Consecuencia:** Los cálculos FIFO son matemáticamente consistentes entre ventas por bolsa y fraccionadas, y las mermas por fraccionamiento quedan auditadas sin distorsionar los reportes de ventas.

## ADR-003: Precios y Configuración Comercial por Sucursal
- **Contexto:** Distintas sucursales pueden manejar precios y umbrales de reposición diferentes para un mismo producto del catálogo.
- **Decisión:** Mover `precio_venta_bolsa`, `precio_venta_kg`, `stock_minimo` y `activo` desde `PRODUCTO` hacia `STOCK_SUCURSAL`. Tanto el Encargado de la sucursal como el Administrador pueden editarlos.
- **Consecuencia:** `PRODUCTO` representa únicamente la ficha de catálogo compartida dentro de la `ORGANIZACION`.

## ADR-004: Arquitectura Híbrida Síncrona + Apache Kafka
- **Contexto:** Se requiere manejar eventos de stock de forma continua entre sucursales sin compartir inventario físico entre ellas, manteniendo consistencia transaccional en el punto de venta.
- **Decisión:** Mantener el flujo transaccional de ventas e ingresos **síncrono** contra MySQL (ACID + FIFO), y publicar eventos de dominio en **Apache Kafka** (`venta.registrada`, `stock.ingresado`, `stock.ajustado`, `stock.bajo`, `gasto.registrado`) para alimentar proyecciones de lectura del Administrador, alertas y auditoría continua.
- **Consecuencia:** Se evita vender stock inexistente por concurrencia o latencia de cola, a la vez que se desacopla la generación de alertas y reportes consolidados.

## ADR-005: App Híbrida con React Native + Expo (Nativo + Web)
- **Contexto:** Tanto la app operativa como el panel de administración deben funcionar en dispositivos móviles y en navegador web.
- **Decisión:** Mantener un único stack frontend con **React Native + Expo** habilitando salida Web (`react-native-web` / Expo Router) y compilación nativa Android/iOS.
- **Consecuencia:** Un solo repositorio frontend y componentes compartidos, con layouts adaptativos según rol y tamaño de pantalla.

## ADR-006: Base de Conocimiento Viva en Git en lugar de RAG Estático sobre PDF
- **Contexto:** El PDF original quedó desactualizado respecto a las nuevas definiciones de arquitectura y dominio, y el equipo trabaja dividido (Frontend / Backend).
- **Decisión:** Mantener documentación estructurada en Markdown (`PRODUCT.md`, `docs/PROYECTO_COMPLETO.md`, `docs/decisions.md`) versionada en Git como fuente única de verdad.
- **Consecuencia:** Cualquier cambio en reglas de negocio o contratos de API/eventos se versiona junto con el código mediante Pull Requests.

## ADR-007: Seguridad JWT, Concurrencia FIFO, Huso Horario `UTC-3` e Idempotencia Kafka en el Backend
- **Contexto:** Al implementar `services/api/` se debía garantizar revocación inmediata de usuarios/sucursales dados de baja (`CU-17`/`CU-19`), bloqueo temporal `RN-02-2` sin agregar infraestructura extra, consumo FIFO seguro bajo ventas simultáneas, cierres mensuales exactos para Argentina y tolerancia a reentregas *at-least-once* de Apache Kafka.
- **Decisión:**
  1. **Autenticación:** hash de contraseñas con `node:crypto` (`scrypt` + `timingSafeEqual`), JWT `HS256` explícito, `intentos_fallidos`/`bloqueado_hasta` en MySQL y verificación en vivo de cuenta/organización/sucursal activas en `requireAuth`.
  2. **Concurrencia FIFO:** transacciones ACID en Prisma con `SELECT ... FOR UPDATE OF s` sobre `STOCK_SUCURSAL` (sin bloquear `PRODUCTO` entre sucursales) y `FOR UPDATE` sobre `LOTE` ordenados por `id_producto ASC` y `(fecha_ingreso ASC, id_lote ASC)`, con aritmética exacta en `Prisma.Decimal`.
  3. **Huso horario:** cortes de día y mes centralizados en `src/lib/dates.ts` con desplazamiento fijo `UTC-3` (Argentina, sin horario de verano).
  4. **Alertas Kafka idempotentes:** tabla `ALERTA` con `clave_unica` (`UNIQUE`) actualizada mediante `upsert` desde el consumer (`STOCK_BAJO` y `RENTABILIDAD_NEGATIVA`), consumiendo los eventos tras el commit ACID de MySQL.
- **Consecuencias / Trade-offs:** Cero dependencias nativas C++ y sin Redis adicional; prevención verificada de sobreventa y *deadlocks* en 31 pruebas automatizadas contra MySQL y Kafka reales. Como trade-off conocido, `requireAuth` realiza 1 lectura liviana por clave primaria en cada petición y la publicación directa post-commit a Kafka prioriza disponibilidad del mostrador (documentado con `shortcut:` para evolucionar a patrón *Transactional Outbox* antes de producción).
