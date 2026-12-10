import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Divider, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import { PeriodoPicker } from '../../src/components/PeriodoPicker';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { SearchablePicker } from '../../src/components/SearchablePicker';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';
import type { GastoFijo } from '../../src/types/api';

type AlcanceStats = 'MES' | 'ANIO';

export default function GastosFijosScreen() {
  const { usuario } = useAuth();
  const {
    gastos,
    conceptosGasto,
    crearConceptoGasto,
    registrarGasto,
    editarGasto,
    eliminarGasto,
  } = useStore();
  const { isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  const [idConcepto, setIdConcepto] = useState<string>('');
  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [periodo, setPeriodo] = useState('2026-12');
  const [alcanceStats, setAlcanceStats] = useState<AlcanceStats>('MES');
  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  // Edición
  const [editing, setEditing] = useState<GastoFijo | null>(null);
  const [editIdConcepto, setEditIdConcepto] = useState<string>('');
  const [editDesc, setEditDesc] = useState('');
  const [editMonto, setEditMonto] = useState('');
  const [editPeriodo, setEditPeriodo] = useState('2026-12');
  const [editErr, setEditErr] = useState<string | null>(null);

  const conceptoOptions = useMemo(
    () =>
      conceptosGasto.map((c) => ({
        value: String(c.idConcepto),
        label: c.nombre,
      })),
    [conceptosGasto],
  );

  const lista = useMemo(
    () => gastos.filter((g) => g.idSucursal === idSucursal),
    [gastos, idSucursal],
  );

  const anioActual = periodo.slice(0, 4);

  const resumenPorConcepto = useMemo(() => {
    const filtrados = lista.filter((g) =>
      alcanceStats === 'MES' ? g.periodo === periodo : g.periodo.startsWith(`${anioActual}-`),
    );
    const map = new Map<string, number>();
    let total = 0;
    for (const g of filtrados) {
      const key = g.conceptoNombre ?? g.descripcion;
      map.set(key, (map.get(key) ?? 0) + g.monto);
      total += g.monto;
    }
    const items = Array.from(map.entries())
      .map(([concepto, montoTotal]) => ({
        concepto,
        montoTotal,
        porcentaje: total > 0 ? Math.round((montoTotal / total) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.montoTotal - a.montoTotal);
    return { total, items, cantidad: filtrados.length };
  }, [lista, alcanceStats, periodo, anioActual]);

  async function handleCreateConcepto(nombre: string, forEdit = false) {
    try {
      const creado = await crearConceptoGasto(nombre);
      if (forEdit) {
        setEditIdConcepto(String(creado.idConcepto));
      } else {
        setIdConcepto(String(creado.idConcepto));
      }
      setSnack(`Concepto "${creado.nombre}" agregado al nomenclador.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'No se pudo crear el concepto.';
      if (forEdit) setEditErr(msg);
      else setError(msg);
    }
  }

  async function handleAdd() {
    setError(null);
    const conceptoNum = idConcepto ? Number(idConcepto) : undefined;
    if (!conceptoNum) {
      setError('Seleccioná un concepto del nomenclador de costos.');
      return;
    }
    const val = Number(monto.replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0) {
      setError('Ingresá un monto mayor a cero.');
      return;
    }
    try {
      await registrarGasto(idSucursal, descripcion, val, periodo, conceptoNum);
      setIdConcepto('');
      setDescripcion('');
      setMonto('');
      setSnack('Gasto fijo nomenclado registrado.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar el gasto.');
    }
  }

  function openEdit(g: GastoFijo) {
    setEditing(g);
    setEditIdConcepto(g.idConcepto != null ? String(g.idConcepto) : '');
    setEditDesc(g.descripcion !== g.conceptoNombre ? g.descripcion : '');
    setEditMonto(String(g.monto));
    setEditPeriodo(g.periodo);
    setEditErr(null);
  }

  async function handleSaveEdit() {
    if (!editing) return;
    setEditErr(null);
    const val = Number(editMonto.replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0) {
      setEditErr('Ingresá un monto mayor a cero.');
      return;
    }
    const conceptoNum = editIdConcepto ? Number(editIdConcepto) : null;
    try {
      await editarGasto(editing.idGasto, editDesc, val, editPeriodo, conceptoNum);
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
        <Button
          mode="outlined"
          icon="arrow-left"
          onPress={() => router.back()}
          contentStyle={styles.btn}
          style={styles.backBtn}
        >
          Volver
        </Button>

        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="titleMedium" style={styles.title}>
              Nuevo gasto fijo (nomenclado)
            </Text>
            <SearchablePicker
              label="Concepto de gasto *"
              value={idConcepto}
              options={conceptoOptions}
              placeholder="Elegir o crear concepto (ej: Alquiler, Luz, Fletes)..."
              allowCreate
              onSelect={(v) => {
                setIdConcepto(v);
                if (error) setError(null);
              }}
              onCreateNew={(nombre) => handleCreateConcepto(nombre, false)}
            />
            <TextInput
              label="Detalle / observación (opcional)"
              value={descripcion}
              onChangeText={setDescripcion}
              placeholder="Ej: Factura EPE bimestre 6"
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Monto ($) *"
              value={monto}
              onChangeText={setMonto}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            <PeriodoPicker value={periodo} onChange={setPeriodo} />
            {error ? <Text style={styles.errText}>{error}</Text> : null}
            <Button mode="contained" onPress={handleAdd} contentStyle={styles.btn}>
              Guardar gasto
            </Button>
          </Card.Content>
        </Card>

        {/* Estadísticas por concepto nomenclado */}
        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="titleMedium" style={styles.title}>
              Estadística de gastos por concepto
            </Text>
            <View style={styles.chipsRow}>
              <Chip
                selected={alcanceStats === 'MES'}
                onPress={() => setAlcanceStats('MES')}
              >
                Mes ({periodo})
              </Chip>
              <Chip
                selected={alcanceStats === 'ANIO'}
                onPress={() => setAlcanceStats('ANIO')}
              >
                Año ({anioActual})
              </Chip>
            </View>
            <Text variant="titleSmall" style={[styles.totalText, styles.tabular]}>
              Total {alcanceStats === 'MES' ? periodo : anioActual}: $
              {Math.round(resumenPorConcepto.total).toLocaleString('es-AR')} ({resumenPorConcepto.cantidad}{' '}
              gastos)
            </Text>
            {resumenPorConcepto.items.length === 0 ? (
              <Text variant="bodyMedium" style={styles.muted}>
                Sin gastos cargados para el período seleccionado.
              </Text>
            ) : (
              resumenPorConcepto.items.map((item, idx) => (
                <View key={item.concepto} style={styles.statRowWrap}>
                  <View style={styles.rowBetween}>
                    <Text variant="bodyLarge" style={styles.title}>
                      {item.concepto}
                    </Text>
                    <Text variant="bodyLarge" style={[styles.title, styles.tabular]}>
                      ${Math.round(item.montoTotal).toLocaleString('es-AR')} ({item.porcentaje}%)
                    </Text>
                  </View>
                  {idx < resumenPorConcepto.items.length - 1 ? (
                    <Divider style={styles.divider} />
                  ) : null}
                </View>
              ))
            )}
          </Card.Content>
        </Card>

        {lista.map((g) => (
          <Card key={g.idGasto} mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <View style={styles.rowBetween}>
                <Text variant="labelMedium" style={styles.conceptoBadge}>
                  {g.conceptoNombre ?? g.descripcion}
                </Text>
                <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                  {g.periodo}
                </Text>
              </View>
              {g.descripcion && g.descripcion !== g.conceptoNombre ? (
                <Text variant="bodyMedium" style={styles.muted}>
                  {g.descripcion}
                </Text>
              ) : null}
              <Text variant="titleMedium" style={[styles.title, styles.tabular]}>
                ${g.monto.toLocaleString('es-AR')}
              </Text>
              <View style={styles.rowActions}>
                <Button compact onPress={() => openEdit(g)}>
                  Editar
                </Button>
                <Button
                  compact
                  textColor={COLORS.errText}
                  onPress={() => {
                    void eliminarGasto(g.idGasto);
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
            <SearchablePicker
              label="Concepto de gasto *"
              value={editIdConcepto}
              options={conceptoOptions}
              allowCreate
              onSelect={setEditIdConcepto}
              onCreateNew={(nombre) => handleCreateConcepto(nombre, true)}
            />
            <TextInput
              label="Detalle / observación (opcional)"
              value={editDesc}
              onChangeText={setEditDesc}
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Monto ($)"
              value={editMonto}
              onChangeText={setEditMonto}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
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
  totalText: { color: COLORS.primary, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
  tabular: { fontVariant: ['tabular-nums'] },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  statRowWrap: { gap: 6 },
  divider: { backgroundColor: COLORS.borderSubtle },
  conceptoBadge: {
    color: COLORS.primary,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    fontWeight: '700',
  },
  rowActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
  dialog: {
    backgroundColor: COLORS.surface,
    width: '92%',
    maxWidth: 520,
    alignSelf: 'center',
    borderRadius: 12,
  },
});
