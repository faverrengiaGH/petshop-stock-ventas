# INSTITUTO DE ESTUDIOS SUPERIORES DE SANTA FE
## Técnico Superior en Desarrollo de Software — Práctica Profesionalizante 2

**Proyecto:** Sistema de Gestión de Ventas y Stock para Tienda de Alimentos para Mascotas  
**Autores:** Lasso Valentín, Verrengia Fausto  
**Año:** 2026 — **Versión 2.0 (Especificación Reconstruida)**

---

# ETAPA 1 — PLANTEAMIENTO DEL PROBLEMA

## 1. Identificación de la Organización
El presente proyecto no se encuentra vinculado a una empresa u organismo público en particular, sino que surge como respuesta a una necesidad real y frecuente en el sector del comercio minorista especializado en alimentos para mascotas (pet shops). Este tipo de negocio se caracteriza por manejar una amplia variedad de productos con diferentes formatos de venta —bolsa cerrada o fraccionada por kilogramo—, múltiples sucursales y una rotación constante de inventario.

El sistema está orientado a pequeñas y medianas cadenas de tiendas de alimentos para mascotas que buscan modernizar y automatizar sus procesos internos de venta y control de inventario. Se plantea como una solución **SaaS multi-cliente (`ORGANIZACION`)**, donde cada cadena cliente abarca entre **2 y 10 sucursales**, operando de forma híbrida tanto desde **dispositivos móviles** como desde **navegador web**.

## 2. Breve Resumen del Proyecto
Se propone el desarrollo de una **aplicación híbrida nativa/web** para la gestión integral de ventas y stock en sucursales de tiendas de alimentos para mascotas, junto con un panel de administración multi-sucursal. La solución reemplaza los métodos manuales o informales (planillas, anotaciones en papel, cálculos con calculadora) por un sistema ágil, centralizado y accesible desde teléfonos Android/iOS y PC/navegador web.

El sistema permitirá registrar ventas en tiempo real en formatos **bolsa cerrada** o **fraccionado por kg** (normalizando internamente todo el stock a kilogramos), gestionar el cierre físico de bolsas abiertas (*"Terminar bolsa"*), calcular automáticamente márgenes de ganancia mediante **valorización FIFO**, procesar eventos de stock de manera continua mediante **Apache Kafka** y generar reportes mensuales y consolidados para la toma de decisiones estratégicas.

## 3. Justificación

### 3.1 Definición del Problema
Según la clasificación de situaciones problemáticas, esta iniciativa se encasilla en una **necesidad de mejora de procesos existentes**. Los negocios del sector ya operan, pero lo hacen de manera ineficiente, con procesos manuales, propensos a errores y sin visibilidad centralizada del negocio. No se trata de una situación de crisis, sino de una oportunidad de optimización mediante la digitalización.

### 3.2 Tipo de Problema
El problema se clasifica como un problema operativo-administrativo con impacto directo en la rentabilidad del negocio. Esto se debe a que:
- La gestión manual del stock provoca pérdidas por discrepancias entre el inventario real y el registrado (especialmente al fraccionar bolsas por peso).
- La falta de control de precios y márgenes dificulta identificar productos rentables.
- La ausencia de reportes automáticos impide una toma de decisiones ágil y basada en datos.
- La gestión por sucursales de forma aislada genera inconsistencias y retrabajos para el dueño.

### 3.3 Deficiencias y Debilidades a Cubrir
- **Ausencia de un sistema digital de registro de ventas:** las operaciones se realizan a mano o con planillas genéricas, generando lentitud y errores de cálculo.
- **Falta de control de stock en tiempo real:** no existe visibilidad actualizada del inventario disponible en cada sucursal ni alertas de reposición.
- **Ausencia de cálculo automático de márgenes:** los dueños deben calcular manualmente la ganancia por producto ante cambios constantes de precios de compra.
- **Inexistencia de reportes de gestión:** no hay información consolidada sobre productos más vendidos, evolución de ventas ni comparativos entre sucursales.
- **Falta de sincronización de visibilidad entre sucursales:** cada local opera de manera independiente (sin transferencias físicas entre sí), pero el dueño carece de una visión unificada continua del negocio.

## 4. Objetivos

### 4.1 Objetivo General
Desarrollar una aplicación híbrida (móvil nativa y web) con backend centralizado y arquitectura orientada a eventos que permita a pequeñas y medianas cadenas de tiendas de alimentos para mascotas gestionar de forma ágil, precisa y en tiempo real sus operaciones de venta, control de inventario en kilogramos, precios por sucursal y análisis de rentabilidad.

### 4.2 Objetivos Específicos
- Implementar un módulo de registro de ventas rápido que soporte venta en bolsa cerrada y fraccionada por kilogramo, normalizando el descuento de stock a una única unidad base (`kg`) e incorporando el cierre de bolsa (*"Terminar bolsa"*) para saldar mermas reales.
- Desarrollar un sistema de gestión de stock por sucursal con actualización transaccional ante compras, ventas y ajustes, soportando carga de stock inicial al comienzo de un mes.
- Incorporar el cálculo automático del margen de ganancia y valorización de inventario mediante el método **FIFO** basado en lotes.
- Permitir la configuración independiente de precios de venta y umbrales de stock mínimo por sucursal, editable tanto por el Encargado como por el Administrador.
- Generar reportes mensuales por sucursal y reportes consolidados multi-sucursal para el Administrador.
- Procesar eventos de stock, ventas, ajustes y gastos de forma continua mediante **Apache Kafka** para mantener alertas y proyecciones actualizadas en toda la organización.

## 5. Beneficios Esperados

### 5.1 Beneficios Operativos
- Reducción significativa del tiempo dedicado al registro de ventas gracias a una interfaz ágil optimizada para móvil y web.
- Eliminación de errores humanos en el control de stock, conversión bolsa/kg y cálculo de márgenes.
- Acceso inmediato al estado del inventario de cada sucursal desde cualquier dispositivo autorizado.

### 5.2 Beneficios Estratégicos
- Disponibilidad de información actualizada para la toma de decisiones: qué productos reponer, cuáles son más rentables, cuándo realizar promociones sin vender por debajo del costo real.
- Visión unificada del negocio entre todas las sucursales de la cadena.
- Arquitectura multi-cliente escalable a nuevas cadenas y nuevas sucursales sin rediseño.

