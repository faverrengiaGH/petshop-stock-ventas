import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Divider,
  Searchbar,
  SegmentedButtons,
  Snackbar,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import { FadedScrollView } from '../../../src/components/FadedScrollView';
import { ScreenBackground } from '../../../src/components/ScreenBackground';
import { StatusBadge } from '../../../src/components/StatusBadge';
import { ProductTitle } from '../../../src/components/WeightBadge';
import { useAuth } from '../../../src/context/AuthContext';
import { useStore } from '../../../src/context/StoreContext';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, LAYOUT, NEUMORPHIC, SPACING } from '../../../src/theme/theme';
import type { FormatoVenta, MetodoPago, StockSucursalItem, VentaItemInput } from '../../../src/types/api';

const METODOS_PAGO: { value: MetodoPago; label: string }[] = [
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'TRANSFERENCIA', label: 'Transferencia' },
  { value: 'DEBITO', label: 'Débito' },
  { value: 'CREDITO', label: 'Crédito' },
];

interface CartLine {
  producto: StockSucursalItem;
  formato: FormatoVenta;
  cantidad: number;
  kgDescontados: number;
  subtotal: number;
  subtotalManual?: number;
  descuentoEst: number;
  terminarBolsa: boolean;
  motivoCierreBolsa?: string;
}

const MOTIVOS_CIERRE_RAPIDOS = [
  'Bolsa vacía al finalizar venta',
  'Diferencia de pesaje',
  'Rotura o pérdida',
];

