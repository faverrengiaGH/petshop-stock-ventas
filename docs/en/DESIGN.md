# DESIGN.md — Visual System ("05. Deep Teal" on React Native Paper)

## 1. Platform and Component Library
- **Framework:** React Native + Expo (native Android/iOS + Expo Web) with **Expo Router**.
- **Component System:** **React Native Paper (Material Design 3)** with a custom **Deep Teal** theme, crisp borders, moderate consistent corner radii, zero emojis, and tabular numerals (`tabular-nums`).
- **Context differentiation:** dark teal backgrounds for primary counter workflows ("happy path") and light surfaces with bordered, elevated cards for administrative management views.
- **Adaptive layout:** mobile uses a thumb-first bottom navigation bar and bottom-anchored search; desktop web switches to a left sidebar and storefront-style card grid.

## 2. Color Palette ("05. Deep Teal") and Semantic Tokens

| Token | Hex | Role | Verified contrast |
| --- | --- | --- | --- |
| `color.primary` | `#17645E` | Primary action, buttons, active navigation | `6.95:1` with `#FFFFFF` |
| `color.secondary` | `#63A49A` | Secondary accent, highlighted borders | — |
| `color.accent` | `#D8EAE7` | Active selection background, soft chips | — |
| `color.bg.canvas` | `#F1F7F6` | Light screen canvas | — |
| `color.bg.surface` | `#FFFFFF` | Cards, forms, modals, and bottom bar | — |
| `color.text.primary` | `#183634` | Headings, totals, product names | `11.99:1` on `#F1F7F6` |
| `color.text.muted` | `#506966` | Labels, subtitles, metadata | `>= 5.3:1` on `#FFFFFF` |
| `color.border.subtle` | `#C8D8D5` | Card borders and dividers (`1px`) | — |
| `color.status.okText` | `#1F5B3A` | Available / Normal status (paired with `✓` icon) | `> 7:1` on `#E5F3E8` |
| `color.status.okBg` | `#E5F3E8` | Available status background | — |
| `color.status.warnText` | `#754600` | Low Stock / Warning status (paired with `!` icon) | `> 7:1` on `#FFF0CC` |
| `color.status.warnBg` | `#FFF0CC` | Low Stock background | — |
| `color.status.errText` | `#8B2525` | Out of Stock / Shrinkage / Error (paired with `×` icon) | `> 7:1` on `#FCE8E6` |
| `color.status.errBg` | `#FCE8E6` | Error / Out of Stock background | — |

## 3. Typography, Fractional Weight Input, and Scaling
- **Device-governed font scaling:** respects `PixelRatio.getFontScale()` / Dynamic Type automatically without an internal override toggle.
- **Tabular numbers:** prices, weights (`kg`), subtotals, and margins use `fontVariant: ['tabular-nums']`.
- **Fractional weight input at POS:** two separate fields — **`KG`** (default `0`) and **`Grams`** (automatically converted as `kg + grams / 1000`) — preventing decimal-separator mistakes.
- **Flexible containers:** `minHeight` + vertical padding instead of fixed heights; no forced single-line truncation on product names or totals.
- **Automatic stacking (`fontScale >= 1.3`):** horizontal rows and segmented controls stack vertically (`flexDirection: 'column'`).
- **Touch targets:** minimum `48 × 48 dp` (`56 dp` for primary sale confirmation).
