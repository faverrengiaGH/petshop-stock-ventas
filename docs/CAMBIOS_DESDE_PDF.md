# Detalle de Cambios respecto al PDF Original (Etapas 1–4)

Este documento enumera todas las diferencias entre el planteo original del PDF (*Práctica Profesionalizante 2 — Etapas 1 a 4*) y la especificación actual acordada para el desarrollo.

---

## 1. Arquitectura y Stack Tecnológico

| Área | Planteo Original (PDF) | Planteo Actual | Motivo del Cambio |
| --- | --- | --- | --- |
| **Plataforma Frontend** | Exclusivamente aplicación móvil Android nativa (React Native + Expo). Panel web mencionado solo como opcional para reportes. | **App híbrida nativa/web** con **React Native + Expo** (Android/iOS + Expo Web). Tanto la operativa de sucursal como el panel de administración funcionan en nativo y web. | Permitir operar desde celular en el mostrador y desde PC/navegador en administración sin mantener dos codebases. |
| **Procesamiento y Eventos** | Arquitectura síncrona pura de 3 capas (REST → Express → Prisma → MySQL), sin colas ni mensajería. | **Arquitectura híbrida síncrona + Apache Kafka**. Las operaciones críticas (venta + FIFO) siguen siendo transaccionales en MySQL; los eventos de dominio se publican en Kafka. | Recomendación docente para manejar eventos de stock de forma continua entre sucursales, desacoplar alertas de stock bajo y alimentar vistas consolidadas del Administrador. |
| **Base de Conocimiento de Desarrollo** | Documento PDF estático por etapas. | **Base de conocimiento viva en Git** (archivos Markdown estructurados + ADRs) compartida entre Frontend y Backend. | Mantener las reglas de negocio y contratos sincronizados en tiempo real entre ambos desarrolladores. |

---

## 2. Modelo Comercial, Usuarios y Permisos

| Área | Planteo Original (PDF) | Planteo Actual |
| --- | --- | --- |
| **Aislamiento de Clientes (Multi-Tenant)** | No existía. Se asumía una sola cadena implícita y `SUCURSAL.nombre` era único globalmente. | Se incorpora la entidad **`ORGANIZACION`**. Cada cliente comercializado tiene sus propias sucursales, usuarios, catálogo de productos y movimientos aislados. |
| **Creación de Cuentas (`CU-01` vs `CU-13`)** | Ambigüedad: `CU-01` mostraba un flujo de auto-registro con botón *"Registrarse"*, aunque la descripción mencionaba al administrador. | **Se elimina el auto-registro (`CU-01`).** Los `ADMINISTRADORES` son provisionados exclusivamente por el equipo desarrollador al comercializar la app. Un `ADMINISTRADOR` **solo** puede crear cuentas de `ENCARGADO` (`CU-13`). |
| **Relación `USUARIO` ↔ `SUCURSAL`** | En la tabla `USUARIO`, `id_sucursal` figuraba como FK obligatoria para todos los usuarios, contradiciendo que el Admin gestiona múltiples sucursales. | `id_organizacion` es obligatorio para todo usuario. `id_sucursal` es **obligatorio para `ENCARGADO`** y **nulo (`NULL`) para `ADMINISTRADOR`**, ya que opera varias sucursales a su cargo. |
| **Permisos de Precios y Baja de Productos** | `CU-06` (Actualizar precio) y `CU-09` (Dar de baja producto) eran exclusivos del `ENCARGADO`. | Tanto el **`ENCARGADO`** (sobre su sucursal) como el **`ADMINISTRADOR`** (sobre cualquiera de sus sucursales) pueden editar precios y dar de baja/reactivar productos en la sucursal. |

---

## 3. Reglas de Negocio y Modelo de Datos (DER / 3FN)