export default function VenderScreen() {
  const { usuario } = useAuth();
  const { stock, registrarVenta } = useStore();
  const { isLargeFont, isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [formato, setFormato] = useState<FormatoVenta>('KG');
  const [kgStr, setKgStr] = useState('0');
  const [gramosStr, setGramosStr] = useState('0');
  const [bolsasStr, setBolsasStr] = useState('1');
  const [precioEditStr, setPrecioEditStr] = useState('');
  const [terminarBolsaToggle, setTerminarBolsaToggle] = useState(false);
  const [motivoCierreBolsa, setMotivoCierreBolsa] = useState('Bolsa vacía al finalizar venta');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('EFECTIVO');
  const [snackMsg, setSnackMsg] = useState<string | null>(null);

  const disponibles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stock.filter(
      (s) =>
        s.idSucursal === idSucursal &&
        s.activo &&
        s.cantidadDisponibleKg > 0 &&
        (!q || s.nombre.toLowerCase().includes(q) || s.marca.toLowerCase().includes(q)),
    );
  }, [stock, idSucursal, query]);

  const selectedProd = useMemo(
    () => disponibles.find((p) => p.idProducto === selectedId) ?? null,
    [disponibles, selectedId],
  );

  function selectProduct(prod: StockSucursalItem) {
    setSelectedId(prod.idProducto);
    if (prod.precioVentaKg == null) {
      setFormato('BOLSA');
    } else {
      setFormato('KG');
    }
    setKgStr('0');
    setGramosStr('0');
    setBolsasStr('1');
    setTerminarBolsaToggle(false);
    setMotivoCierreBolsa('Bolsa vacía al finalizar venta');
  }

  function applyQuickKg(totalKg: number) {
    const whole = Math.floor(totalKg);
    const grams = Math.round((totalKg - whole) * 1000);
    setKgStr(String(whole));
    setGramosStr(String(grams));
  }

  function computeCurrentInput(): {
    cantidad: number;
    kgDescontados: number;
    subtotalLista: number;
    subtotalCalculado: number;
  } | null {
    if (!selectedProd) return null;
    const promo = selectedProd.promocionPorcentaje && selectedProd.promocionPorcentaje > 0 ? selectedProd.promocionPorcentaje : 0;
    const factor = 1 - promo / 100;
    if (formato === 'BOLSA') {
      const bolsas = parseInt(bolsasStr, 10);
      if (!Number.isFinite(bolsas) || bolsas <= 0 || selectedProd.precioVentaBolsa == null) return null;
      const subtotalLista = Math.round(bolsas * selectedProd.precioVentaBolsa * 100) / 100;
      const unitPromo = Math.round(selectedProd.precioVentaBolsa * factor * 100) / 100;
      return {
        cantidad: bolsas,
        kgDescontados: Number((bolsas * selectedProd.pesoBolsaKg).toFixed(3)),
        subtotalLista,
        subtotalCalculado: Math.round(bolsas * unitPromo * 100) / 100,
      };
    }
    const kg = Math.max(0, Number(kgStr.replace(',', '.')) || 0);
    const gr = Math.max(0, Number(gramosStr.replace(',', '.')) || 0);
    const totalKg = Number((kg + gr / 1000).toFixed(3));
    if (totalKg <= 0 || selectedProd.precioVentaKg == null) return null;
    const subtotalLista = Math.round(totalKg * selectedProd.precioVentaKg * 100) / 100;
    const unitPromo = Math.round(selectedProd.precioVentaKg * factor * 100) / 100;
    return {
      cantidad: totalKg,
      kgDescontados: totalKg,
      subtotalLista,
      subtotalCalculado: Math.round(totalKg * unitPromo * 100) / 100,
    };
  }

  const preview = computeCurrentInput();

  useEffect(() => {
    setPrecioEditStr(preview ? String(preview.subtotalCalculado) : '');
  }, [preview?.subtotalCalculado]);

  const precioEditNum = Number(precioEditStr.replace(',', '.'));
  const subtotalFinal =
    preview && Number.isFinite(precioEditNum) && precioEditNum > 0
      ? Math.round(precioEditNum * 100) / 100
      : preview?.subtotalCalculado ?? 0;

  function addToCart() {
    if (!selectedProd || !preview) {
      setSnackMsg('Ingresá una cantidad válida mayor a cero.');
      return;
    }
    const yaEnCarritoKg = cart
      .filter((c) => c.producto.idProducto === selectedProd.idProducto)
      .reduce((acc, c) => acc + c.kgDescontados, 0);

    if (yaEnCarritoKg + preview.kgDescontados > selectedProd.cantidadDisponibleKg + 1e-6) {
      setSnackMsg(
        `Stock insuficiente: quedan ${selectedProd.cantidadDisponibleKg.toFixed(2)} kg disponibles.`,
      );
      return;
    }

    if (terminarBolsaToggle && motivoCierreBolsa.trim().length < 3) {
      setSnackMsg('Indicá el motivo de cierre de bolsa (mín. 3 caracteres) para auditoría.');
      return;
    }

    const descuentoEst = Math.max(0, Math.round((preview.subtotalLista - subtotalFinal) * 100) / 100);
    setCart((prev) => [
      ...prev,
      {
        producto: selectedProd,
        formato,
        cantidad: preview.cantidad,
        kgDescontados: preview.kgDescontados,
        subtotal: subtotalFinal,
        subtotalManual: subtotalFinal !== preview.subtotalCalculado ? subtotalFinal : undefined,
        descuentoEst,
        terminarBolsa: terminarBolsaToggle,
        motivoCierreBolsa: terminarBolsaToggle ? motivoCierreBolsa.trim() : undefined,
      },
    ]);
    setSelectedId(null);
    setKgStr('0');
    setGramosStr('0');
    setBolsasStr('1');
    setTerminarBolsaToggle(false);
    setMotivoCierreBolsa('Bolsa vacía al finalizar venta');
  }

  function removeCartIndex(idx: number) {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  }

  const totalVenta = useMemo(
    () => Math.round(cart.reduce((acc, c) => acc + c.subtotal, 0) * 100) / 100,
    [cart],
  );
  const hasTerminarBolsa = useMemo(() => cart.some((c) => c.terminarBolsa), [cart]);

  async function confirmarVenta() {
    if (cart.length === 0) return;
    const items: VentaItemInput[] = cart.map((c) => ({
      idProducto: c.producto.idProducto,
      formato: c.formato,
      cantidad: c.cantidad,
      subtotalManual: c.subtotalManual,
      terminarBolsa: c.terminarBolsa,
      ...(c.terminarBolsa && c.motivoCierreBolsa
        ? { motivoCierreBolsa: c.motivoCierreBolsa }
        : {}),
    }));
    try {
      const venta = await registrarVenta(
        idSucursal,
        usuario?.nombre ?? 'Encargado',
        items,
        metodoPago,
      );
      setCart([]);
      setMetodoPago('EFECTIVO');
      setSnackMsg(
        hasTerminarBolsa
          ? `Venta #${venta.idVenta} registrada ($${venta.total.toLocaleString('es-AR')}) y bolsa cerrada.`
          : `Venta #${venta.idVenta} registrada por $${venta.total.toLocaleString('es-AR')}.`,
      );
    } catch (e) {
      setSnackMsg(e instanceof Error ? e.message : 'No se pudo registrar la venta.');
    }
  }

  const formatButtons = useMemo(() => {
    if (!selectedProd) return [];
    const btns: { value: FormatoVenta; label: string }[] = [];
    if (selectedProd.precioVentaKg != null) {
      btns.push({ value: 'KG', label: `Por Kg ($${selectedProd.precioVentaKg.toLocaleString('es-AR')})` });
    }
    if (selectedProd.precioVentaBolsa != null) {
      btns.push({
        value: 'BOLSA',
        label: `Bolsa ${selectedProd.pesoBolsaKg}kg ($${selectedProd.precioVentaBolsa.toLocaleString('es-AR')})`,
      });
    }
    return btns;
  }, [selectedProd]);

  const isDesktopWeb = Platform.OS === 'web' && isWideScreen;

  return (
    <ScreenBackground>
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <FadedScrollView
        variant="dark"
        hideFade={isDesktopWeb}
        style={styles.flex1}
        contentContainerStyle={[
          getPageScrollStyle(isWideScreen, 'encargado'),
          isDesktopWeb && styles.desktopScroll,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {isDesktopWeb ? (
          <View style={styles.topSearchWrap}>
            <Searchbar
              placeholder="Buscar producto o marca..."
              value={query}
              onChangeText={setQuery}
              style={styles.searchbar}
            />
          </View>
        ) : null}
        {selectedProd ? (
          <Card mode="outlined" style={styles.activeCard}>
            <Card.Content style={styles.cardContent}>
              <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                <View style={styles.flex1}>
                  <ProductTitle
                    nombre={selectedProd.nombre}
                    pesoBolsaKg={selectedProd.pesoBolsaKg}
                  />
                  <Text variant="bodyMedium" style={styles.muted}>
                    Stock disponible: {selectedProd.cantidadDisponibleKg.toFixed(2)} kg
                  </Text>
                </View>
                <Button compact onPress={() => setSelectedId(null)}>
                  Cambiar
                </Button>
              </View>

              {formatButtons.length > 1 ? (
                <SegmentedButtons
                  value={formato}
                  onValueChange={(v) => {
                    const next = v as FormatoVenta;
                    setFormato(next);
                    if (next === 'BOLSA') setTerminarBolsaToggle(false);
                  }}
                  buttons={formatButtons}
                />
              ) : (
                <Text variant="labelLarge" style={styles.onlyFormatText}>
                  Solo venta por bolsa cerrada ({selectedProd.pesoBolsaKg} kg · $
                  {selectedProd.precioVentaBolsa?.toLocaleString('es-AR')})
                </Text>
              )}

              {formato === 'KG' && selectedProd.precioVentaKg != null ? (
                <View style={styles.kgBox}>
                  <View style={[styles.kgRow, isLargeFont && styles.stackCol]}>
                    <TextInput
                      label="KG"
                      value={kgStr}
                      onChangeText={(t) => setKgStr(t.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      mode="outlined"
                      style={styles.kgInput}
                    />
                    <TextInput
                      label="Gramos"
                      value={gramosStr}
                      onChangeText={(t) => setGramosStr(t.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      mode="outlined"
                      style={styles.kgInput}
                    />
                  </View>
                  <View style={styles.chipsRow}>
                    {[
                      { label: '500 g', val: 0.5 },
                      { label: '1 kg', val: 1 },
                      { label: '2 kg', val: 2 },
                      { label: '5 kg', val: 5 },
                    ].map((q) => (
                      <Chip
                        key={q.label}
                        mode="outlined"
                        onPress={() => applyQuickKg(q.val)}
                        style={styles.quickChip}
                      >
                        {q.label}
                      </Chip>
                    ))}
                  </View>
                </View>
              ) : (
                <TextInput
                  label="Cantidad de bolsas enteras"
                  value={bolsasStr}
                  onChangeText={(t) => setBolsasStr(t.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  mode="outlined"
                  style={styles.input}
                />
              )}

              {formato === 'KG' && selectedProd.precioVentaKg != null ? (
                <View style={styles.cierreBolsaWrap}>
                  <View style={[styles.toggleBox, terminarBolsaToggle && styles.toggleBoxActive]}>
                    <View style={styles.flex1}>
                      <Text variant="bodyLarge" style={styles.prodTitle}>
                        Terminar bolsa
                      </Text>
                      <Text variant="bodySmall" style={styles.muted}>
                        Cierra la bolsa abierta y registra merma auditada
                      </Text>
                    </View>
                    <Switch
                      value={terminarBolsaToggle}
                      onValueChange={setTerminarBolsaToggle}
                      color={COLORS.warnText}
                    />
                  </View>
                  {terminarBolsaToggle ? (
                    <View style={styles.motivoCierreBox}>
                      <TextInput
                        label="Motivo de cierre de bolsa (obligatorio) *"
                        value={motivoCierreBolsa}
                        onChangeText={setMotivoCierreBolsa}
                        mode="outlined"
                        style={styles.input}
                      />
                      <View style={styles.chipsRow}>
                        {MOTIVOS_CIERRE_RAPIDOS.map((m) => (
                          <Chip
                            key={m}
                            selected={motivoCierreBolsa.trim() === m}
                            onPress={() => setMotivoCierreBolsa(m)}
                          >
                            {m}
                          </Chip>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <TextInput
                label="Total a cobrar ($ — editable para redondeo)"
                value={precioEditStr}
                onChangeText={setPrecioEditStr}
                keyboardType="decimal-pad"
                mode="outlined"
                style={styles.input}
              />

              <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                {preview ? `${preview.kgDescontados} kg` : '0 kg'}
                {preview && preview.subtotalLista > subtotalFinal
                  ? ` · Descuento/Redondeo: $${Math.round(preview.subtotalLista - subtotalFinal).toLocaleString('es-AR')}`
                  : ''}
              </Text>

              <Button
                mode="contained"
                icon="cart-plus"
                onPress={addToCart}
                disabled={!preview}
                contentStyle={styles.primaryBtn}
              >
                Agregar
              </Button>
            </Card.Content>
          </Card>
        ) : null}

        {cart.length > 0 ? (
          <Card mode="outlined" style={styles.cartCard}>
            <Card.Content style={styles.cardContent}>
              <Text variant="titleMedium" style={styles.prodTitle}>
                Venta en curso ({cart.length} {cart.length === 1 ? 'ítem' : 'ítems'})
              </Text>
              {cart.map((line, idx) => (
                <View key={`${line.producto.idProducto}-${idx}`} style={styles.cartItem}>
                  <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                    <View style={styles.flex1}>
                      <Text variant="bodyLarge" style={styles.prodTitle}>
                        {line.producto.nombre}
                        {line.terminarBolsa ? ' (Terminar bolsa)' : ''}
                      </Text>
                      <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                        {line.formato === 'BOLSA'
                          ? `${line.cantidad} bolsa(s) · ${line.kgDescontados} kg`
                          : `${line.kgDescontados} kg sueltos`}{' '}
                        · ${line.subtotal.toLocaleString('es-AR')}
                      </Text>
                      {line.terminarBolsa && line.motivoCierreBolsa ? (
                        <Text variant="bodySmall" style={styles.muted}>
                          Motivo cierre: {line.motivoCierreBolsa}
                        </Text>
                      ) : null}
                    </View>
                    <Button compact textColor={COLORS.errText} onPress={() => removeCartIndex(idx)}>
                      Quitar
                    </Button>
                  </View>
                  {idx < cart.length - 1 ? <Divider style={styles.divider} /> : null}
                </View>
              ))}
              <Divider style={styles.divider} />
              <Text variant="labelLarge" style={styles.prodTitle}>
                Método de pago
              </Text>
              <View style={styles.chipsRow}>
                {METODOS_PAGO.map((mp) => (
                  <Chip
                    key={mp.value}
                    selected={metodoPago === mp.value}
                    onPress={() => setMetodoPago(mp.value)}
                    style={[
                      styles.quickChip,
                      metodoPago === mp.value && { backgroundColor: COLORS.accent, borderColor: COLORS.primary },
                    ]}
                  >
                    {mp.label}
                  </Chip>
                ))}
              </View>
              <Text variant="headlineSmall" style={[styles.totalText, styles.tabular]}>
                Total: ${totalVenta.toLocaleString('es-AR')}
              </Text>
              <Button
                mode="contained"
                icon="check"
                onPress={confirmarVenta}
                contentStyle={styles.confirmBtn}
                labelStyle={styles.confirmLabel}
              >
                {hasTerminarBolsa ? 'Vender y terminar bolsa' : 'Confirmar venta'}
              </Button>
            </Card.Content>
          </Card>
        ) : null}

        <Text variant="titleSmall" style={styles.sectionTitle}>
          Productos disponibles ({disponibles.length})
        </Text>
        <View style={isDesktopWeb ? styles.desktopGrid : styles.mobileList}>
          {disponibles.map((prod) => (
            <Card
              key={prod.idProducto}
              mode="outlined"
              style={[styles.prodCard, isDesktopWeb && styles.prodCardDesktop]}
            >
              <Card.Content style={[styles.cardContent, isDesktopWeb && styles.cardContentDesktop]}>
                {isDesktopWeb ? (
                  <>
                    <View style={styles.prodInfoCol}>
                      <ProductTitle nombre={prod.nombre} pesoBolsaKg={prod.pesoBolsaKg} />
                      {prod.promocionPorcentaje ? (
                        <Text variant="labelMedium" style={styles.promoBadge}>
                          En promoción (-{prod.promocionPorcentaje}%)
                        </Text>
                      ) : null}
                      <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                        Stock: {prod.cantidadDisponibleKg.toFixed(2)} kg ·{' '}
                        {prod.precioVentaKg != null
                          ? `$${prod.precioVentaKg.toLocaleString('es-AR')}/kg`
                          : `Bolsa $${prod.precioVentaBolsa?.toLocaleString('es-AR')}`}
                      </Text>
                      <View style={styles.badgeWrap}>
                        <StatusBadge estado={prod.estadoStock} />
                      </View>
                    </View>
                    <Button
                      mode="outlined"
                      icon="plus"
                      onPress={() => selectProduct(prod)}
                      contentStyle={styles.selectBtnContent}
                      labelStyle={styles.selectBtnLabel}
                      style={[styles.selectBtn, styles.selectBtnFull]}
                    >
                      Seleccionar
                    </Button>
                  </>
                ) : (
                  <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                    <View style={[styles.flex1, styles.prodInfoCol]}>
                      <ProductTitle nombre={prod.nombre} pesoBolsaKg={prod.pesoBolsaKg} />
                      {prod.promocionPorcentaje ? (
                        <Text variant="labelMedium" style={styles.promoBadge}>
                          En promoción (-{prod.promocionPorcentaje}%)
                        </Text>
                      ) : null}
                      <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                        Stock: {prod.cantidadDisponibleKg.toFixed(2)} kg ·{' '}
                        {prod.precioVentaKg != null
                          ? `$${prod.precioVentaKg.toLocaleString('es-AR')}/kg`
                          : `Bolsa $${prod.precioVentaBolsa?.toLocaleString('es-AR')}`}
                      </Text>
                      <View style={styles.badgeWrap}>
                        <StatusBadge estado={prod.estadoStock} />
                      </View>
                    </View>
                    <Button
                      mode="outlined"
                      icon="plus"
                      onPress={() => selectProduct(prod)}
                      contentStyle={styles.selectBtnContent}
                      labelStyle={styles.selectBtnLabel}
                      style={styles.selectBtn}
                    >
                      Seleccionar
                    </Button>
                  </View>
                )}
              </Card.Content>
            </Card>
          ))}
        </View>
      </FadedScrollView>

      {!isDesktopWeb ? (
        <View style={[styles.bottomSearchDock, isWideScreen && styles.bottomSearchDockWide]}>
          <Searchbar
            placeholder="Buscar producto o marca..."
            value={query}
            onChangeText={setQuery}
            style={styles.searchbar}
          />
        </View>
      ) : null}
      </KeyboardAvoidingView>

      <Snackbar visible={snackMsg != null} onDismiss={() => setSnackMsg(null)} duration={3500}>
        {snackMsg ?? ''}
      </Snackbar>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  desktopScroll: { maxWidth: 1160 },
  topSearchWrap: { marginBottom: 4 },
  mobileList: { gap: SPACING.md },
  desktopGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
    alignItems: 'stretch',
  },
  prodCardDesktop: {
    flexBasis: '31%',
    flexGrow: 1,
    minWidth: 260,
  },
  cardContentDesktop: {
    flex: 1,
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  selectBtnFull: {
    width: '100%',
  },
  searchbar: {
    backgroundColor: COLORS.surface,
    ...NEUMORPHIC.card,
  },
  bottomSearchDock: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    width: '100%',
    maxWidth: LAYOUT.encargadoMaxWidth,
    alignSelf: 'center',
  },
  bottomSearchDockWide: {
    paddingHorizontal: SPACING.xl,
  },
  minBtn: { minHeight: 42 },
  selectBtn: {
    borderColor: COLORS.primary,
  },
  prodInfoCol: { gap: 4 },
  prodTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badgeWrap: { alignSelf: 'flex-start', marginTop: 4 },
  selectBtnContent: {
    minHeight: 40,
    paddingHorizontal: 8,
  },
  selectBtnLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  primaryBtn: { minHeight: 46 },
  confirmBtn: { minHeight: 48 },
  confirmLabel: { fontSize: 16, fontWeight: '700' },
  activeCard: {
    backgroundColor: COLORS.surface,
    ...NEUMORPHIC.card,
    borderColor: COLORS.primary,
    borderWidth: 1.5,
  },
  cartCard: {
    backgroundColor: COLORS.surface,
    ...NEUMORPHIC.card,
    borderColor: COLORS.primary,
    borderWidth: 1.5,
  },
  prodCard: {
    backgroundColor: COLORS.surface,
    ...NEUMORPHIC.card,
  },
  cardContent: { gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  stackCol: { flexDirection: 'column', alignItems: 'stretch' },
  flex1: { flex: 1 },
  prodTitle: { color: COLORS.text, fontWeight: '700' },
  promoBadge: {
    color: COLORS.primary,
    backgroundColor: COLORS.accent,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 2,
    fontWeight: '700',
  },
  muted: { color: COLORS.mutedText },
  tabular: { fontVariant: ['tabular-nums'] },
  onlyFormatText: { color: COLORS.primary, fontWeight: '700' },
  kgBox: { gap: 8 },
  kgRow: { flexDirection: 'row', gap: 10 },
  kgInput: { flex: 1, backgroundColor: COLORS.surface },
  input: { backgroundColor: COLORS.surface },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChip: { backgroundColor: COLORS.background, borderColor: COLORS.borderStrong },
  toggleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.background,
    minHeight: 56,
  },
  toggleBoxActive: {
    borderColor: COLORS.warnText,
    backgroundColor: COLORS.warnBg,
  },
  cierreBolsaWrap: { gap: 8 },
  motivoCierreBox: { gap: 6 },
  cartItem: { gap: 6 },
  divider: { backgroundColor: COLORS.borderSubtle },
  totalText: { color: COLORS.primary, fontWeight: '700' },
  sectionTitle: { color: COLORS.surface, fontWeight: '700', marginTop: 4 },
});