### 5.3 Beneficios para el Usuario Final
- Interfaz intuitiva y sin fricción que no requiere capacitación extensa para el personal de ventas.
- Accesibilidad multiplataforma (smartphone en mostrador y navegador web en administración).

## 6. Alcances del Proyecto

### 6.1 Lo que el Sistema Incluye
- **Aplicación híbrida nativa/web (Frontend)** con **React Native + Expo** para operación de ventas, stock, anotaciones, gastos fijos y panel de administración multi-sucursal.
- **Backend centralizado (Node.js + Express + Prisma + MySQL)** con aislamiento multi-cliente (`ORGANIZACION`) y autenticación JWT.
- **Bus de eventos (Apache Kafka)** para procesamiento continuo de eventos de ventas, ingresos, mermas, alertas de stock bajo y consolidación.
- **Módulo de administración y provisionamiento:** cuentas de `ADMINISTRADOR` creadas por el equipo proveedor al comercializar el servicio; gestión de `SUCURSALES` y cuentas de `ENCARGADO` por parte del `ADMINISTRADOR`.
- **Módulo de ventas:** registro en tiempo real con soporte para bolsa cerrada y fraccionado por kg, conversión automática a kg y extensión para *"Terminar bolsa"*.
- **Módulo de stock y precios:** catálogo por organización con `peso_bolsa_kg`, configuración de precios y stock mínimo por sucursal, registro de lotes (incluyendo lote de stock inicial al inicio del mes) y mermas (`AJUSTE_STOCK`).
- **Módulo de reportes:** resumen mensual por sucursal y vistas consolidadas de ventas, top 5 productos, gastos fijos y rentabilidad neta.

### 6.2 Lo que el Sistema NO Incluye (Fuera del Alcance)
- Integración con sistemas de facturación electrónica o AFIP.
- Gestión de clientes o programa de fidelización.
- Gestión de recursos humanos o nóminas.
- Integración con plataformas de e-commerce o ventas online.
- Módulo contable o financiero avanzado.
- Gestión de proveedores o vencimientos de mercadería.
- Escaneo de códigos de barras e ingreso de ventas por voz (evaluados en investigación, diferidos fuera del MVP).
- Transferencias directas de stock físico entre sucursales.

### 6.3 Restricciones Técnicas
- El desarrollo se realizará íntegramente en **TypeScript / JavaScript** (frontend y backend).
- La aplicación estará disponible de forma **híbrida para dispositivos móviles (Android/iOS) y Web** mediante Expo.
- El sistema requerirá conectividad a internet para operar contra el backend centralizado y sincronizar eventos entre sucursales.
- No existe auto-registro público de usuarios; todo acceso es provisionado.

## 7. Stack Tecnológico

### 7.1 Frontend — React Native + Expo (Nativo + Web)
React Native con Expo permite compilar aplicaciones móviles nativas (Android/iOS) y aplicación Web (`react-native-web` / Expo Router) desde un único código base en TypeScript/React, compartiendo componentes y contratos de API entre la app del encargado y el panel del administrador.

### 7.2 Backend — Node.js + Express
Node.js con Express expone la API REST sobre HTTPS, ejecuta las validaciones de negocio, aplica el aislamiento multi-cliente por `id_organizacion`, resuelve las transacciones FIFO sobre MySQL y produce eventos hacia Apache Kafka.

### 7.3 Mensajería y Eventos — Apache Kafka
Apache Kafka actúa como bus de eventos distribuido para manejar de forma continua los eventos de stock, ventas, ajustes de merma, alertas de stock bajo y recálculo de métricas consolidadas entre las sucursales de cada organización, utilizando `id_sucursal` como clave de partición.

### 7.4 Base de Datos — MySQL (edición Community) + Prisma ORM
MySQL garantiza consistencia transaccional ACID indispensable para descontar lotes FIFO y registrar ventas de forma atómica. Se integra mediante **Prisma ORM** para migraciones versionadas y consultas tipadas.

### 7.5 Resumen del Stack
- **Frontend (Híbrido Nativo + Web):** React Native + Expo (TypeScript)
- **Backend (API REST + Workers):** Node.js + Express (TypeScript)
- **Mensajería / Eventos:** Apache Kafka
- **Base de Datos:** MySQL Community + Prisma ORM

---

# ETAPA 2 — INVESTIGACIÓN

## 8. Investigación de Mercado

### App más popular – Stock e Inventario Simple
**Descripción:** Aplicación orientada a mantener el inventario al día en pequeños almacenes, tiendas o negocios comerciales, permitiendo exportar datos a Excel o Google Drive para reportes.

**Características generales:**
1. Fácil ingreso de datos, manual o importando Excel.
2. Manejo de imágenes por producto.
3. Organización en carpetas y grupos de forma ilimitada.
4. Escaneo de códigos de barra con la cámara del teléfono.
5. Seguimiento de clientes y proveedores.
6. Seguimiento de múltiples sucursales.
7. Notificación de cantidades mínimas en tiempo real.
8. Reportes de ingresos, márgenes y marcadores.
9. Seguimiento de ventas diarias por producto o cliente.
10. Exportación e importación de Excel.
11. Respaldo en Google Drive.

**Destacable:** La app se centra en productos por unidad y no resuelve la venta fraccionada por kilogramo ni la valorización FIFO por lotes. Además, los usuarios reportaron pérdida de acceso a sus cuentas por falta de soporte en suscripciones pagas.

## 9. Preguntas para Entrevistas (Abiertas)
Se diseñó un cuestionario abierto estructurado en 7 ejes:
- **9.1 Organización del Personal y Distribución de Tareas:** cantidad de personas, turnos, tareas habituales, decisiones compartidas.
- **9.2 Gestión de Ventas:** datos manejados, registro manual/digital, venta por peso/fracción, cálculo de precio final y ganancia, frecuencia de cambios de precio, errores comunes.
- **9.3 Manejo de Stock e Inventario:** datos numéricos, cálculo de stock disponible, frecuencia de inventario, mínimos de reposición, demoras, faltantes, conexión entre sucursales.
- **9.4 Compras e Ingreso de Mercadería:** registro de facturas/pagos, vencimientos, control de cantidades, cambios de precio de compra.
- **9.5 Gestión de Proveedores:** datos de contacto, múltiples proveedores, criterio de compra.
- **9.6 Herramientas Tecnológicas y Sistema Actual:** incomodidades, errores frecuentes, dispositivos disponibles, experiencia con apps previas.
- **9.7 Necesidades y Expectativas para la Nueva Aplicación:** funcionalidades básicas, automatizaciones, información prioritaria, claridad visual.

