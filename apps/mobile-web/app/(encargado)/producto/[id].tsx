import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Button, Card, Snackbar, Text, TextInput } from 'react-native-paper';
import { ScreenBackground } from '../../../src/components/ScreenBackground';
import { StatusBadge } from '../../../src/components/StatusBadge';
import { TerminarBolsaDialog } from '../../../src/components/TerminarBolsaDialog';
import { ProductTitle } from '../../../src/components/WeightBadge';
import { useAuth } from '../../../src/context/AuthContext';
import { useStore } from '../../../src/context/StoreContext';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../../src/theme/theme';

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
  const equivKg = (pKgNum ?? (pBolsaNum != null ? pBolsaNum / prod.pesoBolsaKg : null));
  const equivKgPromo = equivKg != null ? equivKg * factor : null;
  const margenPreview =
    ultimoCostoKg && equivKgPromo && ultimoCostoKg > 0
      ? (((equivKgPromo - ultimoCostoKg) / ultimoCostoKg) * 100).toFixed(1)
      : null;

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
            <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
              Último costo de compra:{' '}
              {ultimoCostoKg != null ? `$${ultimoCostoKg.toLocaleString('es-AR')}/kg` : 'Sin lotes registrados'}
            </Text>
          </Card.Content>
        </Card>

        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="titleMedium" style={styles.title}>
              Precios y mínimo
            </Text>
            <TextInput
              label="Precio bolsa ($)"
              value={precioBolsa}
              onChangeText={setPrecioBolsa}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Precio kg ($)"
              value={precioKg}
              onChangeText={setPrecioKg}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Mínimo (kg)"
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
              <Text variant="bodyMedium" style={[styles.marginText, styles.tabular]}>
                Margen: {margenPreview}%
              </Text>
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
              onPress={handleToggleActivo}
              textColor={prod.activo ? COLORS.warnText : COLORS.okText}
              contentStyle={styles.btn}
            >
              {prod.activo ? 'Dar de baja' : 'Reactivar'}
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
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  tabular: { fontVariant: ['tabular-nums'] },
  input: { backgroundColor: COLORS.surface },
  promoChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  marginText: { color: COLORS.okText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '600' },
  dangerBtn: { borderColor: COLORS.errText },
});
