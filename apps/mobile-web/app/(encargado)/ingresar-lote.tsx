import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Checkbox, Chip, SegmentedButtons, Snackbar, Text, TextInput } from 'react-native-paper';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { COLORS } from '../../src/theme/theme';

export default function IngresarLoteScreen() {
  const { usuario } = useAuth();
  const { stock, ingresarLote } = useStore();
  const idSucursal = usuario?.idSucursal ?? 1;

  const productosSucursal = useMemo(
    () => stock.filter((s) => s.idSucursal === idSucursal && s.activo),
    [stock, idSucursal],
  );

  const [idProducto, setIdProducto] = useState<number>(productosSucursal[0]?.idProducto ?? 1);
  const [unidad, setUnidad] = useState<'BOLSA' | 'KG'>('BOLSA');
  const [cantidad, setCantidad] = useState('');
  const [costoUnit, setCostoUnit] = useState('');
  const [esInicial, setEsInicial] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  const prod = productosSucursal.find((p) => p.idProducto === idProducto);
  const cantNum = Number(cantidad.replace(',', '.')) || 0;
  const costoNum = Number(costoUnit.replace(',', '.')) || 0;
  const totalKg = prod ? (unidad === 'BOLSA' ? cantNum * prod.pesoBolsaKg : cantNum) : 0;
  const costoKg =
    prod && costoNum > 0
      ? unidad === 'BOLSA'
        ? Math.round((costoNum / prod.pesoBolsaKg) * 100) / 100
        : costoNum
      : 0;

  function handleSave() {
    setError(null);
    if (!prod) {
      setError('Seleccioná un producto.');
      return;
    }
    try {
      ingresarLote({
        idSucursal,
        idProducto: prod.idProducto,
        unidadIngreso: unidad,
        cantidad: cantNum,
        precioCompraUnitario: costoNum,
        esStockInicial: esInicial,
      });
      setSnack(`Lote cargado: +${totalKg.toFixed(2)} kg en ${prod.nombre}.`);
      setCantidad('');
      setCostoUnit('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar el lote.');
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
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
              Producto
            </Text>
            <View style={styles.chipsRow}>
              {productosSucursal.map((p) => (
                <Chip
                  key={p.idProducto}
                  selected={p.idProducto === idProducto}
                  onPress={() => setIdProducto(p.idProducto)}
                  style={styles.chip}
                >
                  {p.nombre} ({p.pesoBolsaKg}kg)
                </Chip>
              ))}
            </View>

            <Checkbox.Item
              label="Stock inicial"
              status={esInicial ? 'checked' : 'unchecked'}
              onPress={() => setEsInicial((v) => !v)}
              position="leading"
              style={styles.checkbox}
            />

            <SegmentedButtons
              value={unidad}
              onValueChange={(v) => setUnidad(v as 'BOLSA' | 'KG')}
              buttons={[
                { value: 'BOLSA', label: 'Bolsas' },
                { value: 'KG', label: 'Kg' },
              ]}
            />

            <TextInput
              label={unidad === 'BOLSA' ? 'Bolsas' : 'Kg'}
              value={cantidad}
              onChangeText={setCantidad}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />

            <TextInput
              label={unidad === 'BOLSA' ? 'Costo por bolsa ($)' : 'Costo por kg ($)'}
              value={costoUnit}
              onChangeText={setCostoUnit}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />

            <Text variant="bodyMedium" style={[styles.summary, styles.tabular]}>
              {totalKg.toFixed(2)} kg · ${costoKg.toLocaleString('es-AR')}/kg
            </Text>

            {error ? <Text style={styles.errText}>{error}</Text> : null}

            <Button mode="contained" onPress={handleSave} contentStyle={styles.btn}>
              Guardar lote
            </Button>
          </Card.Content>
        </Card>
      </ScrollView>

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3500}>
        {snack ?? ''}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  backBtn: { alignSelf: 'flex-start' },
  btn: { minHeight: 50 },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.borderSubtle },
  content: { gap: 12 },
  title: { color: COLORS.text, fontWeight: '700' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: COLORS.background },
  checkbox: { paddingHorizontal: 0 },
  input: { backgroundColor: COLORS.surface },
  summary: { color: COLORS.primary, fontWeight: '700' },
  tabular: { fontVariant: ['tabular-nums'] },
  errText: { color: COLORS.errText, fontWeight: '600' },
});
