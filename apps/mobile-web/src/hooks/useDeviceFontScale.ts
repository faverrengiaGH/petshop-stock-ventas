import { useWindowDimensions } from 'react-native';

/**
 * Lee la escala tipográfica configurada en el dispositivo del usuario.
 * Cuando fontScale >= 1.3 (fuente grande), los componentes apilan filas en columna
 * para evitar texto cortado o scroll horizontal.
 */
export function useDeviceFontScale() {
  const { fontScale, width } = useWindowDimensions();
  return {
    fontScale,
    isLargeFont: fontScale >= 1.3,
    isWideScreen: width >= 768,
  };
}
