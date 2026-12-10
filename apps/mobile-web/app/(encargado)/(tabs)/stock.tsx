import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Searchbar, Snackbar, Text } from 'react-native-paper';
import { BolsasFifoDialog } from '../../../src/components/BolsasFifoDialog';
import { FadedScrollView } from '../../../src/components/FadedScrollView';
import { NuevoProductoDialog } from '../../../src/components/NuevoProductoDialog';
import { ScreenBackground } from '../../../src/components/ScreenBackground';
import { StatusBadge } from '../../../src/components/StatusBadge';
import { ProductTitle } from '../../../src/components/WeightBadge';
import { useAuth } from '../../../src/context/AuthContext';
import { useStore } from '../../../src/context/StoreContext';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, LAYOUT, NEUMORPHIC, RADIUS, SPACING } from '../../../src/theme/theme';
import type { StockSucursalItem } from '../../../src/types/api';

type Filtro = 'TODOS' | 'BAJO' | 'INACTIVOS';

export default function StockScreen() {
  const { usuario } = useAuth();
  const { stock, lotes } = useStore();
  const { isLargeFont, isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  const valorizacionTotal = useMemo(
    () =>
      lotes
        .filter((l) => l.idSucursal === idSucursal && l.cantidadRestanteKg > 0)
        .reduce((acc, l) => acc + l.cantidadRestanteKg * l.precioCompraKg, 0),
    [lotes, idSucursal],
  );

  const [query, setQuery] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('TODOS');
  const [dialogVisible, setDialogVisible] = useState(false);
  const [bolsasProdId, setBolsasProdId] = useState<number | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  const bolsasProd = useMemo(
    () =>
      bolsasProdId != null
        ? stock.find((s) => s.idSucursal === idSucursal && s.idProducto === bolsasProdId) ?? null
        : null,
    [stock, idSucursal, bolsasProdId],
  );

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stock.filter((s) => {
      if (s.idSucursal !== idSucursal) return false;
      if (filtro === 'INACTIVOS') {
        if (s.activo) return false;
      } else {
        if (!s.activo) return false;
        if (filtro === 'BAJO' && s.estadoStock !== 'BAJO' && s.estadoStock !== 'AGOTADO') return false;
      }
      return !q || s.nombre.toLowerCase().includes(q) || s.marca.toLowerCase().includes(q);
    });
  }, [stock, idSucursal, filtro, query]);

  const isDesktopWeb = Platform.OS === 'web' && isWideScreen;

  return (
    <ScreenBackground variant="light">
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <FadedScrollView
        variant="light"
        hideFade={isDesktopWeb}
        style={styles.flex1}
        contentContainerStyle={[
          getPageScrollStyle(isWideScreen, 'encargado'),
          isDesktopWeb && styles.desktopScroll,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {isDesktopWeb ? (
          <View style={styles.desktopToolbar}>
            <Searchbar
              placeholder="Buscar producto o marca..."
              value={query}
              onChangeText={setQuery}
              style={[styles.searchbar, styles.flex1]}
            />
            <Button
              mode="contained"
              icon="plus-box-outline"
              buttonColor={COLORS.accent}
              textColor={COLORS.text}
              onPress={() => router.push('/(encargado)/ingresar-lote')}
              contentStyle={styles.btn}
              style={[styles.dockBtn, styles.primaryDockBtn]}
            >
              Cargar lote
            </Button>
            <Button
              mode="outlined"
              icon="plus"
              textColor={COLORS.text}
              onPress={() => setDialogVisible(true)}
              contentStyle={styles.btn}
              style={[styles.outlinedLightBtn, styles.dockBtn]}
            >
              Nuevo producto
            </Button>
          </View>
        ) : null}

        <View style={isDesktopWeb ? styles.quickCardsRow : styles.quickCardsCol}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver valorización FIFO"
            onPress={() => router.push('/(encargado)/valorizacion')}
            style={({ pressed }) => [
              styles.valorizacionCard,
              isDesktopWeb && styles.flex1,
              pressed && NEUMORPHIC.tilePressed,
            ]}
          >
            <View style={styles.valorizacionLeft}>
              <MaterialCommunityIcons
                name="calculator-variant-outline"
                size={22}
                color={COLORS.primary}
              />
              <View style={styles.flex1}>
                <Text variant="titleSmall" style={styles.title}>
                  Valorización FIFO · ${Math.round(valorizacionTotal).toLocaleString('es-AR')}
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  Costo total del stock por lote
                </Text>
              </View>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={22}
              color={COLORS.mutedText}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir auditoría de stock físico"
            onPress={() => router.push('/(encargado)/auditoria')}
            style={({ pressed }) => [
              styles.valorizacionCard,
              isDesktopWeb && styles.flex1,
              pressed && NEUMORPHIC.tilePressed,
            ]}
          >
            <View style={styles.valorizacionLeft}>
              <MaterialCommunityIcons
                name="clipboard-check-outline"
                size={22}
                color={COLORS.primary}
              />
              <View style={styles.flex1}>
                <Text variant="titleSmall" style={styles.title}>
                  Auditoría de stock y ajustes
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  Recuento físico vs. virtual, ajuste de lotes e historial
                </Text>
              </View>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={22}
              color={COLORS.mutedText}
            />
          </Pressable>
        </View>

        <View style={styles.chipsRow}>
          <Chip
            selected={filtro === 'TODOS'}
            selectedColor={COLORS.primary}
            onPress={() => setFiltro('TODOS')}
            style={[styles.chip, filtro === 'TODOS' && styles.chipSelected]}
          >
            Activos
          </Chip>
          <Chip
            selected={filtro === 'BAJO'}
            selectedColor={COLORS.primary}
            onPress={() => setFiltro('BAJO')}
            style={[styles.chip, filtro === 'BAJO' && styles.chipSelected]}
          >
            Stock bajo
          </Chip>
          <Chip
            selected={filtro === 'INACTIVOS'}
            selectedColor={COLORS.primary}
            onPress={() => setFiltro('INACTIVOS')}
            style={[styles.chip, filtro === 'INACTIVOS' && styles.chipSelected]}
          >
            Inactivos
          </Chip>
        </View>

        {items.length === 0 ? (
          <Card mode="outlined" style={styles.card}>
            <Card.Content>
              <Text variant="bodyLarge" style={styles.muted}>
                Sin productos para el filtro seleccionado.
              </Text>
            </Card.Content>
          </Card>
        ) : (
          <View style={isDesktopWeb ? styles.desktopGrid : styles.mobileList}>
            {items.map((prod) => (
              <Card
                key={prod.idProducto}
                mode="outlined"
                style={[styles.card, isDesktopWeb && styles.cardDesktop]}
              >
                <Card.Content style={[styles.content, isDesktopWeb && styles.cardContentDesktop]}>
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
                          Stock: {prod.cantidadDisponibleKg.toFixed(2)} kg (~{prod.bolsasEquivalentes.toFixed(1)} bolsas)
                        </Text>
                        <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                          {prod.precioVentaBolsa != null
                            ? `Bolsa $${prod.precioVentaBolsa.toLocaleString('es-AR')}`
                            : 'Sin venta por bolsa'}{' '}
                          ·{' '}
                          {prod.precioVentaKg != null
                            ? `Kg $${prod.precioVentaKg.toLocaleString('es-AR')}`
                            : 'Solo bolsa cerrada'}
                        </Text>
                        <View style={styles.badgeWrap}>
                          <StatusBadge estado={prod.estadoStock} />
                        </View>
                      </View>
                      <View style={styles.cardActionsRow}>
                        <Button
                          mode="outlined"
                          icon="package-variant-closed"
                          onPress={() => setBolsasProdId(prod.idProducto)}
                          contentStyle={styles.cardActionContent}
                          style={[styles.cardActionBtn, styles.flex1]}
                        >
                          Ver bolsas
                        </Button>
                        <Button
                          mode="outlined"
                          icon="pencil-outline"
                          onPress={() => router.push(`/(encargado)/producto/${prod.idProducto}`)}
                          contentStyle={styles.cardActionContent}
                          style={[styles.cardActionBtn, styles.flex1]}
                        >
                          Editar
                        </Button>
                      </View>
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
                          Stock: {prod.cantidadDisponibleKg.toFixed(2)} kg (~{prod.bolsasEquivalentes.toFixed(1)} bolsas)
                        </Text>
                        <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                          {prod.precioVentaBolsa != null
                            ? `Bolsa $${prod.precioVentaBolsa.toLocaleString('es-AR')}`
                            : 'Sin venta por bolsa'}{' '}
                          ·{' '}
                          {prod.precioVentaKg != null
                            ? `Kg $${prod.precioVentaKg.toLocaleString('es-AR')}`
                            : 'Solo bolsa cerrada'}
                        </Text>
                        <View style={styles.badgeWrap}>
                          <StatusBadge estado={prod.estadoStock} />
                        </View>
                      </View>
                      <View style={[styles.cardActionsCol, isLargeFont && styles.cardActionsRow]}>
                        <Button
                          mode="outlined"
                          icon="package-variant-closed"
                          onPress={() => setBolsasProdId(prod.idProducto)}
                          contentStyle={styles.cardActionContent}
                          style={styles.cardActionBtn}
                        >
                          Ver bolsas
                        </Button>
                        <Button
                          mode="outlined"
                          icon="pencil-outline"
                          onPress={() => router.push(`/(encargado)/producto/${prod.idProducto}`)}
                          contentStyle={styles.cardActionContent}
                          style={styles.cardActionBtn}
                        >
                          Editar
                        </Button>
                      </View>
                    </View>
                  )}
                </Card.Content>
              </Card>
            ))}
          </View>
        )}
      </FadedScrollView>

      {!isDesktopWeb ? (
        <View style={[styles.bottomSearchDock, isWideScreen && styles.bottomSearchDockWide]}>
          <View style={[styles.actionsRow, isLargeFont && styles.stackCol]}>
            <Button
              mode="contained"
              icon="plus-box-outline"
              buttonColor={COLORS.accent}
              textColor={COLORS.text}
              onPress={() => router.push('/(encargado)/ingresar-lote')}
              contentStyle={styles.btn}
              style={[styles.flex1, styles.dockBtn, styles.primaryDockBtn]}
            >
              Cargar lote
            </Button>
            <Button
              mode="outlined"
              icon="plus"
              textColor={COLORS.text}
              onPress={() => setDialogVisible(true)}
              contentStyle={styles.btn}
              style={[styles.flex1, styles.outlinedLightBtn, styles.dockBtn]}
            >
              Nuevo producto
            </Button>
          </View>
          <Searchbar
            placeholder="Buscar producto o marca..."
            value={query}
            onChangeText={setQuery}
            style={styles.searchbar}
          />
        </View>
      ) : null}
      </KeyboardAvoidingView>

      <BolsasFifoDialog
        visible={bolsasProd != null}
        producto={bolsasProd}
        lotes={lotes}
        onDismiss={() => setBolsasProdId(null)}
        onAdjusted={(msg) => setSnack(msg)}
      />

      <NuevoProductoDialog
        visible={dialogVisible}
        idSucursal={idSucursal}
        onDismiss={() => setDialogVisible(false)}
        onCreated={(created) =>
          setSnack(`Producto "${created.nombre}" creado. Ahora podés ingresar su primer lote.`)
        }
      />

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3500}>
        {snack ?? ''}
      </Snackbar>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  desktopScroll: { maxWidth: 1160 },
  desktopToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  quickCardsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  quickCardsCol: {
    gap: SPACING.md,
  },
  mobileList: { gap: SPACING.md },
  desktopGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
    alignItems: 'stretch',
  },
  cardDesktop: {
    flexBasis: '31%',
    flexGrow: 1,
    minWidth: 270,
  },
  cardContentDesktop: {
    flex: 1,
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  searchbar: {
    backgroundColor: COLORS.surface,
    ...NEUMORPHIC.card,
  },
  bottomSearchDock: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    gap: SPACING.sm,
    width: '100%',
    maxWidth: LAYOUT.encargadoMaxWidth,
    alignSelf: 'center',
  },
  bottomSearchDockWide: {
    paddingHorizontal: SPACING.xl,
  },
  valorizacionCard: {
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    minHeight: 56,
    ...NEUMORPHIC.card,
  },
  valorizacionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  actionsRow: { flexDirection: 'row', gap: SPACING.sm },
  stackCol: { flexDirection: 'column', alignItems: 'stretch' },
  flex1: { flex: 1 },
  dockBtn: { borderRadius: RADIUS.control },
  primaryDockBtn: { borderWidth: 1, borderColor: COLORS.secondary },
  outlinedLightBtn: { backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 42 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: COLORS.surface, borderColor: '#98B6B1', borderWidth: 1 },
  chipSelected: { backgroundColor: COLORS.accent, borderColor: COLORS.primary },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.card },
  content: { gap: SPACING.sm },
  prodInfoCol: { gap: 4 },
  prodTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badgeWrap: { alignSelf: 'flex-start', marginTop: 4 },
  cardActionsCol: { gap: SPACING.xs, alignItems: 'stretch' },
  cardActionsRow: { flexDirection: 'row', flexWrap: 'wrap' },
  cardActionBtn: { borderRadius: RADIUS.control, borderColor: COLORS.primary },
  cardActionContent: { minHeight: 40, paddingHorizontal: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  title: { color: COLORS.text, fontWeight: '700' },
  promoBadge: {
    color: COLORS.primary,
    backgroundColor: COLORS.accent,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginVertical: 2,
    fontWeight: '700',
  },
  muted: { color: COLORS.mutedText },
  tabular: { fontVariant: ['tabular-nums'] },
});
