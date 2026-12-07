import { Platform } from 'react-native';
import { configureFonts, MD3LightTheme, type MD3Theme } from 'react-native-paper';

/** Paleta "05. Deep Teal" + colores semánticos (> 7:1) definidos en DESIGN.md */
export const COLORS = {
  primary: '#17645E',
  secondary: '#63A49A',
  accent: '#D8EAE7',
  background: '#F1F7F6',
  backgroundEnd: '#CBE2DD',
  surface: '#FFFFFF',
  text: '#183634',
  mutedText: '#506966',
  borderSubtle: '#C8D8D5',
  borderStrong: '#506966',

  okText: '#1F5B3A',
  okBg: '#E5F3E8',
  warnText: '#754600',
  warnBg: '#FFF0CC',
  errText: '#8B2525',
  errBg: '#FCE8E6',
} as const;

/** Escala espacial base 4px (Spectrum / Impeccable) */
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const LAYOUT = {
  encargadoMaxWidth: 720,
  adminMaxWidth: 1040,
} as const;

export const RADIUS = {
  badge: 6,
  control: 8,
  card: 10,
  tile: 12,
} as const;

export function getPageScrollStyle(
  isWideScreen: boolean,
  variant: 'encargado' | 'admin' = 'encargado',
) {
  return {
    paddingHorizontal: isWideScreen ? SPACING.xl : SPACING.lg,
    paddingTop: isWideScreen ? SPACING.xxl : SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: isWideScreen ? 20 : SPACING.lg,
    width: '100%' as const,
    maxWidth: variant === 'admin' ? LAYOUT.adminMaxWidth : LAYOUT.encargadoMaxWidth,
    alignSelf: 'center' as const,
  };
}

/**
 * Elevación táctil sutil (neumorphism suave) compatible con Android, iOS y Web.
 */
export const NEUMORPHIC = {
  /** Superficie limpia con borde y sombra definida para menús y tarjetas administrativas */
  adminCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: '#B5CECA',
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 4px 12px rgba(16, 48, 45, 0.09), 0 1px 2px rgba(16, 48, 45, 0.05)',
        }
      : {
          shadowColor: '#0F3532',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.11,
          shadowRadius: 7,
          elevation: 3,
        }),
  },
  /** Elevación suave con borde nítido para separar tarjetas blancas del fondo */
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: '#A9C4BF',
    ...(Platform.OS === 'web'
      ? {
          boxShadow:
            '0 6px 16px rgba(16, 48, 45, 0.14), 0 1px 3px rgba(16, 48, 45, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
        }
      : {
          shadowColor: '#0F3532',
          shadowOffset: { width: 0, height: 5 },
          shadowOpacity: 0.16,
          shadowRadius: 10,
          elevation: 4,
        }),
  },
  /** Neumorfismo táctil para botones de acción principales */
  tile: {
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    ...(Platform.OS === 'web'
      ? {
          boxShadow:
            '5px 8px 18px rgba(8, 28, 26, 0.28), -2px -2px 8px rgba(255, 255, 255, 0.12), inset 0 1.5px 0 rgba(255, 255, 255, 0.95)',
        }
      : {
          shadowColor: '#081C1A',
          shadowOffset: { width: 2, height: 6 },
          shadowOpacity: 0.26,
          shadowRadius: 10,
          elevation: 5,
        }),
  },
  tilePrimary: {
    borderRadius: RADIUS.tile,
    borderWidth: 1.5,
    borderColor: COLORS.secondary,
    ...(Platform.OS === 'web'
      ? {
          boxShadow:
            '6px 10px 22px rgba(6, 24, 22, 0.34), -2px -2px 10px rgba(216, 234, 231, 0.20), inset 0 1.5px 0 rgba(255, 255, 255, 0.98)',
        }
      : {
          shadowColor: '#061816',
          shadowOffset: { width: 3, height: 7 },
          shadowOpacity: 0.32,
          shadowRadius: 12,
          elevation: 7,
        }),
  },
  tilePressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.93,
  },
} as const;

const fontConfig = {
  fontFamily: 'SourceSans3_400Regular',
};

const baseFonts = configureFonts({ config: fontConfig });

export const paperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 8,
  fonts: {
    ...baseFonts,
    titleLarge: { ...baseFonts.titleLarge, fontFamily: 'SourceSans3_700Bold' },
    titleMedium: { ...baseFonts.titleMedium, fontFamily: 'SourceSans3_700Bold' },
    titleSmall: { ...baseFonts.titleSmall, fontFamily: 'SourceSans3_600SemiBold' },
    headlineSmall: { ...baseFonts.headlineSmall, fontFamily: 'SourceSans3_700Bold' },
    headlineMedium: { ...baseFonts.headlineMedium, fontFamily: 'SourceSans3_700Bold' },
    labelLarge: { ...baseFonts.labelLarge, fontFamily: 'SourceSans3_600SemiBold' },
    labelMedium: { ...baseFonts.labelMedium, fontFamily: 'SourceSans3_600SemiBold' },
  },
  colors: {
    ...MD3LightTheme.colors,
    primary: COLORS.primary,
    onPrimary: COLORS.surface,
    primaryContainer: COLORS.accent,
    onPrimaryContainer: COLORS.text,
    secondary: COLORS.secondary,
    onSecondary: COLORS.text,
    secondaryContainer: COLORS.accent,
    onSecondaryContainer: COLORS.text,
    background: COLORS.background,
    onBackground: COLORS.text,
    surface: COLORS.surface,
    onSurface: COLORS.text,
    surfaceVariant: COLORS.background,
    onSurfaceVariant: COLORS.mutedText,
    outline: COLORS.borderStrong,
    outlineVariant: COLORS.borderSubtle,
    error: COLORS.errText,
    onError: COLORS.surface,
    errorContainer: COLORS.errBg,
    onErrorContainer: COLORS.errText,
  },
};
