# DESIGN.md — Sistema Visual ("05. Deep Teal" sobre React Native Paper)

## 1. Plataforma y Sistema de Componentes
- **Framework:** React Native + Expo (Android/iOS nativo + Expo Web) con **Expo Router**.
- **Sistema de Componentes:** **React Native Paper (Material Design 3)** con tema personalizado **Deep Teal**, bordes `1px`, radio `6px`, cero emojis y números tabulares (`tabular-nums`).

## 2. Paleta de Colores ("05. Deep Teal") y Colores Semánticos (> 7:1)

| Token | Hex | Rol | Contraste verificado |
| --- | --- | --- | --- |
| `color.primary` | `#17645E` | Acción principal, botones primarios, barra/navegación activa | `6.95:1` con `#FFFFFF` |
| `color.secondary` | `#63A49A` | Acento secundario, bordes destacados | — |
| `color.accent` | `#D8EAE7` | Fondo de selección activa, chips suaves | — |
| `color.bg.canvas` | `#F1F7F6` | Fondo general de pantalla | — |
| `color.bg.surface` | `#FFFFFF` | Tarjetas, formularios, modales y barra inferior | — |
| `color.text.primary` | `#183634` | Títulos, importes, nombres de producto | `11.99:1` sobre `#F1F7F6` |
| `color.text.muted` | `#506966` | Etiquetas, subtítulos y metadatos | `>= 5.3:1` sobre `#FFFFFF` |
| `color.border.subtle` | `#C8D8D5` | Bordes de tarjetas y divisores (`1px`) | — |
| `color.status.okText` | `#1F5B3A` | Estado Disponible / Normal (con ícono `✓`) | `> 7:1` sobre `#E5F3E8` |
| `color.status.okBg` | `#E5F3E8` | Fondo estado Disponible | — |
| `color.status.warnText` | `#754600` | Estado Stock Bajo / Alerta (con ícono `!`) | `> 7:1` sobre `#FFF0CC` |
| `color.status.warnBg` | `#FFF0CC` | Fondo estado Stock Bajo | — |
| `color.status.errText` | `#8B2525` | Estado Agotado / Merma / Error (con ícono `×`) | `> 7:1` sobre `#FCE8E6` |
| `color.status.errBg` | `#FCE8E6` | Fondo estado Agotado / Merma | — |

## 3. Tipografía, Entrada Fraccionada y Escalado del Dispositivo
- **Fuente gobernada por el dispositivo:** respeta automáticamente `PixelRatio.getFontScale()` / Dynamic Type, sin selector manual interno.
- **Números tabulares:** precios, pesos (`kg`), subtotales y márgenes usan `fontVariant: ['tabular-nums']`.
- **Entrada de peso en POS (`S02`):** dos campos separados **`KG`** (default `0`) y **`Gramos`** (conversión automática `kg + gramos / 1000`), evitando errores con puntos decimales.
- **Contenedores flexibles:** usar `minHeight: 52` + `paddingVertical` en lugar de `height` fijo; sin `numberOfLines={1}` en productos ni importes.
- **Apilamiento automático (`fontScale >= 1.3`):** filas y selectores segmentados pasan automáticamente a columna (`flexDirection: 'column'`).
- **Targets táctiles:** mínimo `48 × 48 dp` (`56 dp` en confirmar venta).
