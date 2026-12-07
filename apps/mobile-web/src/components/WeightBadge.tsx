import { StyleSheet, type TextStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { COLORS } from '../theme/theme';

interface ProductTitleProps {
  nombre: string;
  pesoBolsaKg: number;
  variant?: 'titleMedium' | 'titleLarge';
  style?: TextStyle;
}

/**
 * Título de producto con el peso integrado inline al mismo tamaño tipográfico
 * para que la segunda línea fluya a la izquierda sin dejar columna huérfana.
 */
export function ProductTitle({
  nombre,
  pesoBolsaKg,
  variant = 'titleMedium',
  style,
}: ProductTitleProps) {
  return (
    <Text variant={variant} style={[styles.title, style]}>
      <Text variant={variant} style={styles.weightInline}>
        {`\u00A0${pesoBolsaKg}\u00A0kg\u00A0`}
      </Text>
      {` ${nombre}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: {
    color: COLORS.text,
    fontWeight: '700',
  },
  weightInline: {
    backgroundColor: COLORS.accent,
    color: COLORS.primary,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    borderRadius: 4,
  },
});
