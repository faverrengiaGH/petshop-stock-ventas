import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Checkbox, SegmentedButtons, Snackbar, Text, TextInput } from 'react-native-paper';
import { NuevoProductoDialog } from '../../src/components/NuevoProductoDialog';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { SearchablePicker } from '../../src/components/SearchablePicker';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

export default function IngresarLoteScreen() {
  const { usuario } = useAuth();
  const { stock, ingresarLote } = useStore();
  const { isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  const productosSucursal = useMemo(
    () => stock.filter((s) => s.idSucursal === idSucursal && s.activo),
    [stock, idSucursal],
  );

  const productOptions = useMemo(
    () =>
      productosSucursal.map((p) => ({
        value: String(p.idProducto),
        label: `${p.nombre} (${p.pesoBolsaKg}\u00A0kg)`,
        subtitle: `${p.marca} · Stock actual: ${p.cantidadDisponibleKg.toFixed(2)} kg`,
      })),
    [productosSucursal],
  );

  const [idProducto, setIdProducto] = useState<number>(productosSucursal[0]?.idProducto ?? 1);
  const [unidad, setUnidad] = useState<'BOLSA' | 'KG'>('BOLSA');
  const [cantidad, setCantidad] = useState('');
  const [costoUnit, setCostoUnit] = useState('');
  const [esInicial, setEsInicial] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);
  const [nuevoProdOpen, setNuevoProdOpen] = useState(false);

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

  async function handleSave() {
    setError(null);
    if (!prod) {
      setError('Seleccioná un producto.');
      return;
    }
    try {
      await ingresarLote({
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
            <SearchablePicker
              label="Producto"
              value={String(idProducto)}
              options={productOptions}
              onSelect={(val) => setIdProducto(Number(val))}
            />
            <Button
              mode="outlined"
              icon="plus"
              onPress={() => setNuevoProdOpen(true)}
              contentStyle={styles.btn}
            >
              Nuevo producto
            </Button>

            <Pressable
              onPress={() => setEsInicial((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: esInicial }}
              style={[styles.checkRow, esInicial && styles.checkRowActive]}
            >
              <Checkbox status={esInicial ? 'checked' : 'unchecked'} onPress={() => setEsInicial((v) => !v)} />
              <View style={styles.flex1}>
                <Text variant="bodyLarge" style={styles.title}>
                  Stock inicial (arranque de mes)
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  Marcá esta opción solo si cargás mercadería que ya tenías antes de usar la app.
                </Text>
              </View>
            </Pressable>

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

      <NuevoProductoDialog
        visible={nuevoProdOpen}
        idSucursal={idSucursal}
        onDismiss={() => setNuevoProdOpen(false)}
        onCreated={(created) => {
          setIdProducto(created.idProducto);
          setSnack(`Producto "${created.nombre}" creado y seleccionado.`);
        }}
      />

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3500}>
        {snack ?? ''}
      </Snackbar>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 50 },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 12 },
  flex1: { flex: 1 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.background,
    minHeight: 56,
  },
  checkRowActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.accent,
  },
  input: { backgroundColor: COLORS.surface },
  summary: { color: COLORS.primary, fontWeight: '700' },
  tabular: { fontVariant: ['tabular-nums'] },
  errText: { color: COLORS.errText, fontWeight: '600' },
});