| Área | Planteo Original (PDF) | Planteo Actual |
| --- | --- | --- |
| **Unidad de Stock y Lotes (`BOLSA` vs `KG`)** | `LOTE` y `STOCK_SUCURSAL` no especificaban unidad base. `PRODUCTO` no tenía el peso de la bolsa (aunque en pág. 4 se mencionaban bolsas de 3kg, 10kg, 20kg). Era imposible descontar `KG` sueltos de un lote ingresado por `BOLSA`. | **Normalización total a kilogramos (`kg`).** `PRODUCTO` incorpora `peso_bolsa_kg`. Todo `LOTE` (`cantidad_ingresada_kg`, `cantidad_restante_kg`, `precio_compra_kg`) y `STOCK_SUCURSAL` (`cantidad_disponible_kg`) se almacenan en `kg`. Al vender en formato `BOLSA`, se descuentan `cantidad * peso_bolsa_kg` kg. |
| **Cierre / Terminación de Bolsa ("Terminar bolsa")** | No existía. Las diferencias de gramos por pesaje manual quedaban como stock fantasma o obligaban a falsear ventas. | Se agrega el caso de uso **`CU-24 – Terminar bolsa (Ajuste de merma)`** y la tabla **`AJUSTE_STOCK`**. Permite saldar el remanente físico de una bolsa abierta como merma auditada sin alterar los tickets de venta. |
| **Precios y Umbrales por Sucursal** | `precio_venta_bolsa`, `precio_venta_kg`, `stock_minimo` y `activo` estaban en la tabla global `PRODUCTO`. | Se trasladan a **`STOCK_SUCURSAL`**. Cada sucursal tiene sus propios precios, su propio `stock_minimo` y su propio estado `activo`. `PRODUCTO` conserva solo los datos de catálogo de la `ORGANIZACION`. |
| **Validación de Precio Mínimo (`RN-06-2`)** | *"El precio de venta no puede ser menor al precio de compra del lote más reciente"* (ambiguo entre bolsa y kg). | Se valida por unidad equivalente en `kg`: `precio_venta_kg >= ultimo_lote.precio_compra_kg` y `(precio_venta_bolsa / peso_bolsa_kg) >= ultimo_lote.precio_compra_kg`. |
| **Carga de Stock Inicial (Día 1)** | No estaba resuelto (en entrevista pág. 13 se pedía iniciar sin facturas previas, pero `RN-04-2` exigía costo > 0). | Se adopta la **Opción A**: la tienda comienza a operar al inicio de un mes cargando su stock inicial como un `LOTE` marcado con `es_stock_inicial = true` y un `precio_compra_kg > 0` estimado/vigente para mantener la precisión FIFO. |
| **Trazabilidad en `DETALLE_VENTA`** | Guardaba `formato` y `cantidad` (en bolsas o kg), sin registrar cuántos `kg` reales se descontaron del stock. | Se agrega `kg_descontados` en `DETALLE_VENTA` para mantener trazabilidad directa con `CONSUMO_LOTE.cantidad_consumida_kg`. |

---

## 4. Casos de Uso Actualizados

- **Eliminado:** `CU-01 – Registrar cuenta` (reemplazado por provisionamiento interno de Administradores + `CU-13 – Registrar encargado`).
- **Agregado:** `CU-24 – Terminar bolsa / Registrar merma de stock`.
- **Modificados:**
  - `CU-03 – Registrar venta`: convierte `BOLSA` a `kg` usando `peso_bolsa_kg`, descuenta FIFO en `kg`, publica evento Kafka `venta.registrada` (y `stock.bajo` si cruza umbral), y habilita acceso directo a `CU-24`.
  - `CU-04 – Registrar ingreso de mercadería`: convierte bolsas ingresadas a `kg` y calcula `precio_compra_kg`; soporta `es_stock_inicial`; publica `stock.ingresado`.
  - `CU-06 – Actualizar precio de venta`: opera sobre `STOCK_SUCURSAL` (por sucursal) y habilita también al `ADMINISTRADOR`.
  - `CU-09 – Dar de baja un producto`: opera sobre `STOCK_SUCURSAL` (baja lógica en esa sucursal) y habilita también al `ADMINISTRADOR`.
  - `CU-12`, `CU-16`, `CU-17` (Sucursales) y `CU-13`, `CU-18`, `CU-19` (Encargados): acotados siempre a la `ORGANIZACION` del `ADMINISTRADOR` autenticado.