## 10. Entrevista Transcrita - Preguntas y Respuestas
- **Fecha:** 07-05-2026 | **Hora:** 20:00 | **Duración:** 00:45 hs
- **Responsable:** Fulano Pérez (nombre anonimizado) | **Cargo:** Encargado

### 10.1 Tema 1: Organización del Personal y Distribución de Tareas
1. **¿Cuántas personas trabajan en su tienda? ¿Tienen turnos fijos o rotativos?**  
   Trabajo normalmente yo solo, y son turnos fijos. Mañana y tarde, y normalmente solo.
2. **¿Qué tareas realiza habitualmente dentro del negocio?**  
   Manejo todo el negocio. Compras, ventas, atención al cliente, cobranza, costos, pagos de impuestos y pagos a proveedores. Todo pasa por mí.
3. **¿Hay alguna tarea específica de la que no se ocupe?**  
   No, en general hago todas las tareas, incluso las decisiones las tomo yo.
4. **¿Comparte tareas con alguien?**  
   Comparto tareas con el dueño del negocio. Semanalmente o cada quince días le paso datos sobre ventas, estadísticas y cómo viene funcionando el negocio.

### 10.2 Tema 2: Gestión de Ventas
5. **¿Qué datos maneja durante una venta?**  
   Primero priorizo mucho la atención al cliente. Después manejo los márgenes de ganancia y el precio final. Tomo el precio de compra con impuestos incluidos y le agrego un porcentaje.
6. **¿Cómo registra actualmente las ventas? ¿Manual, digital o ambas?**  
   Mayormente es manual. Algunas cosas las hago digitales, pero primero todo pasa manualmente y después traslado los datos a lo digital.
7. **¿Qué datos registra cuando hace la venta?**  
   Hago un total de venta. Después digitalmente discrimino qué producto vendí y separo automáticamente la ganancia.
8. **¿Cómo lleva el registro de los productos vendidos por peso o fracción?**  
   No lo estoy haciendo por kilo. Me manejo más por experiencia y estimación.
9. **¿Cómo calcula el precio final y la ganancia?**  
   Tengo definido un margen mínimo dependiendo del producto y la marca.
10. **¿Los precios cambian con frecuencia?**  
    Sí, cambian mucho y los proveedores suelen avisar con anticipación.
11. **¿Qué información necesita consultar rápidamente durante una venta?**  
    El costo de la mercadería.
12. **¿Qué problemas o errores suelen ocurrir durante el proceso de venta?**  
    Principalmente la desorganización.

### 10.3 Tema 3: Manejo de Stock e Inventario
13. **¿Qué datos numéricos maneja actualmente en su inventario?**  
    No manejo inventario formal, me manejo visualmente.
14. **¿Cómo calcula el stock disponible?**  
    Lo hago visualmente y revisando facturas.
15. **¿Cada cuánto tiempo realiza inventario?**  
    No tengo un control formal ni registros.
16. **¿Qué dificultades genera no tener un registro formal?**  
    Sería difícil capacitar a otra persona sin experiencia.
17. **¿Cuándo suele notar que debe reponer stock?**  
    Mirando directamente el stock disponible.
18. **¿Tiene un mínimo definido antes de reponer productos?**  
    Sí, según la experiencia de ventas semanales.
19. **¿Cuánto tiempo tarda en reponer productos?**  
    Entre uno y dos días normalmente.
20. **¿Qué problemas encuentra en el manejo del stock?**  
    El principal problema es quedarme sin mercadería.
21. **¿Alguna vez se olvidó de traer productos por pedido?**  
    Sí, me ha pasado.
22. **¿Cómo registra los pedidos especiales?**  
    Los anoto y luego me manejo mucho por memoria.
23. **¿Utiliza alertas de faltante de mercadería?**  
    No, porque no tengo ningún programa.
24. **¿Su stock tiene conexión con otra sucursal?**  
    Sí, retiro mercadería de la casa central y llevo anotaciones. *(Nota: en la arquitectura del sistema actual las sucursales operan con stock independiente sin transferencias directas entre sí).*

### 10.4 Tema 4: Compras e Ingreso de Mercadería
25. **¿Qué datos registra al ingresar mercadería nueva?**  
    Principalmente facturas y pagos.
26. **¿Qué información conserva sobre las compras?**  
    Facturas y control general de pagos mensuales.
27. **¿Cómo maneja el vencimiento de los productos?**  
    Los productos tienen vencimientos largos y las empresas avisan si son cortos.
28. **¿Cómo controla las cantidades recibidas?**  
    Contando la mercadería junto al distribuidor.
29. **¿Cómo registra cambios de precio?**  
    Anoto el precio viejo y el nuevo costo en un "machete".
30. **¿Cómo decide cuánto comprar?**  
    Me manejo por experiencia y ventas semanales.
31. **¿Qué dificultades surgen al ingresar productos nuevos?**  
    Ninguna importante.

### 10.5 Tema 5: Gestión de Proveedores
32. **¿Qué datos maneja de sus proveedores?** Teléfono, pagos y datos básicos.
33. **¿Cómo contacta a sus proveedores?** WhatsApp, llamadas y visitas.
34. **¿Maneja distintos proveedores para un mismo producto?** Sí, según precio, promociones y stock.
35. **¿Qué información necesita de los proveedores?** Principalmente los datos de contacto.

### 10.6 Tema 6: Herramientas Tecnológicas y Sistema Actual
36. **¿El sistema actual causa errores frecuentes?**  
    Sí, por errores de tipeo en calculadora que varían el resultado del mes. Comparo mes a mes y año a año (2025 cerrado, trabajando 2026) con compra, venta y gastos fijos.
37. **¿Qué dispositivos tecnológicos tiene a disposición en la tienda?**  
    Celular con app bancaria y sistema de facturación.
38. **¿Se acuerda del modelo del celular?**  
    Moderno, usado solo para trabajo y redes sociales.
39. **¿Cuáles dispositivos tecnológicos le resultan cómodos de usar?**  
    Una computadora y el celular, sincronizados entre sí.
40. **¿Utilizó previamente alguna app o página web para gestionar ventas o stock?**  
    Sí, probé varias pero eran muy complejas. Una que medianamente me gustó fue "Control de Stock".
