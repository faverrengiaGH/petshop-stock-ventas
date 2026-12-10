import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Dialog, Divider, Portal, Text, TextInput } from 'react-native-paper';
import { useStore } from '../context/StoreContext';
import { COLORS } from '../theme/theme';
import type { StockSucursalItem } from '../types/api';
import { SearchablePicker } from './SearchablePicker';

interface Props {
  visible: boolean;
  idSucursal: number;
  onDismiss: () => void;
  onCreated: (producto: StockSucursalItem) => void;
}

const MARGEN_PRESETS = [25, 35, 45, 60];

export function NuevoProductoDialog({ visible, idSucursal, onDismiss, onCreated }: Props) {
  const { marcas, categorias, registrarMarca, registrarCategoria, crearProductoEnSucursal } = useStore();

  const [nombre, setNombre] = useState('');
  const [marca, setMarca] = useState(marcas[0] ?? 'Purina');
  const [categoria, setCategoria] = useState(categorias[0] ?? 'Perros');
  const [pesoBolsa, setPesoBolsa] = useState('20');

  // Sección separada: Costo de compra de cada bolsa
  const [costoBolsa, setCostoBolsa] = useState('');
  const [bolsasIniciales, setBolsasIniciales] = useState('');

  // Sección separada: Precio de venta y margen automático
  const [margenPct, setMargenPct] = useState('');
  const [precioBolsa, setPrecioBolsa] = useState('');
  const [precioKg, setPrecioKg] = useState('');
  const [stockMin, setStockMin] = useState('10');

  const [formErr, setFormErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pBolsaNum = Number(pesoBolsa.replace(',', '.')) || 0;
  const costoBolsaNum = Number(costoBolsa.replace(',', '.')) || 0;
  const costoKgCalc =
    pBolsaNum > 0 && costoBolsaNum > 0 ? Math.round((costoBolsaNum / pBolsaNum) * 100) / 100 : 0;

  const vBolsaNum = precioBolsa.trim() ? Number(precioBolsa.replace(',', '.')) : null;
  const vKgNum = precioKg.trim() ? Number(precioKg.replace(',', '.')) : null;

  const margenActualBolsa =
    costoBolsaNum > 0 && vBolsaNum != null && vBolsaNum > 0
      ? (((vBolsaNum - costoBolsaNum) / costoBolsaNum) * 100).toFixed(1)
      : null;

  function aplicarMargen(pctStr: string) {
    setMargenPct(pctStr);
    const pct = Number(pctStr.replace(',', '.'));
    if (!Number.isFinite(pct) || pct < 0 || costoBolsaNum <= 0 || pBolsaNum <= 0) return;
    const calcBolsa = Math.round(costoBolsaNum * (1 + pct / 100));
    const calcKg = Math.round((calcBolsa / pBolsaNum) * 100) / 100;
    setPrecioBolsa(String(calcBolsa));
    setPrecioKg(String(calcKg));
  }

  function handleCostoBolsaChange(val: string) {
    setCostoBolsa(val);
    const newCosto = Number(val.replace(',', '.'));
    const pct = Number(margenPct.replace(',', '.'));
    if (
      margenPct.trim() !== '' &&
      Number.isFinite(pct) &&
      pct >= 0 &&
      newCosto > 0 &&
      pBolsaNum > 0
    ) {
      const calcBolsa = Math.round(newCosto * (1 + pct / 100));
      const calcKg = Math.round((calcBolsa / pBolsaNum) * 100) / 100;
      setPrecioBolsa(String(calcBolsa));
      setPrecioKg(String(calcKg));
    }
  }

  async function handleCreate() {
    setFormErr(null);
    const pBolsa = Number(pesoBolsa.replace(',', '.'));
    const vBolsa = precioBolsa.trim() ? Number(precioBolsa.replace(',', '.')) : null;
    const vKg = precioKg.trim() ? Number(precioKg.replace(',', '.')) : null;
    const sMin = Number(stockMin.replace(',', '.')) || 0;
    const cBolsa = costoBolsa.trim() ? Number(costoBolsa.replace(',', '.')) : null;
    const bInit = bolsasIniciales.trim() ? Number(bolsasIniciales.replace(',', '.')) : null;

    if (!nombre.trim() || !Number.isFinite(pBolsa) || pBolsa <= 0) {
      setFormErr('Ingresá nombre y peso de bolsa mayor a cero.');
      return;
    }
    if (vBolsa == null && vKg == null) {
      setFormErr('Definí al menos un precio de venta (por bolsa o por kg).');
      return;
    }
    if (bInit != null && bInit > 0 && (cBolsa == null || cBolsa <= 0)) {
      setFormErr('Para cargar stock inicial debés ingresar el costo de compra por bolsa.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await crearProductoEnSucursal({
        idSucursal,
        nombre,
        marca,
        categoria,
        pesoBolsaKg: pBolsa,
        precioVentaBolsa: vBolsa,
        precioVentaKg: vKg,
        stockMinimoKg: sMin,
        costoBolsaCompra: cBolsa,
        cantidadInicialBolsas: bInit,
        esStockInicial: true,
      });
      setNombre('');
      setCostoBolsa('');
      setBolsasIniciales('');
      setMargenPct('');
      setPrecioBolsa('');
      setPrecioKg('');
      onDismiss();
      onCreated(created);
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : 'No se pudo crear el producto.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>Nuevo producto</Dialog.Title>
        <Dialog.ScrollArea style={styles.dialogScroll}>
          <ScrollView contentContainerStyle={styles.dialogContent} keyboardShouldPersistTaps="handled">
            <Text variant="labelLarge" style={styles.sectionTitle}>
              1. Catálogo
            </Text>
            <TextInput label="Nombre *" value={nombre} onChangeText={setNombre} mode="outlined" style={styles.input} />
            <SearchablePicker
              label="Marca *"
              value={marca}
              options={marcas.map((m) => ({ value: m, label: m }))}
              allowCreate
              onSelect={setMarca}
              onCreateNew={registrarMarca}
            />
            <SearchablePicker
              label="Categoría *"
              value={categoria}
              options={categorias.map((c) => ({ value: c, label: c }))}
              allowCreate
              onSelect={setCategoria}
              onCreateNew={registrarCategoria}
            />
            <TextInput
              label="Peso bolsa (kg) *"
              value={pesoBolsa}
              onChangeText={setPesoBolsa}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />

            <Divider style={styles.divider} />
            <Text variant="labelLarge" style={styles.sectionTitle}>
              2. Costo de compra (bolsa)
            </Text>
            <TextInput
              label="Costo de compra por bolsa ($)"
              value={costoBolsa}
              onChangeText={handleCostoBolsaChange}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            {costoKgCalc > 0 ? (
              <Text variant="bodySmall" style={[styles.helperText, styles.tabular]}>
                Costo equivalente: ${costoKgCalc.toLocaleString('es-AR')}/kg
              </Text>
            ) : null}
            <TextInput
              label="Stock inicial en bolsas (opcional)"
              value={bolsasIniciales}
              onChangeText={setBolsasIniciales}
              keyboardType="decimal-pad"
              mode="outlined"
              placeholder="Ej: 5 (crea el lote inicial con este costo)"
              style={styles.input}
            />

            <Divider style={styles.divider} />
            <Text variant="labelLarge" style={styles.sectionTitle}>
              3. Precio de venta y margen automático
            </Text>
            <TextInput
              label="Margen de ganancia deseado (%)"
              value={margenPct}
              onChangeText={aplicarMargen}
              keyboardType="decimal-pad"
              mode="outlined"
              placeholder="Ej: 35 (calcula precios desde el costo)"
              disabled={costoBolsaNum <= 0}
              style={styles.input}
            />
            {costoBolsaNum > 0 ? (
              <View style={styles.chipsRow}>
                {MARGEN_PRESETS.map((pct) => (
                  <Chip
                    key={pct}
                    selected={Number(margenPct) === pct}
                    onPress={() => aplicarMargen(String(pct))}
                  >
                    +{pct}%
                  </Chip>
                ))}
              </View>
            ) : (
              <Text variant="bodySmall" style={styles.muted}>
                Ingresá el costo por bolsa arriba para calcular los precios automáticamente por margen.
              </Text>
            )}

            <TextInput
              label="Precio venta bolsa ($)"
              value={precioBolsa}
              onChangeText={setPrecioBolsa}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Precio venta kg ($) — dejar vacío si es solo bolsa"
              value={precioKg}
              onChangeText={setPrecioKg}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            {margenActualBolsa != null ? (
              <Text variant="bodyMedium" style={[styles.marginPreview, styles.tabular]}>
                Ganancia estimada por bolsa: ${(vBolsaNum! - costoBolsaNum).toLocaleString('es-AR')} ({margenActualBolsa}%)
              </Text>
            ) : null}

            <TextInput
              label="Stock mínimo de alerta (kg)"
              value={stockMin}
              onChangeText={setStockMin}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            {formErr ? <Text style={styles.errText}>{formErr}</Text> : null}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onDismiss} disabled={submitting}>
            Cancelar
          </Button>
          <Button mode="contained" onPress={handleCreate} loading={submitting} disabled={submitting}>
            Crear
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    backgroundColor: COLORS.surface,
    maxHeight: '88%',
    width: '92%',
    maxWidth: 540,
    alignSelf: 'center',
    borderRadius: 12,
  },
  dialogScroll: { paddingHorizontal: 0 },
  dialogContent: { padding: 16, gap: 10 },
  sectionTitle: { color: COLORS.primary, fontWeight: '700', marginTop: 2 },
  divider: { backgroundColor: COLORS.borderSubtle, marginVertical: 4 },
  input: { backgroundColor: COLORS.surface },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  helperText: { color: COLORS.primary, fontWeight: '600' },
  marginPreview: { color: COLORS.okText, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  tabular: { fontVariant: ['tabular-nums'] },
  errText: { color: COLORS.errText, fontWeight: '600' },
});
