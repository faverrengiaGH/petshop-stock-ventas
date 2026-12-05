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

const fontConfig = {
  fontFamily: 'SourceSans3_400Regular',
};

const baseFonts = configureFonts({ config: fontConfig });

export const paperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 6,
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