41. **¿Qué aspectos negativos destacaban en estas aplicaciones?**  
    Eran muy engorrosas, pedían demasiados campos obligatorios y no dejaban empezar con un stock inicial sin cargar compras previas.
42. **¿Qué aspectos positivos puede destacar?**  
    Tener un buen control, aunque necesitaba algo más rápido y simple.

### 10.7 Tema 7: Necesidades y Expectativas para la Nueva Aplicación
43. **¿Qué no puede faltar en una nueva aplicación?**  
    La valorización de stock tomando diferentes precios de compra para calcular un valor relativo real del stock restante y poder hacer promociones sin perder plata.
44. **¿Entonces guardar diferentes ingresos del mismo producto?**  
    Claro, para saber cuánto vale realmente el stock al cerrar el mes y conocer la ganancia real por producto.
45. **¿Qué información considera más importante ver rápidamente?**  
    Alertas de stock bajo, recomendaciones de compra y avisos de facturas o impuestos a vencer.
46. **¿Qué funciones le ahorrarían más tiempo?**  
    Automatizar estadísticas y controles que hoy hace manualmente los domingos o a fin de mes.
47. **Sin considerar limitaciones tecnológicas, ¿qué sería ideal?**  
    Poder ingresar ventas por voz o micrófono *(evaluado, fuera del alcance MVP)*.
48. **¿Es importante la claridad visual y accesibilidad?**  
    Sí, tiene que ser muy claro y fácil de usar para cargar productos, precios y hacer ventas rápido.

### 10.8 Notas — Ejemplo Ilustrativo de Valorización FIFO
- **Compra de 30 bolsas:** `10 × $10 = $100`, `10 × $20 = $200`, `10 × $30 = $300`. Total = `$600`.
- **Venta de 6 bolsas:** Se descuentan del primer grupo (`$10`). Quedan `4 × $10 + 10 × $20 + 10 × $30 = $540`.
- **Stock Valorizado:** `$540 / 24 bolsas = $22.50` de costo real promedio por bolsa restante.

---

# ETAPA 3 — ESPECIFICACIÓN DE CASOS DE USO (ACTUALIZADA)

> **Nota sobre `CU-01`:** El caso de uso `CU-01 – Registrar cuenta` del planteo original queda **eliminado** como flujo de usuario final. No existe auto-registro público: las cuentas de `ADMINISTRADOR` son provisionadas por el equipo desarrollador al dar de alta una `ORGANIZACION`, y las cuentas de `ENCARGADO` se crean exclusivamente mediante `CU-13`.

## Diagrama de Casos de Uso (Reconstruido)

```mermaid
flowchart LR
    Prov["Equipo Proveedor"]
    Admin["Administrador"]
    Enc["Encargado"]

    subgraph Sistema["Sistema de Gestión de Ventas y Stock (Multi-Tenant)"]
        subgraph Auth["Autenticación"]
            CU02["CU-02 Iniciar sesión"]
            PROV["Provisionar Administrador"]
        end

        subgraph Adm["Administración (por Organización)"]
            CU12["CU-12 Registrar sucursal"]
            CU16["CU-16 Modificar sucursal"]
            CU17["CU-17 Dar de baja sucursal"]
            CU13["CU-13 Registrar encargado"]
            CU18["CU-18 Modificar encargado"]
            CU19["CU-19 Dar de baja encargado"]
        end

        subgraph Ventas["Ventas"]
            CU03["CU-03 Registrar venta (Bolsa / Kg)"]
        end

        subgraph Stock["Stock y Precios (por Sucursal, en Kg)"]
            CU05["CU-05 Consultar stock"]
            CU23["CU-23 Consultar producto"]
            CU04["CU-04 Registrar ingreso de mercadería"]
            CU24["CU-24 Terminar bolsa (Merma)"]
            CU06["CU-06 Actualizar precio de venta"]
            CU08["CU-08 Consultar valorización FIFO"]
            CU09["CU-09 Dar de baja producto en sucursal"]
        end

        subgraph Reportes["Reportes"]
            CU07["CU-07 Reporte mensual de sucursal"]
            CU14["CU-14 Reporte ventas consolidado"]
            CU20["CU-20 Top productos consolidado"]
            CU21["CU-21 Gastos fijos consolidado"]
            CU22["CU-22 Rentabilidad neta consolidada"]
        end

        subgraph Operacion["Gastos y Anotaciones"]
            CU11["CU-11 Registrar gasto fijo"]
            CU10["CU-10 Gestionar anotaciones"]
            CU15["CU-15 Ver anotaciones"]
        end
    end

    Prov --> PROV
    Admin --> CU02
    Enc --> CU02

    Admin --> CU12
    Admin --> CU16
    Admin --> CU17
    Admin --> CU13
    Admin --> CU18
    Admin --> CU19
    Admin --> CU14
    Admin --> CU20
    Admin --> CU21
    Admin --> CU22
    Admin --> CU05
    Admin --> CU23
    Admin --> CU04
    Admin --> CU06
    Admin --> CU08
    Admin --> CU09
    Admin --> CU24
    Admin --> CU07
    Admin --> CU11
    Admin --> CU10
    Admin --> CU15

    Enc --> CU03
    Enc --> CU05
    Enc --> CU23
    Enc --> CU04
    Enc --> CU24
    Enc --> CU06
    Enc --> CU08
    Enc --> CU09
    Enc --> CU07
    Enc --> CU11
    Enc --> CU10
    Enc --> CU15

    CU03 -.->|extend| CU24
    CU17 -.->|extend| CU19
    CU22 -.->|include| CU14
    CU22 -.->|include| CU21
```

## Especificación Detallada de Casos de Uso

### CU-02 – Iniciar sesión (v2.0)
- **Dependencias:** Cuenta provisionada por Equipo Proveedor (`ADMINISTRADOR`) o `CU-13` (`ENCARGADO`).
- **Precondición:** El usuario posee una cuenta activa y su `ORGANIZACION` (y `SUCURSAL`, si es `ENCARGADO`) se encuentra activa.
- **Descripción:** Permite al Encargado o Administrador autenticarse mediante email y contraseña.
- **Secuencia normal:** 1. Ingresa a inicio de sesión. 2. Sistema muestra formulario (`email`, `password`). 3. Completa y presiona 'Iniciar sesión'. 4. Sistema valida credenciales, estado activo de usuario/organización/sucursal y emite JWT con `id_usuario`, `rol`, `id_organizacion` e `id_sucursal`. 5. Redirige a la vista principal según rol.
- **Excepciones:** `4.E1` Credenciales incorrectas ('Email o contraseña incorrectos'). `4.E2` Campos vacíos. `4.E3` Cuenta, sucursal u organización inactiva.
- **Reglas de negocio:** `RN-02-1` Diferenciar acceso según rol (`ADMINISTRADOR` | `ENCARGADO`). `RN-02-2` Bloqueo temporal de 15 minutos tras 5 intentos fallidos.

