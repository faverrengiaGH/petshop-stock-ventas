# DESIGN.md — Sistema Visual ("Minimalist Elegance" + Flujo `#1985A1` sobre React Native Paper)

## 1. Plataforma y Sistema de Componentes
- **Framework:** React Native + Expo (Android/iOS nativo + Expo Web).
- **Sistema de Componentes:** **React Native Paper (Material Design 3)** configurado con tema personalizado de alta legibilidad, bordes `1px`, radio `6px`, cero emojis y números tabulares (`tabular-nums`).

## 2. Separación Semántica de Colores (WCAG 2.2 AA+)
Regla estricta: **el naranja (`#EF8354`) se reserva exclusivamente para alertas, stock bajo y mermas**. Toda acción que continúa el flujo normal (confirmar venta, guardar, navegación activa) utiliza **celeste petróleo (`#1985A1`)** y sus tonos intermedios.

| Token | Hex | Rol | Contraste verificado |
| --- | --- | --- | --- |
| `color.flow.cerulean` | `#1985A1` | Acento de flujo normal, bordes activos y botones primarios (`>= 14pt bold`) | `4.25:1` con `#FFFFFF` (AA texto grande/bold) |
| `color.flow.ceruleanDark` | `#136A82` | Texto/ícono activo sobre fondos claros y botones primarios de texto estándar | `5.9:1` con `#FFFFFF` / `5.5:1` sobre `#EAF5F8` |
| `color.flow.ceruleanTint` | `#EAF5F8` | Fondo de pestaña activa y selección en barra lateral | — |
| `color.brand.jetBlack` | `#2D3142` | Texto principal, encabezados, barra lateral base | `12.8:1` sobre `#FFFFFF` |
| `color.brand.blueSlate` | `#4F5D75` | Texto secundario, etiquetas y acciones secundarias | `6.7:1` sobre `#FFFFFF` |
| `color.brand.silver` | `#BFC0C0` | Base neutra metálica para bordes y estados deshabilitados | — |
| `color.bg.canvas` | `#F4F5F7` | Fondo general (intermedio entre `#FFFFFF` y `#BFC0C0`) | — |
| `color.bg.surface` | `#FFFFFF` | Tarjetas, formularios, modales y barra inferior | — |
| `color.border.subtle` | `#D5D7DA` | Bordes de tarjetas y divisores (`1px`) | — |
| `color.border.strong` | `#7A8291` | Contorno de inputs y controles | `>= 3.8:1` sobre `#FFFFFF` |
| `color.alert.coral` | `#EF8354` | **Solo alertas:** borde de stock bajo, confirmación de merma | — |
| `color.alert.coralText` | `#9E3B14` | **Solo alertas:** texto/ícono de stock bajo y "Terminar bolsa" | `6.1:1` sobre `#FDF2EC` |
| `color.alert.coralTint` | `#FDF2EC` | **Solo alertas:** fondo suave de alerta o diálogo de merma (sin rojos duros) | — |
| `color.status.positive` | `#1F6E58` | Estado normal / rentabilidad positiva | `5.9:1` sobre `#EEF7F4` |
| `color.status.positiveTint` | `#EEF7F4` | Fondo suave de estado positivo | — |

## 3. Tipografía y Escalado Nativo del Dispositivo
- **Fuente gobernada por el dispositivo:** respeta automáticamente `PixelRatio.getFontScale()` / Dynamic Type, sin selector manual interno.
- **Números tabulares:** precios, pesos (`kg`), subtotales y márgenes usan `fontVariant: ['tabular-nums']`.
- **Contenedores flexibles:** usar `minHeight: 52` + `paddingVertical` en lugar de `height` fijo; sin `numberOfLines={1}` en productos ni importes.
- **Apilamiento automático (`fontScale >= 1.3`):** filas y selectores segmentados pasan automáticamente a columna (`flexDirection: 'column'`).
- **Targets táctiles:** mínimo `48 × 48 dp` (`56 dp` en confirmar venta).
- **Cero gestos ocultos:** sin *swipe-to-delete*, *long-press* ni scroll horizontal en tablas móviles.
