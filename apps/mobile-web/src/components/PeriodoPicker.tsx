import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, IconButton, Portal, Text } from 'react-native-paper';
import { COLORS } from '../theme/theme';

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

interface Props {
  value: string; // AAAA-MM
  onChange: (periodo: string) => void;
  label?: string;
}

export function PeriodoPicker({ value, onChange, label = 'Período' }: Props) {
  const [open, setOpen] = useState(false);
  const [yearStr, monthStr] = value.split('-');
  const year = Number(yearStr) || 2026;
  const monthIdx = Math.min(11, Math.max(0, (Number(monthStr) || 12) - 1));
  const [modalYear, setModalYear] = useState(year);

  function formatPeriodo(y: number, mIdx: number) {
    return `${y}-${String(mIdx + 1).padStart(2, '0')}`;
  }

  function stepMonth(delta: number) {
    const d = new Date(year, monthIdx + delta, 1);
    onChange(formatPeriodo(d.getFullYear(), d.getMonth()));
  }

  return (
    <>
      <Card mode="outlined" style={styles.card}>
        <View style={styles.row}>
          <IconButton
            icon="chevron-left"
            onPress={() => stepMonth(-1)}
            accessibilityLabel="Mes anterior"
            iconColor={COLORS.text}
          />
          <Pressable
            onPress={() => {
              setModalYear(year);
              setOpen(true);
            }}
            style={styles.centerBtn}
            accessibilityRole="button"
          >
            <Text variant="labelSmall" style={styles.label}>
              {label}
            </Text>
            <Text variant="titleMedium" style={styles.valueText}>
              {MESES[monthIdx]} {year}
            </Text>
          </Pressable>
          <IconButton
            icon="chevron-right"
            onPress={() => stepMonth(1)}
            accessibilityLabel="Mes siguiente"
            iconColor={COLORS.text}
          />
        </View>
      </Card>

      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)} style={styles.dialog}>
          <Dialog.Title style={styles.title}>Seleccionar período</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <View style={styles.yearRow}>
              <IconButton icon="chevron-left" onPress={() => setModalYear((y) => y - 1)} />
              <Text variant="titleLarge" style={styles.title}>
                {modalYear}
              </Text>
              <IconButton icon="chevron-right" onPress={() => setModalYear((y) => y + 1)} />
            </View>
            <View style={styles.monthsGrid}>
              {MESES.map((mes, idx) => (
                <Chip
                  key={mes}
                  selected={modalYear === year && idx === monthIdx}
                  onPress={() => {
                    onChange(formatPeriodo(modalYear, idx));
                    setOpen(false);
                  }}
                  style={styles.monthChip}
                >
                  {mes.slice(0, 3)}
                </Chip>
              ))}
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)}>Cerrar</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSubtle,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingHorizontal: 4,
  },
  centerBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  label: {
    color: COLORS.mutedText,
    fontWeight: '600',
  },
  valueText: {
    color: COLORS.text,
    fontWeight: '700',
  },
  dialog: { backgroundColor: COLORS.surface, width: '92%', maxWidth: 480, alignSelf: 'center', borderRadius: 12 },
  dialogContent: { gap: 12 },
  title: { color: COLORS.text, fontWeight: '700' },
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  monthsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  monthChip: { minWidth: 74 },
});
