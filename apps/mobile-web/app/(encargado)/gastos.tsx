import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Card, Snackbar, Text, TextInput } from 'react-native-paper';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { COLORS } from '../../src/theme/theme';

export default function GastosFijosScreen() {
  const { usuario } = useAuth();
  const { gastos, registrarGasto } = useStore();
  const idSucursal = usuario?.idSucursal ?? 1;

  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [periodo, setPeriodo] = useState('2026-12');
  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  const lista = useMemo(() => gastos.filter((g) => g.idSucursal === idSucursal), [gastos, idSucursal]);

  function handleAdd() {
    setError(null);
    const val = Number(monto.replace(',', '.'));
    try {
      registrarGasto(idSucursal, descripcion, val, periodo);
      setDescripcion('');
      setMonto('');
      setSnack('Gasto fijo registrado.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar el gasto.');
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Button mode="outlined" icon="arrow-left" onPress={() => router.back()} contentStyle={styles.btn} style={styles.backBtn}>
        Volver
      </Button>

      <Card mode="outlined" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" style={styles.title}>Nuevo gasto</Text>
          <TextInput label="Descripción" value={descripcion} onChangeText={setDescripcion} mode="outlined" style={styles.input} />
          <TextInput label="Monto ($)" value={monto} onChangeText={setMonto} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
          <TextInput label="Período (AAAA-MM)" value={periodo} onChangeText={setPeriodo} mode="outlined" style={styles.input} />
          {error ? <Text style={styles.errText}>{error}</Text> : null}
          <Button mode="contained" onPress={handleAdd} contentStyle={styles.btn}>
            Guardar
          </Button>
        </Card.Content>
      </Card>

      {lista.map((g) => (
        <Card key={g.idGasto} mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="titleMedium" style={styles.title}>{g.descripcion}</Text>
            <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
              {g.periodo} · ${g.monto.toLocaleString('es-AR')}
            </Text>
          </Card.Content>
        </Card>
      ))}

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3000}>
        {snack ?? ''}
      </Snackbar>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  backBtn: { alignSelf: 'flex-start' },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.borderSubtle },
  content: { gap: 10 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
  tabular: { fontVariant: ['tabular-nums'] },
});