### CU-03 – Registrar venta (v2.1)
- **Dependencias:** `CU-02`, `CU-05`.
- **Precondición:** El Encargado está autenticado en una sucursal activa con productos activos y stock > 0.
- **Descripción:** Registra una venta multi-ítem seleccionando productos, formato (`BOLSA` o `KG` si tiene precio fraccionado), cantidad (`KG` + `Gramos`), redondeo opcional de total (`subtotalManual`) y cierre opcional de bolsa abierta, descontando stock en `kg` mediante FIFO.
- **Secuencia normal:**
  1. Accede al módulo de ventas.
  2. Sistema lista productos activos de la sucursal (con etiqueta `En promoción (-X%)` si corresponde).
  3. Encargado selecciona producto, formato y cantidad; opcionalmente ajusta el total a cobrar (`subtotalManual`, ej. `$7.100` → `$7.000`) y/o activa el toggle **"Terminar bolsa"** (solo en formato `KG`).
  4. Sistema convierte a `kg_descontados`, calcula `descuento_promocion` (suma de promoción % y redondeo) y agrega al carrito.
  5. Encargado confirma la venta (`Confirmar venta` o `Vender y terminar bolsa`).
  6. Dentro de una transacción ACID en MySQL: valida stock, inserta `VENTA` y `DETALLE_VENTA`, consume lotes FIFO (`CONSUMO_LOTE`), descuenta merma en `AJUSTE_STOCK` si aplica y actualiza `STOCK_SUCURSAL`. Publica evento Kafka `venta.registrada` (y `stock.ajustado` / `stock.bajo`).
- **Excepciones:** `4.E1` `kg_descontados > cantidad_disponible_kg` ('Stock insuficiente'). `4.E2` Sin productos seleccionados. `4.E3` Cantidad en formato `BOLSA` no es entera positiva.
- **Reglas de negocio:** `RN-03-1` El stock se descuenta siempre en `kg` equivalentes al formato elegido. `RN-03-2` No se permite vender con stock en cero. `RN-03-3` El toggle `Terminar bolsa` solo aplica al formato `KG`.

### CU-04 – Registrar ingreso de mercadería (v2.0)
- **Dependencias:** `CU-02`, `CU-05`.
- **Precondición:** Encargado o Administrador autenticado. El producto existe en el catálogo de la `ORGANIZACION`.
- **Descripción:** Registra un lote de mercadería (o lote de stock inicial al comienzo de un mes), normalizando cantidad y costo a `kg`.
- **Secuencia normal:**
  1. Accede al módulo de stock → 'Registrar ingreso de mercadería' (seleccionando sucursal si es Administrador).
  2. Completa producto, cantidad (en bolsas o kg), costo de compra y marca opcional `es_stock_inicial`.
  3. Confirma el ingreso.
  4. Sistema convierte a `cantidad_ingresada_kg` y `precio_compra_kg`, inserta `LOTE`, incrementa `STOCK_SUCURSAL.cantidad_disponible_kg` y publica evento Kafka `stock.ingresado`.
- **Excepciones:** `4.E1` Campos vacíos o inválidos (`precio_compra_kg <= 0` o `cantidad <= 0`). `4.E2` Producto inexistente en la organización.
- **Reglas de negocio:** `RN-04-1` Cada lote guarda su `precio_compra_kg` para el cálculo FIFO. `RN-04-2` El costo de compra debe ser mayor a cero (incluyendo lotes iniciales al comienzo de mes).

### CU-05 – Consultar stock (v2.0)
- **Dependencias:** `CU-02`.
- **Precondición:** Encargado o Administrador autenticado.
- **Secuencia normal:** Lista los productos configurados en la sucursal (`STOCK_SUCURSAL`) con nombre, `peso_bolsa_kg`, `cantidad_disponible_kg`, equivalente aproximado en bolsas y estado (`normal` / `stock_bajo` / `inactivo`), con filtros por nombre o categoría.
- **Reglas de negocio:** `RN-05-1` Alerta visual cuando `cantidad_disponible_kg <= stock_minimo_kg`. `RN-05-2` El Encargado solo ve su sucursal; el Administrador elige cualquiera de las sucursales de su `ORGANIZACION`.

### CU-06 – Actualizar precio de venta y promoción (v2.1)
- **Dependencias:** `CU-02`, `CU-05`.
- **Precondición:** Encargado (su sucursal) o Administrador (sucursal seleccionada) autenticado.
- **Secuencia normal:** Selecciona producto de la sucursal, visualiza precios actuales (`precio_venta_bolsa`, `precio_venta_kg` opcional), ingresa nuevos valores y/o `promocion_porcentaje` (`0–99%`), previsualiza el margen resultante y confirma. Se actualiza `STOCK_SUCURSAL` y se publica `precio.actualizado` en Kafka.
- **Reglas de negocio:** `RN-06-1` Mostrar margen resultante antes de confirmar. `RN-06-2` El precio efectivo por kg (con promoción aplicada) no puede ser menor al `precio_compra_kg` del lote más reciente.

### CU-07 – Generar reporte mensual (v1.2)
- **Actor:** Encargado (su sucursal) o Administrador (sucursal seleccionada).
- **Secuencia normal:** Selecciona período (`AAAA-MM`, no futuro). Muestra total facturado, **total descontado por promociones y redondeos**, top 5 productos por cantidad y monto (con su descuento), ganancia bruta FIFO, mermas (`AJUSTE_STOCK`), gastos fijos y rentabilidad neta.

### CU-08 – Consultar valorización de stock (v2.0)
- **Actor:** Encargado o Administrador.
- **Secuencia normal:** Calcula por producto en la sucursal el costo promedio ponderado por `kg` y valor total del stock restante usando los lotes activos (`LOTE.cantidad_restante_kg > 0` en orden FIFO), permitiendo inspeccionar el detalle de lotes.

