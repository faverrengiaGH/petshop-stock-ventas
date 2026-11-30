# DESIGN.md — Sistema Visual ("Minimalist Elegance" sobre React Native Paper)

## 1. Plataforma y Sistema de Componentes
- **Framework:** React Native + Expo (Android/iOS nativo + Expo Web).
- **Sistema de Componentes:** **React Native Paper (Material Design 3)** con tema personalizado de alta legibilidad, bordes definidos (`1px`), radios contenidos (`6px`), cero emojis y números tabulares (`tabular-nums`).

## 2. Paleta de Colores y Escala Intermedia (WCAG 2.2 AA+)
Basada en la paleta **Minimalist Elegance** (`#2D3142`, `#BFC0C0`, `#FFFFFF`, `#EF8354`, `#4F5D75`), **sin rojos agresivos**, incorporando tonos intermedios para garantizar contraste suficiente tanto en texto chico como en fuente grande del dispositivo.

> **Nota crítica de contraste:** `#EF8354` sobre `#FFFFFF` tiene un contraste de ~2.5:1 (insuficiente para texto). Por eso **nunca** se usa `#EF8354` como texto sobre blanco ni con texto blanco encima; se combina con `#2D3142` encima (~5.1:1) o con su variante oscura `#A84018` sobre fondos claros (~5.6:1).

| Token | Hex | Rol | Contraste verificado |
| --- | --- | --- | --- |
| `color.brand.jetBlack` | `#2D3142` | Texto principal, botones primarios, encabezados | `12.8:1` sobre `#FFFFFF` |
| `color.brand.blueSlate` | `#4F5D75` | Texto secundario, navegación activa, botones secundarios | `6.7:1` sobre `#FFFFFF` |
| `color.brand.coralGlow` | `#EF8354` | Acento principal / CTA destacado (siempre con texto `#2D3142`) | `5.1:1` con texto `#2D3142` |
| `color.brand.silver` | `#BFC0C0` | Base neutra metálica para bordes y estados deshabilitados | — |
| `color.bg.canvas` | `#F4F5F7` | Fondo general (intermedio entre `#FFFFFF` y `#BFC0C0`) | — |
| `color.bg.surface` | `#FFFFFF` | Tarjetas, formularios, modales y barra inferior | — |
| `color.border.subtle` | `#D5D7DA` | Bordes de tarjetas y divisores (`1px`) | — |
| `color.border.strong` | `#7A8291` | Contorno de inputs y controles (intermedio `#BFC0C0`/`#4F5D75`) | `>= 3.8:1` sobre `#FFFFFF` |
| `color.status.coralText` | `#9E3B14` | Texto/ícono de alerta, merma ("Terminar bolsa") o validación | `6.1:1` sobre `#FDF2EC` |
| `color.status.coralTint` | `#FDF2EC` | Fondo suave de alerta o diálogo de merma (sin rojos duros) | — |
| `color.status.positive` | `#1F6E58` | Texto/borde de stock normal o rentabilidad positiva | `5.9:1` sobre `#EEF7F4` |
| `color.status.positiveTint` | `#EEF7F4` | Fondo suave de estado positivo | — |

## 3. Tipografía y Escalado Nativo del Dispositivo
- **Fuente gobernada por el dispositivo:** respeta automáticamente `PixelRatio.getFontScale()` / Dynamic Type, sin selector manual interno.
- **Números tabulares:** precios, pesos (`kg`), subtotales y márgenes usan `fontVariant: ['tabular-nums']`.
- **Contenedores flexibles:** usar `minHeight: 52` + `paddingVertical` en lugar de `height` fijo; sin `numberOfLines={1}` en productos ni importes.
- **Apilamiento automático (`fontScale >= 1.3`):** filas y selectores segmentados pasan automáticamente a columna (`flexDirection: 'column'`).
- **Targets táctiles:** mínimo `48 × 48 dp` (`56 dp` en confirmar venta).
- **Cero gestos ocultos:** sin *swipe-to-delete*, *long-press* ni scroll horizontal en tablas móviles.
