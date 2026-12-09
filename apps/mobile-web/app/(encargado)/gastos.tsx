import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Dialog, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import { PeriodoPicker } from '../../src/components/PeriodoPicker';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';
import type { GastoFijo } from '../../src/types/api';

export default function GastosFijosScreen() {
  const { usuario } = useAuth();
  const { gastos, registrarGasto, editarGasto, eliminarGasto } = useStore();
  const { isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [periodo, setPeriodo] = useState('2026-12');
  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  // Edición
  const [editing, setEditing] = useState<GastoFijo | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editMonto, setEditMonto] = useState('');
  const [editPeriodo, setEditPeriodo] = useState('2026-12');
  const [editErr, setEditErr] = useState<string | null>(null);

  const lista = useMemo(() => gastos.filter((g) => g.idSucursal === idSucursal), [gastos, idSucursal]);

  async function handleAdd() {
    setError(null);
    const val = Number(monto.replace(',', '.'));
    try {
      await registrarGasto(idSucursal, descripcion, val, periodo);
      setDescripcion('');
      setMonto('');
      setSnack('Gasto fijo registrado.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar el gasto.');
    }
  }

  function openEdit(g: GastoFijo) {
    setEditing(g);
    setEditDesc(g.descripcion);
    setEditMonto(String(g.monto));
    setEditPeriodo(g.periodo);
    setEditErr(null);
  }

  async function handleSaveEdit() {
    if (!editing) return;
    setEditErr(null);
    const val = Number(editMonto.replace(',', '.'));
    try {
      await editarGasto(editing.idGasto, editDesc, val, editPeriodo);
      setEditing(null);
      setSnack('Gasto fijo actualizado.');
    } catch (e) {
      setEditErr(e instanceof Error ? e.message : 'No se pudo actualizar el gasto.');
    }
  }

  return (
    <ScreenBackground variant="light">
      <ScrollView
        contentContainerStyle={getPageScrollStyle(isWideScreen, 'encargado')}
        keyboardShouldPersistTaps="handled"
      >
        <Button mode="outlined" icon="arrow-left" onPress={() => router.back()} contentStyle={styles.btn} style={styles.backBtn}>
          Volver
        </Button>

        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="titleMedium" style={styles.title}>Nuevo gasto</Text>
            <TextInput label="Descripción" value={descripcion} onChangeText={setDescripcion} mode="outlined" style={styles.input} />
            <TextInput label="Monto ($)" value={monto} onChangeText={setMonto} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
            <PeriodoPicker value={periodo} onChange={setPeriodo} />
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
              <View style={styles.rowActions}>
                <Button compact onPress={() => openEdit(g)}>
                  Editar
                </Button>
                <Button
                  compact
                  textColor={COLORS.errText}
                  onPress={() => {
                    eliminarGasto(g.idGasto);
                    setSnack('Gasto fijo eliminado.');
                  }}
                >
                  Eliminar
                </Button>
              </View>
            </Card.Content>
          </Card>
        ))}
      </ScrollView>

      <Portal>
        <Dialog visible={editing != null} onDismiss={() => setEditing(null)} style={styles.dialog}>
          <Dialog.Title>Editar gasto fijo</Dialog.Title>
          <Dialog.Content style={styles.content}>
            <TextInput label="Descripción" value={editDesc} onChangeText={setEditDesc} mode="outlined" style={styles.input} />
            <TextInput label="Monto ($)" value={editMonto} onChangeText={setEditMonto} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
            <PeriodoPicker value={editPeriodo} onChange={setEditPeriodo} />
            {editErr ? <Text style={styles.errText}>{editErr}</Text> : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEditing(null)}>Cancelar</Button>
            <Button mode="contained" onPress={handleSaveEdit}>
              Guardar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3000}>
        {snack ?? ''}
      </Snackbar>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 10 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
  tabular: { fontVariant: ['tabular-nums'] },
  rowActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
  dialog: { backgroundColor: COLORS.surface, width: '92%', maxWidth: 520, alignSelf: 'center', borderRadius: 12 },
});