### CU-09 – Dar de baja un producto en sucursal (v2.0)
- **Actor:** Encargado (su sucursal) o Administrador (sucursal seleccionada).
- **Descripción:** Desactiva `STOCK_SUCURSAL.activo = false` para esa sucursal específica sin afectar otras sucursales ni el historial. Si tiene stock > 0, solicita confirmación explícita.

### CU-10 – Gestionar anotaciones, Contactos y CU-15 – Ver anotaciones (v1.2)
- **Actor:** Encargado o Administrador (por sucursal).
- **Descripción:** Crear, editar, eliminar y consultar notas de texto libre (1 a 2000 caracteres) visibles desde la pantalla de `Inicio`, además de un apartado de **Contactos** (`nombre`, `telefono`, `detalle`) para teléfonos útiles de la sucursal.

### CU-11 – Gestionar gastos fijos (v1.2)
- **Actor:** Encargado (su sucursal) o Administrador (sucursal seleccionada).
- **Descripción:** Registrar, editar y eliminar `GASTO_FIJO` (`descripcion`, `monto > 0`, `periodo AAAA-MM`) asociado a la sucursal y publicar `gasto.registrado` en Kafka.

### CU-12, CU-16, CU-17 – Gestión de Sucursales (v2.1)
- **Actor:** Administrador (exclusivo).
- **Descripción:** Registrar (`CU-12`), modificar (`CU-16`) y dar de baja lógica (`CU-17`) sucursales dentro de su `ORGANIZACION`.
- **Reglas de negocio:** El nombre de sucursal es único dentro de la misma `ORGANIZACION`. Al dar de baja una sucursal (`CU-17`), todos sus encargados quedan inactivos automáticamente (`RN-17-3`).

### CU-13, CU-18, CU-19 – Gestión de Encargados (v2.1)
- **Actor:** Administrador (exclusivo).
- **Descripción:** Registrar (`CU-13`), modificar (`CU-18`) y dar de baja lógica (`CU-19`) cuentas con rol `ENCARGADO` asignadas exactamente a una sucursal activa de su `ORGANIZACION`. Un Administrador nunca puede crear otros Administradores.

### CU-14, CU-20, CU-21, CU-22 – Reportes Consolidados (v1.1)
- **Actor:** Administrador (exclusivo, sobre todas las sucursales activas de su `ORGANIZACION`).
- **Incluye:** Ventas consolidadas por sucursal (`CU-14`), Top 5 productos consolidado con desglose (`CU-20`), Gastos fijos consolidados (`CU-21`) y Rentabilidad neta consolidada (`CU-22`: `ganancia FIFO - mermas - gastos fijos`, resaltando en alerta valores negativos).

### CU-23 – Consultar producto (v2.0)
- **Actor:** Encargado o Administrador.
- **Descripción:** Muestra el detalle del producto en la sucursal: nombre, marca, categoría, `peso_bolsa_kg`, `cantidad_disponible_kg`, precios vigentes, `precio_compra_kg` del último lote y margen FIFO calculado.

### CU-24 – Terminar bolsa / Registrar merma de stock (v1.0 — Nuevo)
- **Dependencias:** `CU-02`, `CU-05` (extensión opcional de `CU-03`).
- **Actor:** Encargado (su sucursal) o Administrador (sucursal seleccionada).
- **Precondición:** Existe al menos un lote activo con `cantidad_restante_kg > 0` para el producto en esa sucursal.
- **Descripción:** Permite saldar el remanente físico de una bolsa abierta que se agotó en mostrador por diferencias de pesaje manual, registrándolo como merma auditada sin alterar las ventas.
- **Secuencia normal:**
  1. El usuario selecciona el producto y elige la opción **'Terminar bolsa'** (o ajuste de merma).
  2. El sistema calcula el remanente sugerido del lote FIFO más antiguo (ej. resto fraccionado de la bolsa abierta `cantidad_restante_kg % peso_bolsa_kg`, o el total restante del lote si es menor a una bolsa) y solicita confirmación explícita.
  3. El usuario confirma (pudiendo ajustar el valor si corresponde, siempre `> 0` y `<= cantidad_restante_kg`).
  4. Dentro de una transacción ACID en MySQL: descuenta `cantidad_kg` del `LOTE` y de `STOCK_SUCURSAL.cantidad_disponible_kg`, e inserta un registro en `AJUSTE_STOCK` con `tipo = 'MERMA_CIERRE_BOLSA'`.
  5. Publica el evento Kafka `stock.ajustado` (y `stock.bajo` si cruza el umbral).
- **Excepciones:** `4.E1` El producto no tiene lotes activos con saldo > 0. `4.E2` El usuario cancela la confirmación.

### CU-25 – Consultar ventas de sucursal (v1.0 — Nuevo)
- **Dependencias:** `CU-02`, `CU-03`.
- **Actor:** Encargado (exclusivamente su propia sucursal) o Administrador (cualquier sucursal propia).
- **Precondición:** Usuario autenticado en una sucursal activa.
- **Descripción:** Permite consultar el listado cronológico de ventas registradas en la sucursal, filtrar por fecha o producto y ver el detalle de ítems (`formato`, `cantidad`, `kg_descontados`, `subtotal` y `total`).
- **Reglas de negocio:** `RN-25-1` El Encargado solo puede visualizar ventas pertenecientes a su `id_sucursal`; nunca las de otras sucursales. `RN-25-2` Las ventas se ordenan de la más reciente a la más antigua.

---

# ETAPA 4 — DISEÑO (RECONSTRUIDO)

## 1. Diagrama Entidad-Relación (DER)

