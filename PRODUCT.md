# PRODUCT.md — Sistema de Gestión de Ventas y Stock (Pet Shops)

## 1. Visión del Producto
Sistema comercial SaaS multi-cliente para pequeñas y medianas cadenas de tiendas de alimentos para mascotas (2 a 10 sucursales por cliente) que venden tanto por **bolsa cerrada** como **fraccionado por kilogramo**. Reemplaza planillas y anotaciones manuales por un flujo ágil en tiempo real con trazabilidad exacta de costos mediante **FIFO**.

## 2. Modelo Multi-Cliente (Multi-Tenant)
- El software se comercializa a distintas cadenas de pet shops (`ORGANIZACION`).
- **Aislamiento estricto:** cada `ORGANIZACION` tiene sus propias `SUCURSALES`, `USUARIOS`, `PRODUCTOS` y movimientos. Ningún cliente puede ver ni operar sobre datos de otro.
- **Provisionamiento de Administradores:** las cuentas de `ADMINISTRADOR` son creadas exclusivamente por el equipo proveedor (Fausto y Valentín) al dar de alta un nuevo cliente. No existe pantalla de auto-registro público.

## 3. Roles y Alcance Operativo
| Rol | Alcance | Dispositivo principal |
| --- | --- | --- |
| **Administrador (Dueño/Cliente)** | Opera múltiples sucursales dentro de su `ORGANIZACION`. Crea/edita/da de baja sucursales y encargados. Edita precios/productos por sucursal. Consulta stock, valorización FIFO y reportes consolidados. | Web o Móvil (Expo) |
| **Encargado** | Opera exclusivamente dentro de la `SUCURSAL` a la que está asignado. Inicia en la pantalla `Inicio` (anotaciones visibles + accesos rápidos), registra y consulta ventas de su sucursal (bolsa o kg con redondeo y cierre de bolsa), crea productos con marcas/categorías normalizadas, ingresa lotes, edita precios y promociones (`%`) de su sucursal, gestiona gastos fijos, anotaciones y contactos. | Móvil Android/iOS o Web (Expo) |

## 4. Reglas Fundamentales del Dominio
1. **Stock unificado en kilogramos (`kg`):** todo lote y stock disponible se almacena en `kg`. Al vender una bolsa cerrada, se descuentan `peso_bolsa_kg` kg.
2. **Terminar bolsa (merma operativa):** ante diferencias físicas por fraccionamiento manual, el encargado puede ejecutar "Terminar bolsa" para saldar el remanente del lote activo como merma auditada (`AJUSTE_STOCK`), sin falsear el peso de una venta.
3. **Precios, promociones y stock mínimo por sucursal:** cada sucursal define sus propios precios de venta (bolsa y kg opcional para bolsas cerradas), porcentaje de promoción (`%`), umbral de stock mínimo y estado activo del producto (`STOCK_SUCURSAL`). En mostrador se puede redondear el precio de venta y la diferencia se contabiliza en el reporte mensual de descuentos/promociones.
4. **Inicio de mes / Stock inicial:** al comenzar a operar el sistema (idealmente al inicio de un mes), el stock existente se carga como un lote inicial con `precio_compra_unitario > 0` (costo estimado o de reposición vigente) para garantizar continuidad del cálculo FIFO.
5. **Sin transferencias directas entre sucursales:** cada sucursal gestiona su stock físico de manera independiente; la visibilidad entre sucursales es exclusiva del Administrador.

## 5. Fuera de Alcance (MVP)
- Facturación electrónica / integración con AFIP.
- Fidelización de clientes / cuentas corrientes.
- Gestión de proveedores, nóminas o e-commerce.
- Escaneo de códigos de barras e ingreso de ventas por voz.
