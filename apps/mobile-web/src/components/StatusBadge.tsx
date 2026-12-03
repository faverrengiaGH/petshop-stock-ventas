import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { COLORS } from '../theme/theme';
import type { EstadoStock } from '../types/api';

const CONFIG: Record<
  EstadoStock,
  { bg: string; fg: string; icon: 'check-circle-outline' | 'alert-outline' | 'close-circle-outline'; label: string }
> = {
  NORMAL: { bg: COLORS.okBg, fg: COLORS.okText, icon: 'check-circle-outline', label: 'Disponible' },
  BAJO: { bg: COLORS.warnBg, fg: COLORS.warnText, icon: 'alert-outline', label: 'Stock bajo' },
  AGOTADO: { bg: COLORS.errBg, fg: COLORS.errText, icon: 'close-circle-outline', label: 'Agotado' },
  INACTIVO: { bg: COLORS.background, fg: COLORS.mutedText, icon: 'close-circle-outline', label: 'Inactivo' },
};

export function StatusBadge({ estado, extraText }: { estado: EstadoStock; extraText?: string }) {
  const cfg = CONFIG[estado];
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg, borderColor: cfg.fg }]}>
      <MaterialCommunityIcons name={cfg.icon} size={15} color={cfg.fg} />
      <Text variant="labelMedium" style={[styles.text, { color: cfg.fg }]}>
        {extraText ? `${cfg.label}: ${extraText}` : cfg.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  text: {
    fontWeight: '700',
  },
});