```mermaid
erDiagram
    ORGANIZACION ||--o{ SUCURSAL : posee
    ORGANIZACION ||--o{ USUARIO : agrupa
    ORGANIZACION ||--o{ PRODUCTO : define

    SUCURSAL ||--o{ USUARIO : asigna_encargados
    SUCURSAL ||--o{ STOCK_SUCURSAL : gestiona
    SUCURSAL ||--o{ LOTE : recibe
    SUCURSAL ||--o{ VENTA : registra
    SUCURSAL ||--o{ AJUSTE_STOCK : registra
    SUCURSAL ||--o{ GASTO_FIJO : imputa
    SUCURSAL ||--o{ ANOTACION : contiene

    PRODUCTO ||--o{ STOCK_SUCURSAL : configura_en
    PRODUCTO ||--o{ LOTE : ingresa_como
    PRODUCTO ||--o{ DETALLE_VENTA : se_vende_en
    PRODUCTO ||--o{ AJUSTE_STOCK : se_ajusta_en

    USUARIO ||--o{ LOTE : carga
    USUARIO ||--o{ VENTA : realiza
    USUARIO ||--o{ AJUSTE_STOCK : ejecuta
    USUARIO ||--o{ ANOTACION : escribe

    VENTA ||--|{ DETALLE_VENTA : incluye
    DETALLE_VENTA ||--|{ CONSUMO_LOTE : consume
    LOTE ||--o{ CONSUMO_LOTE : abastece
    LOTE ||--o{ AJUSTE_STOCK : sufre_merma

    ORGANIZACION {
        int id_organizacion PK
        string nombre
        boolean activa
        datetime fecha_creacion
    }
    SUCURSAL {
        int id_sucursal PK
        int id_organizacion FK
        string nombre
        string direccion
        boolean activa
    }
    USUARIO {
        int id_usuario PK
        int id_organizacion FK
        int id_sucursal FK "NULL para ADMINISTRADOR"
        string nombre
        string email UK
        string password_hash
        enum rol "ENCARGADO | ADMINISTRADOR"
        boolean activo
    }
    PRODUCTO {
        int id_producto PK
        int id_organizacion FK
        string nombre
        string marca
        string categoria
        decimal peso_bolsa_kg
    }
    STOCK_SUCURSAL {
        int id_sucursal PK,FK
        int id_producto PK,FK
        decimal cantidad_disponible_kg
        decimal precio_venta_bolsa
        decimal precio_venta_kg
        decimal stock_minimo_kg
        boolean activo
    }
    LOTE {
        int id_lote PK
        int id_producto FK
        int id_sucursal FK
        int id_usuario FK
        decimal cantidad_ingresada_kg
        decimal cantidad_restante_kg
        decimal precio_compra_kg
        boolean es_stock_inicial
        date fecha_ingreso
    }
    VENTA {
        int id_venta PK
        int id_sucursal FK
        int id_usuario FK
        datetime fecha_hora
        decimal total
    }
    DETALLE_VENTA {
        int id_detalle PK
        int id_venta FK
        int id_producto FK
        enum formato "BOLSA | KG"
        decimal cantidad
        decimal kg_descontados
        decimal precio_aplicado
        decimal subtotal
    }
    CONSUMO_LOTE {
        int id_detalle PK,FK
        int id_lote PK,FK
        decimal cantidad_consumida_kg
        decimal costo_unitario_kg
    }
    AJUSTE_STOCK {
        int id_ajuste PK
        int id_sucursal FK
        int id_producto FK
        int id_lote FK
        int id_usuario FK
        enum tipo "MERMA_CIERRE_BOLSA | AJUSTE_MANUAL"
        decimal cantidad_kg
        string motivo
        datetime fecha_hora
    }
    GASTO_FIJO {
        int id_gasto PK
        int id_sucursal FK
        string descripcion
        decimal monto
        char periodo "AAAA-MM"
    }
    ANOTACION {
        int id_anotacion PK
        int id_sucursal FK
        int id_usuario FK
        text contenido
        datetime fecha_creacion
    }
```

## 2. Modelo Relacional (Tablas en 3FN)

| Tabla | Campos Principales (PK / FK / Atributos) | Reglas Clave |
| --- | --- | --- |
| `ORGANIZACION` | `id_organizacion` INT PK, `nombre` VARCHAR(100), `activa` BOOLEAN, `fecha_creacion` DATETIME | Raíz de aislamiento multi-cliente. |
| `SUCURSAL` | `id_sucursal` INT PK, `id_organizacion` INT FK, `nombre` VARCHAR(80), `direccion` VARCHAR(150), `activa` BOOLEAN | `UNIQUE(id_organizacion, nombre)`. |
| `USUARIO` | `id_usuario` INT PK, `id_organizacion` INT FK, `id_sucursal` INT FK NULL, `nombre` VARCHAR(100), `email` VARCHAR(120) UK, `password_hash` VARCHAR(255), `rol` ENUM('ENCARGADO','ADMINISTRADOR'), `activo` BOOLEAN | `id_sucursal` obligatorio si `ENCARGADO`; `NULL` si `ADMINISTRADOR`. |
| `PRODUCTO` | `id_producto` INT PK, `id_organizacion` INT FK, `nombre` VARCHAR(120), `marca` VARCHAR(60), `categoria` VARCHAR(60), `peso_bolsa_kg` DECIMAL(10,3) | Catálogo por organización; `peso_bolsa_kg > 0`. |
| `STOCK_SUCURSAL` | `id_sucursal` INT PK/FK, `id_producto` INT PK/FK, `cantidad_disponible_kg` DECIMAL(10,3), `precio_venta_bolsa` DECIMAL(10,2) NULL, `precio_venta_kg` DECIMAL(10,2) NULL, `promocion_porcentaje` DECIMAL(5,2) NULL, `stock_minimo_kg` DECIMAL(10,3), `activo` BOOLEAN | Precios, promoción (`%`), umbral y estado propios de cada sucursal. |
| `LOTE` | `id_lote` INT PK, `id_producto` INT FK, `id_sucursal` INT FK, `id_usuario` INT FK, `cantidad_ingresada_kg` DECIMAL(10,3), `cantidad_restante_kg` DECIMAL(10,3), `precio_compra_kg` DECIMAL(10,2), `es_stock_inicial` BOOLEAN, `fecha_ingreso` DATE | Base FIFO en `kg`. `precio_compra_kg > 0`. |
| `VENTA` | `id_venta` INT PK, `id_sucursal` INT FK, `id_usuario` INT FK, `fecha_hora` DATETIME, `total` DECIMAL(10,2) | Cabecera de operación de venta. |
| `DETALLE_VENTA` | `id_detalle` INT PK, `id_venta` INT FK, `id_producto` INT FK, `formato` ENUM('BOLSA','KG'), `cantidad` DECIMAL(10,3), `kg_descontados` DECIMAL(10,3), `precio_aplicado` DECIMAL(10,2), `descuento_promocion` DECIMAL(10,2), `subtotal` DECIMAL(10,2) | `kg_descontados` vincula con `kg`; `descuento_promocion` registra promos y redondeos. |
| `CONSUMO_LOTE` | `id_detalle` INT PK/FK, `id_lote` INT PK/FK, `cantidad_consumida_kg` DECIMAL(10,3), `costo_unitario_kg` DECIMAL(10,2) | Copia histórica del costo FIFO consumido. |
| `AJUSTE_STOCK` | `id_ajuste` INT PK, `id_sucursal` INT FK, `id_producto` INT FK, `id_lote` INT FK, `id_usuario` INT FK, `tipo` ENUM('MERMA_CIERRE_BOLSA','AJUSTE_MANUAL'), `cantidad_kg` DECIMAL(10,3), `motivo` VARCHAR(255), `fecha_hora` DATETIME | Auditoría de cierre físico de bolsas ("Terminar bolsa"). |
| `GASTO_FIJO` | `id_gasto` INT PK, `id_sucursal` INT FK, `descripcion` VARCHAR(150), `monto` DECIMAL(10,2), `periodo` CHAR(7) | Formato `AAAA-MM`. |
| `ANOTACION` | `id_anotacion` INT PK, `id_sucursal` INT FK, `id_usuario` INT FK, `contenido` TEXT, `fecha_creacion` DATETIME | 1 a 2000 caracteres. |
| `CONTACTO_SUCURSAL` | `id_contacto` INT PK, `id_sucursal` INT FK, `nombre` VARCHAR(100), `telefono` VARCHAR(40), `detalle` VARCHAR(150) NULL | Agenda rápida de teléfonos útiles por sucursal. |

