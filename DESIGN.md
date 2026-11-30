# DESIGN.md — Lineamientos de Interfaz, Accesibilidad y Escalado Tipográfico

## 1. Plataforma y Sistema de Componentes
- **Framework:** React Native + Expo (Android/iOS nativo + Expo Web).
- **Sistema de Componentes:** **React Native Paper (Material Design 3)** con tema personalizado de alto contraste.
  - Garantiza consistencia visual, soporte nativo de accesibilidad (`accessibilityRole`, `accessibilityLabel`), escalado automático de fuente (`allowFontScaling`) y comportamiento probado en Android, iOS y Web.

## 2. Accesibilidad Prioritaria y Escalado Nativo del Dispositivo
Diseñado explícitamente para dos perfiles reales: una empleada joven (velocidad en mostrador) y un empleado mayor con leve dificultad visual que utiliza **fuente grande configurada en el celular**.

### Reglas Obligatorias de Layout Responsivo a Fuente
1. **Fuente gobernada 100% por el dispositivo:**
   - La app **no** incluye un selector manual de tamaño de letra; respeta automáticamente la configuración del sistema operativo (`PixelRatio.getFontScale()` / Dynamic Type).
   - Todos los textos de React Native Paper mantienen `allowFontScaling={true}` (valor por defecto).
2. **Contenedores flexibles (cero alturas fijas):**
   - **Nunca** fijar `height` rígido en botones, tarjetas o filas con texto. Usar `minHeight: 52` + `paddingVertical` para que crezcan con la fuente del usuario.
   - **Nunca** truncar con `numberOfLines={1}` nombres de productos, pesos (`20 kg`) o precios críticos.
3. **Layouts que se apilan automáticamente (`fontScale >= 1.3`):**
   - En tamaño estándar (`1.0x`), una tarjeta puede alinear título y precio/stock en fila (`flexDirection: 'row'`).
   - Cuando `fontScale >= 1.3`, los componentes cambian automáticamente a columna (`flexDirection: 'column'`) para evitar texto apretado o desbordes horizontales.
4. **Targets táctiles mínimos:**
   - Todo botón, chip, `SegmentedButtons` (`BOLSA` / `KG`), stepper (`-` / `+`) e input debe medir al menos **`48 × 48 dp`** (`56 dp` de alto en el botón principal de confirmar venta).
5. **Contraste y Redundancia Semántica:**
   - Contraste mínimo **WCAG 2.2 AA+** (`>= 4.5:1` en texto normal, `>= 3:1` en texto grande y controles).
   - Todo estado crítico (`Stock bajo`, `Sin stock`, `Rentabilidad negativa`) se comunica con **Color + Ícono + Etiqueta textual**.
6. **Navegación sin gestos ocultos:**
   - Prohibido depender de *swipe-to-delete*, *long-press* o tablas con scroll horizontal en móvil.
