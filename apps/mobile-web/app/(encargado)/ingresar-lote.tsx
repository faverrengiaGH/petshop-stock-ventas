import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Checkbox,
  Chip,
  Divider,
  SegmentedButtons,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { NuevoProductoDialog } from '../../src/components/NuevoProductoDialog';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { SearchablePicker } from '../../src/components/SearchablePicker';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

const MARGEN_PRESETS = [25, 35, 45, 60];

export default function IngresarLoteScreen() {
  const { usuario } = useAuth();
  const { stock, ingresarLote, actualizarPrecios } = useStore();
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
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [esInicial, setEsInicial] = useState(false);

  // Sección separada opcional: recalcular y actualizar precio de venta a partir del nuevo costo
  const [actualizarPrecio, setActualizarPrecio] = useState(false);
  const [margenPct, setMargenPct] = useState('35');
  const [nuevoPrecioBolsa, setNuevoPrecioBolsa] = useState('');
  const [nuevoPrecioKg, setNuevoPrecioKg] = useState('');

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
  const costoBolsaEquiv =
    prod && costoKg > 0 ? Math.round(costoKg * prod.pesoBolsaKg * 100) / 100 : 0;

  const margenActualConNuevoCosto =
    prod && costoBolsaEquiv > 0 && prod.precioVentaBolsa != null
      ? (((prod.precioVentaBolsa - costoBolsaEquiv) / costoBolsaEquiv) * 100).toFixed(1)
      : null;

  function recalcularPreciosDesdeMargen(pctStr: string, baseCostoBolsa = costoBolsaEquiv) {
    setMargenPct(pctStr);
    const pct = Number(pctStr.replace(',', '.'));
    if (!prod || !Number.isFinite(pct) || pct < 0 || baseCostoBolsa <= 0) return;
    const pBolsa = Math.round(baseCostoBolsa * (1 + pct / 100));
    const pKg = prod.precioVentaKg != null ? Math.round((pBolsa / prod.pesoBolsaKg) * 100) / 100 : null;
    setNuevoPrecioBolsa(String(pBolsa));
    setNuevoPrecioKg(pKg != null ? String(pKg) : '');
  }

  function handleCostoChange(val: string) {
    setCostoUnit(val);
    if (!prod) return;
    const num = Number(val.replace(',', '.')) || 0;
    const newCostoKg = unidad === 'BOLSA' ? num / prod.pesoBolsaKg : num;
    const newCostoBolsa = Math.round(newCostoKg * prod.pesoBolsaKg * 100) / 100;
    if (actualizarPrecio && newCostoBolsa > 0) {
      recalcularPreciosDesdeMargen(margenPct, newCostoBolsa);
    }
  }

  async function handleSave() {
    setError(null);
    if (!prod) {
      setError('Seleccioná un producto.');
      return;
    }
    const vtoClean = fechaVencimiento.trim();
    if (vtoClean && !/^\d{4}-\d{2}-\d{2}$/.test(vtoClean)) {
      setError('La fecha de vencimiento debe tener formato AAAA-MM-DD.');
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
        ...(vtoClean ? { fechaVencimiento: vtoClean } : {}),
      });

      if (actualizarPrecio) {
        const pBolsaVal = nuevoPrecioBolsa.trim()
          ? Number(nuevoPrecioBolsa.replace(',', '.'))
          : prod.precioVentaBolsa;
        const pKgVal = nuevoPrecioKg.trim()
          ? Number(nuevoPrecioKg.replace(',', '.'))
          : prod.precioVentaKg;
        await actualizarPrecios({
          idSucursal,
          idProducto: prod.idProducto,
          precioVentaBolsa: pBolsaVal,
          precioVentaKg: pKgVal,
          promocionPorcentaje: prod.promocionPorcentaje ?? null,
          stockMinimoKg: prod.stockMinimoKg,
        });
      }

      setSnack(
        actualizarPrecio
          ? `Lote (+${totalKg.toFixed(2)} kg) y precios de venta actualizados en ${prod.nombre}.`
          : `Lote cargado: +${totalKg.toFixed(2)} kg en ${prod.nombre}.`,
      );
      setCantidad('');
      setCostoUnit('');
      setFechaVencimiento('');
      setActualizarPrecio(false);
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
            <Text variant="titleMedium" style={styles.title}>
              1. Compra y costo del lote
            </Text>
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
              label={unidad === 'BOLSA' ? 'Cantidad de bolsas' : 'Cantidad en kg'}
              value={cantidad}
              onChangeText={setCantidad}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />

            <TextInput
              label={unidad === 'BOLSA' ? 'Costo de compra por bolsa ($)' : 'Costo de compra por kg ($)'}
              value={costoUnit}
              onChangeText={handleCostoChange}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />

            <TextInput
              label="Fecha de vencimiento (opcional, AAAA-MM-DD)"
              value={fechaVencimiento}
              onChangeText={setFechaVencimiento}
              placeholder="Ej: 2027-06-15"
              mode="outlined"
              style={styles.input}
            />

            <Text variant="bodyMedium" style={[styles.summary, styles.tabular]}>
              Ingreso: {totalKg.toFixed(2)} kg · Costo: ${costoBolsaEquiv.toLocaleString('es-AR')}/bolsa (${costoKg.toLocaleString('es-AR')}/kg)
            </Text>
          </Card.Content>
        </Card>

        {prod && costoBolsaEquiv > 0 ? (
          <Card mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <Text variant="titleMedium" style={styles.title}>
                2. Precio de venta y margen automático
              </Text>
              <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                Precio venta actual:{' '}
                {prod.precioVentaBolsa != null
                  ? `$${prod.precioVentaBolsa.toLocaleString('es-AR')}/bolsa`
                  : 'Sin precio bolsa'}
                {margenActualConNuevoCosto != null ? ` (margen actual: ${margenActualConNuevoCosto}%)` : ''}
              </Text>
              {margenActualConNuevoCosto != null && Number(margenActualConNuevoCosto) < 0 ? (
                <Text variant="bodySmall" style={styles.errText}>
                  Atención: el costo de este lote supera tu precio de venta actual.
                </Text>
              ) : null}

              <Pressable
                onPress={() => {
                  const next = !actualizarPrecio;
                  setActualizarPrecio(next);
                  if (next) recalcularPreciosDesdeMargen(margenPct, costoBolsaEquiv);
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: actualizarPrecio }}
                style={[styles.checkRow, actualizarPrecio && styles.checkRowActive]}
              >
                <Checkbox
                  status={actualizarPrecio ? 'checked' : 'unchecked'}
                  onPress={() => {
                    const next = !actualizarPrecio;
                    setActualizarPrecio(next);
                    if (next) recalcularPreciosDesdeMargen(margenPct, costoBolsaEquiv);
                  }}
                />
                <View style={styles.flex1}>
                  <Text variant="bodyLarge" style={styles.title}>
                    Recalcular y actualizar precio de venta
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    Aplicá un % de ganancia sobre el costo del lote para actualizar el mostrador.
                  </Text>
                </View>
              </Pressable>

              {actualizarPrecio ? (
                <>
                  <Divider style={styles.divider} />
                  <TextInput
                    label="Margen de ganancia (%)"
                    value={margenPct}
                    onChangeText={(v) => recalcularPreciosDesdeMargen(v)}
                    keyboardType="decimal-pad"
                    mode="outlined"
                    style={styles.input}
                  />
                  <View style={styles.chipsRow}>
                    {MARGEN_PRESETS.map((pct) => (
                      <Chip
                        key={pct}
                        selected={Number(margenPct) === pct}
                        onPress={() => recalcularPreciosDesdeMargen(String(pct))}
                      >
                        +{pct}%
                      </Chip>
                    ))}
                  </View>
                  <TextInput
                    label="Nuevo precio venta bolsa ($)"
                    value={nuevoPrecioBolsa}
                    onChangeText={setNuevoPrecioBolsa}
                    keyboardType="decimal-pad"
                    mode="outlined"
                    style={styles.input}
                  />
                  {prod.precioVentaKg != null ? (
                    <TextInput
                      label="Nuevo precio venta kg ($)"
                      value={nuevoPrecioKg}
                      onChangeText={setNuevoPrecioKg}
                      keyboardType="decimal-pad"
                      mode="outlined"
                      style={styles.input}
                    />
                  ) : null}
                </>
              ) : null}
            </Card.Content>
          </Card>
        ) : null}

        {error ? <Text style={styles.errText}>{error}</Text> : null}

        <Button mode="contained" onPress={handleSave} contentStyle={styles.btn}>
          {actualizarPrecio ? 'Guardar lote y precios' : 'Guardar lote'}
        </Button>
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
  divider: { backgroundColor: COLORS.borderSubtle },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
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