## 3. Base de Datos y Particularidades Técnicas
- **Motor:** MySQL Community Edition accedido mediante **Prisma ORM**.
- **Transacciones ACID:** `CU-03` (venta), `CU-04` (ingreso de lote) y `CU-24` (terminar bolsa) se ejecutan en transacciones atómicas en MySQL antes de emitir eventos a Kafka.
- **Índices recomendados:** `USUARIO.email` (único), `(SUCURSAL.id_organizacion, SUCURSAL.nombre)` (único), `VENTA.fecha_hora`, `LOTE(id_sucursal, id_producto, fecha_ingreso)` para acelerar FIFO, y `id_organizacion` / `id_sucursal` en todas las tablas consultadas por contexto.

## 4. Arquitectura de Hardware y Despliegue

| Componente | Especificación Mínima | Función |
| --- | --- | --- |
| **Dispositivo Móvil (POS / Admin)** | Smartphone Android 10+ o iOS, 3 GB RAM, WiFi/4G | Ejecuta la app nativa React Native + Expo. |
| **Navegador Web (Admin / Encargado)** | PC o notebook con navegador moderno (Chrome, Edge, Firefox) | Ejecuta la versión Expo Web (panel multi-sucursal o POS). |
| **Servidor de Aplicación + Consumers** | Instancia Cloud (Railway, Render, AWS) — 2 vCPU, 2 GB RAM | API REST Express + Workers consumidores de Kafka. |
| **Broker de Mensajería** | Apache Kafka (KRaft) / Redpanda administrado o contenedor | Bus de eventos por dominio particionado por `id_sucursal`. |
| **Base de Datos** | Instancia MySQL gestionada con backups diarios | Almacena datos transaccionales multi-tenant. |

## 5. Arquitectura de Software y Eventos Kafka

### 5.1 Diagrama de Capas

```mermaid
flowchart TD
    subgraph Clientes["Capa de Presentación (React Native + Expo)"]
        Mob["App Nativa Android / iOS (Encargado / Admin)"]
        Web["Expo Web (Panel Admin / Encargado)"]
    end

    subgraph Backend["Backend Centralizado (Node.js + Express)"]
        API["API REST + Auth JWT + Multi-Tenant Guard"]
        Core["Servicios Transaccionales (Ventas FIFO, Lotes, Ajustes, Precios)"]
        Prod["Kafka Producer"]
        Cons["Kafka Consumers (Alertas, Proyecciones Admin, Auditoría)"]
    end

    subgraph Infra["Datos y Mensajería"]
        MySQL[("MySQL Community (Prisma ORM)")]
        Kafka[["Apache Kafka (Topics por Dominio)"]]
    end

    Mob -->|HTTPS / REST| API
    Web -->|HTTPS / REST| API
    API --> Core
    Core -->|Transacción ACID| MySQL
    Core -->|Publica Evento| Prod
    Prod --> Kafka
    Kafka --> Cons
    Cons -->|Actualiza Alertas / Métricas| MySQL
```

### 5.2 Flujo Síncrono (ACID) + Asíncrono (Kafka)

```mermaid
sequenceDiagram
    actor E as Encargado (Expo App)
    participant API as Backend Express
    participant DB as MySQL (Prisma)
    participant K as Apache Kafka
    participant C as Consumer Alertas/Reportes

    E->>API: POST /ventas (producto, formato, cantidad)
    API->>DB: BEGIN TRANSACTION
    API->>DB: Validar stock_disponible_kg >= kg_descontados
    API->>DB: Descontar LOTE (FIFO) + crear CONSUMO_LOTE + VENTA
    DB-->>API: COMMIT OK
    API-->>E: 201 Created (venta confirmada)
    API-)K: Publicar "venta.registrada" (key: id_sucursal)
    K-)C: Consumir "venta.registrada"
    alt stock_disponible_kg <= stock_minimo_kg
        C-)K: Publicar "stock.bajo"
        C->>DB: Registrar alerta activa para Sucursal y Admin
    end
```

### 5.3 Contrato de Topics Kafka

Todos los eventos incluyen `eventId` (UUID), `timestamp` (ISO-8601), `idOrganizacion` e `idSucursal` (usado como **partition key**):

| Topic | Evento Disparador | Responsabilidad de Consumidores |
| --- | --- | --- |
| `venta.registrada` | Confirmación de `CU-03` | Evaluar umbral de stock bajo; actualizar proyecciones de ventas por sucursal. |
| `stock.ingresado` | Confirmación de `CU-04` | Resolver alertas activas de stock bajo; registrar historial de costos. |
| `stock.ajustado` | Confirmación de `CU-24` | Registrar merma en reportes de rentabilidad real; evaluar umbral de stock bajo. |
| `stock.bajo` | `cantidad_disponible_kg <= stock_minimo_kg` | Generar notificación visible para Encargado y Administrador. |
| `precio.actualizado` | Confirmación de `CU-06` | Auditoría histórica de cambios de precio por sucursal. |
| `gasto.registrado` | Confirmación de `CU-11` | Recalcular rentabilidad neta consolidada del período. |
