# DESIGN.md — Sistema Visual (Inspirado en Adobe Spectrum sobre React Native Paper)

## 1. Plataforma y Sistema de Componentes
- **Framework:** React Native + Expo (Android/iOS nativo + Expo Web).
- **Sistema de Componentes:** **React Native Paper (Material Design 3)** configurado con un tema personalizado que replica la sobriedad, precisión y alto contraste de **Adobe Spectrum** (modo *Operate*: herramienta de trabajo rápida y sin ruido visual).
- **Iconografía:** iconos vectoriales monocromáticos (`MaterialCommunityIcons` / SVG), **sin emojis** en la interfaz.

## 2. Tokens Visuales (Adobe Spectrum Light — Alto Contraste)
| Token | Valor | Uso |
| --- | --- | --- |
| `color.bg.canvas` | `#F8F8F8` | Fondo general de pantalla |
| `color.bg.surface` | `#FFFFFF` | Tarjetas, formularios, modales, barra de navegación |
| `color.border.subtle` | `#D5D5D5` | Bordes de tarjetas y divisores (`1px`, sin sombras pesadas) |
| `color.border.strong` | `#6E6E6E` | Contorno de inputs y controles interactivos |
| `color.text.primary` | `#222222` | Títulos, montos, nombres de producto (contraste > 12:1) |
| `color.text.secondary` | `#4B4B4B` | Etiquetas, unidades, metadatos (contraste > 8:1) |
| `color.accent.primary` | `#0265DC` | Acción principal (Confirmar venta, Guardar, Iniciar sesión) |
| `color.accent.pressed` | `#0054B6` | Estado activo/presionado |
| `color.status.positive` | `#12805C` | Stock normal, rentabilidad positiva |
| `color.status.notice` | `#C25E00` | Alerta de stock bajo (siempre acompañado de ícono + texto) |
| `color.status.negative` | `#C9252D` | Terminar bolsa (merma), errores, rentabilidad negativa |
| `radius.control` | `6 px` | Botones, inputs, chips y tarjetas (`roundness: 6` en Paper) |

## 3. Tipografía, Números Tabulares y Escalado del Dispositivo
- **Fuente gobernada por el dispositivo:** respeta automáticamente la escala del sistema operativo (`PixelRatio.getFontScale()` / Dynamic Type), sin selector manual dentro de la app.
- **Números tabulares:** todo precio, peso (`kg`), subtotal y margen usa `fontVariant: ['tabular-nums']` para alineación vertical limpia al escanear listas.
- **Contenedores flexibles:** nunca usar alturas fijas (`height`) en elementos con texto ni `numberOfLines={1}` en productos o importes. Usar `minHeight: 52` + `paddingVertical`.
- **Apilamiento automático (`fontScale >= 1.3`):** las filas `[Producto | Precio/Stock]` y selectores segmentados (`Por Kg` / `Bolsa`) pasan automáticamente a columna (`flexDirection: 'column'`).
- **Targets táctiles:** mínimo `48 × 48 dp` en todo control (`56 dp` en la acción primaria de confirmar venta).
- **Cero gestos ocultos:** sin *swipe-to-delete*, *long-press* ni scroll horizontal en tablas móviles.
