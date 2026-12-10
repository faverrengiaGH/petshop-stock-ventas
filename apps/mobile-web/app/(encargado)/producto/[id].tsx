import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, Snackbar, Text, TextInput } from 'react-native-paper';
import { ScreenBackground } from '../../../src/components/ScreenBackground';
import { StatusBadge } from '../../../src/components/StatusBadge';
import { TerminarBolsaDialog } from '../../../src/components/TerminarBolsaDialog';
import { ProductTitle } from '../../../src/components/WeightBadge';
import { useAuth } from '../../../src/context/AuthContext';
import { useStore } from '../../../src/context/StoreContext';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../../src/theme/theme';

const MARGEN_PRESETS = [25, 35, 45, 60];

export default function ProductoDetalleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const idProducto = Number(id);
  const { usuario } = useAuth();
  const { isWideScreen } = useDeviceFontScale();
  const {
    stock,
    obtenerUltimoPrecioCompraKg,
    actualizarPrecios,
    toggleActivoProducto,
  } = useStore();
  const idSucursal = usuario?.idSucursal ?? 1;

  const prod = stock.find((s) => s.idSucursal === idSucursal && s.idProducto === idProducto);
  const ultimoCostoKg = obtenerUltimoPrecioCompraKg(idSucursal, idProducto);
  const ultimoCostoBolsa =
    prod && ultimoCostoKg != null ? Math.round(ultimoCostoKg * prod.pesoBolsaKg * 100) / 100 : null;

  const [margenInput, setMargenInput] = useState('');
  const [precioBolsa, setPrecioBolsa] = useState('');
  const [precioKg, setPrecioKg] = useState('');
  const [promoPct, setPromoPct] = useState('0');
  const [stockMin, setStockMin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);
  const [mermaOpen, setMermaOpen] = useState(false);

  useEffect(() => {
    if (prod) {
      setPrecioBolsa(prod.precioVentaBolsa != null ? String(prod.precioVentaBolsa) : '');
      setPrecioKg(prod.precioVentaKg != null ? String(prod.precioVentaKg) : '');
      setPromoPct(prod.promocionPorcentaje ? String(prod.promocionPorcentaje) : '0');
      setStockMin(String(prod.stockMinimoKg));
    }
  }, [prod?.idProducto, prod?.precioVentaBolsa, prod?.precioVentaKg, prod?.promocionPorcentaje, prod?.stockMinimoKg]);

  if (!prod) {
    return (
      <View style={styles.screen}>
        <View style={styles.scroll}>
          <Button mode="outlined" icon="arrow-left" onPress={() => router.back()} contentStyle={styles.btn}>
            Volver
          </Button>
          <Text variant="bodyLarge">Producto no disponible en esta sucursal.</Text>
        </View>
      </View>
    );
  }

  const pKgNum = precioKg.trim() ? Number(precioKg.replace(',', '.')) : null;
  const pBolsaNum = precioBolsa.trim() ? Number(precioBolsa.replace(',', '.')) : null;
  const promoNum = Math.max(0, Number(promoPct.replace(',', '.')) || 0);
  const factor = 1 - promoNum / 100;
  const equivKg = pKgNum ?? (pBolsaNum != null ? pBolsaNum / prod.pesoBolsaKg : null);
  const equivKgPromo = equivKg != null ? equivKg * factor : null;
  const margenPreview =
    ultimoCostoKg && equivKgPromo && ultimoCostoKg > 0
      ? (((equivKgPromo - ultimoCostoKg) / ultimoCostoKg) * 100).toFixed(1)
      : null;
  const gananciaBolsaPreview =
    ultimoCostoBolsa != null && pBolsaNum != null
      ? Math.round((pBolsaNum * factor - ultimoCostoBolsa) * 100) / 100
      : null;

  function aplicarMargen(pctStr: string) {
    setMargenInput(pctStr);
    const pct = Number(pctStr.replace(',', '.'));
    if (!prod || !Number.isFinite(pct) || pct < 0 || ultimoCostoBolsa == null || ultimoCostoBolsa <= 0) {
      return;
    }
    const calcBolsa = Math.round(ultimoCostoBolsa * (1 + pct / 100));
    setPrecioBolsa(String(calcBolsa));
    if (prod.precioVentaKg != null || precioKg.trim() !== '') {
      const calcKg = Math.round((calcBolsa / prod.pesoBolsaKg) * 100) / 100;
      setPrecioKg(String(calcKg));
    }
  }

  async function handleSave() {
    setError(null);
    if (pBolsaNum == null && pKgNum == null) {
      setError('Debe existir al menos un precio (por bolsa o por kg).');
      return;
    }
    if ((pBolsaNum != null && pBolsaNum <= 0) || (pKgNum != null && pKgNum <= 0)) {
      setError('Los precios deben ser mayores a cero.');
      return;
    }
    try {
      await actualizarPrecios({
        idSucursal,
        idProducto,
        precioVentaBolsa: pBolsaNum,
        precioVentaKg: pKgNum,
        promocionPorcentaje: promoNum > 0 ? promoNum : null,
        stockMinimoKg: Number(stockMin.replace(',', '.')) || 0,
      });
      setSnack('Precios y promoción actualizados.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo actualizar.');
    }
  }

  async function handleToggleActivo() {
    if (!prod) return;
    setError(null);
    try {
      await toggleActivoProducto(idSucursal, idProducto, !prod.activo);
      setSnack(prod.activo ? 'Producto dado de baja en esta sucursal.' : 'Producto reactivado.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo actualizar el estado del producto.');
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

        {/* Bloque 1: Ficha y Costo de compra de la bolsa */}
        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <ProductTitle
              nombre={prod.nombre}
              pesoBolsaKg={prod.pesoBolsaKg}
              variant="titleLarge"
            />
            <Text variant="bodyMedium" style={styles.muted}>
              {prod.marca} · {prod.categoria}
            </Text>
            <StatusBadge estado={prod.estadoStock} extraText={`${prod.cantidadDisponibleKg.toFixed(2)} kg`} />
            <Divider style={styles.divider} />
            <Text variant="labelLarge" style={styles.sectionTitle}>
              Costo de compra (último lote)
            </Text>
            {ultimoCostoKg != null && ultimoCostoBolsa != null ? (
              <Text variant="bodyLarge" style={[styles.costText, styles.tabular]}>
                ${ultimoCostoBolsa.toLocaleString('es-AR')} / bolsa · ${ultimoCostoKg.toLocaleString('es-AR')} / kg
              </Text>
            ) : (
              <Text variant="bodyMedium" style={styles.muted}>
                Sin lotes registrados todavía.
              </Text>
            )}
          </Card.Content>
        </Card>

        {/* Bloque 2: Precio de venta y cálculo automático por margen */}
        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="titleMedium" style={styles.title}>
              Precio de venta y margen automático
            </Text>

            {ultimoCostoBolsa != null ? (
              <>
                <TextInput
                  label="Calcular venta por margen de ganancia (%)"
                  value={margenInput}
                  onChangeText={aplicarMargen}
                  keyboardType="decimal-pad"
                  mode="outlined"
                  placeholder="Ej: 35 (calcula precio desde el costo)"
                  style={styles.input}
                />
                <View style={styles.promoChips}>
                  {MARGEN_PRESETS.map((pct) => (
                    <Chip
                      key={pct}
                      selected={Number(margenInput) === pct}
                      onPress={() => aplicarMargen(String(pct))}
                    >
                      +{pct}%
                    </Chip>
                  ))}
                </View>
              </>
            ) : null}

            <TextInput
              label="Precio venta bolsa ($)"
              value={precioBolsa}
              onChangeText={setPrecioBolsa}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Precio venta kg ($)"
              value={precioKg}
              onChangeText={setPrecioKg}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Stock mínimo de alerta (kg)"
              value={stockMin}
              onChangeText={setStockMin}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Promoción (% descuento)"
              value={promoPct}
              onChangeText={setPromoPct}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            <View style={styles.promoChips}>
              {[0, 5, 10, 15, 20].map((pct) => (
                <Chip
                  key={pct}
                  selected={promoNum === pct}
                  onPress={() => setPromoPct(String(pct))}
                >
                  {pct === 0 ? 'Sin promo' : `-${pct}%`}
                </Chip>
              ))}
            </View>

            {margenPreview != null ? (
              <View style={styles.marginBox}>
                <Text variant="bodyMedium" style={[styles.marginText, styles.tabular]}>
                  Margen efectivo: {margenPreview}%
                  {gananciaBolsaPreview != null
                    ? ` · Ganancia/bolsa: $${gananciaBolsaPreview.toLocaleString('es-AR')}`
                    : ''}
                </Text>
              </View>
            ) : null}

            {error ? <Text style={styles.errText}>{error}</Text> : null}

            <Button mode="contained" onPress={handleSave} contentStyle={styles.btn}>
              Guardar
            </Button>
          </Card.Content>
        </Card>

        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Button
              mode="outlined"
              icon="clipboard-check-outline"
              onPress={() => router.push(`/(encargado)/auditoria?idProducto=${prod.idProducto}`)}
              contentStyle={styles.btn}
            >
              Auditar stock físico / ajustar lote
            </Button>
            <Button
              mode="outlined"
              icon="package-variant-remove"
              textColor={COLORS.errText}
              onPress={() => setMermaOpen(true)}
              contentStyle={styles.btn}
              style={styles.dangerBtn}
            >
              Terminar bolsa
            </Button>
            <Button
              mode="outlined"
              icon={prod.activo ? 'archive-off-outline' : 'refresh'}
              onPress={handleToggleActivo}
              textColor={prod.activo ? COLORS.warnText : COLORS.okText}
              contentStyle={styles.btn}
            >
              {prod.activo ? 'Dar de baja' : 'Reactivar producto'}
            </Button>
          </Card.Content>
        </Card>
      </ScrollView>

      <TerminarBolsaDialog
        visible={mermaOpen}
        idSucursal={idSucursal}
        idProducto={prod.idProducto}
        productoNombre={prod.nombre}
        onDismiss={() => setMermaOpen(false)}
        onSuccess={(msg) => setSnack(msg)}
      />

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3500}>
        {snack ?? ''}
      </Snackbar>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 10 },
  sectionTitle: { color: COLORS.primary, fontWeight: '700' },
  costText: { color: COLORS.text, fontWeight: '700' },
  divider: { backgroundColor: COLORS.borderSubtle, marginVertical: 2 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  tabular: { fontVariant: ['tabular-nums'] },
  input: { backgroundColor: COLORS.surface },
  promoChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  marginBox: {
    backgroundColor: COLORS.okBg,
    borderColor: COLORS.okText,
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
  },
  marginText: { color: COLORS.okText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '600' },
  dangerBtn: { borderColor: COLORS.errText },
});
