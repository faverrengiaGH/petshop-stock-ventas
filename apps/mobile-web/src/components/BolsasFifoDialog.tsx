import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Dialog, IconButton, Portal, Text } from 'react-native-paper';
import { COLORS, NEUMORPHIC, RADIUS, SPACING } from '../theme/theme';
import type { LoteItem, StockSucursalItem } from '../types/api';
import { ProductTitle } from './WeightBadge';

interface Props {
  visible: boolean;
  producto: StockSucursalItem | null;
  lotes: LoteItem[];
  onDismiss: () => void;
}

/**
 * Muestra el desglose visual de bolsas/lotes activos en orden FIFO
 * con su precio de compra por bolsa y por kg.
 */
export function BolsasFifoDialog({ visible, producto, lotes, onDismiss }: Props) {
  const activeLotes = useMemo(() => {
    if (!producto) return [];
    return lotes
      .filter(
        (l) =>
          l.idSucursal === producto.idSucursal &&
          l.idProducto === producto.idProducto &&
          l.cantidadRestanteKg > 0,
      )
      .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote);
  }, [lotes, producto]);

  const totalValor = useMemo(
    () => activeLotes.reduce((acc, l) => acc + l.cantidadRestanteKg * l.precioCompraKg, 0),
    [activeLotes],
  );

  return (
    <Portal>
      <Dialog visible={visible && producto != null} onDismiss={onDismiss} style={styles.dialog}>
        <View style={styles.headerRow}>
          <Text variant="titleLarge" style={styles.headerTitle}>
            Bolsas y precios FIFO
          </Text>
          <IconButton
            icon="close"
            size={20}
            iconColor={COLORS.primary}
            accessibilityLabel="Cerrar"
            onPress={onDismiss}
            style={styles.closeBtn}
          />
        </View>

        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {producto ? (
              <>
                <ProductTitle nombre={producto.nombre} pesoBolsaKg={producto.pesoBolsaKg} />
                <View style={styles.summaryBox}>
                  <Text variant="bodyMedium" style={[styles.summaryText, styles.tabular]}>
                    Disponible: ~{producto.bolsasEquivalentes.toFixed(1)} bolsas (
                    {producto.cantidadDisponibleKg.toFixed(2)} kg)
                  </Text>
                  <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                    Valor FIFO restante: ${Math.round(totalValor).toLocaleString('es-AR')}
                  </Text>
                </View>

                {activeLotes.length === 0 ? (
                  <Text variant="bodyMedium" style={styles.muted}>
                    Sin lotes activos con saldo disponible.
                  </Text>
                ) : (
                  activeLotes.map((l, idx) => {
                    const bolsasRest = l.cantidadRestanteKg / producto.pesoBolsaKg;
                    const costoBolsa = Math.round(l.precioCompraKg * producto.pesoBolsaKg);
                    const pctRest =
                      l.cantidadIngresadaKg > 0
                        ? Math.min(100, Math.max(4, (l.cantidadRestanteKg / l.cantidadIngresadaKg) * 100))
                        : 100;

                    return (
                      <View
                        key={l.idLote}
                        style={[styles.loteCard, idx === 0 && styles.loteCardNext]}
                      >
                        <View style={styles.loteHeader}>
                          <Text variant="labelLarge" style={[styles.loteTitle, styles.tabular]}>
                            Lote #{l.idLote}
                          </Text>
                          {idx === 0 ? (
                            <View style={styles.fifoPill}>
                              <Text variant="labelSmall" style={styles.fifoPillText}>
                                Próximo en salir (FIFO)
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <Text variant="titleSmall" style={[styles.loteQty, styles.tabular]}>
                          ~{bolsasRest.toFixed(2)} bolsas ({l.cantidadRestanteKg.toFixed(2)} kg)
                        </Text>

                        <Text variant="bodyMedium" style={[styles.lotePrice, styles.tabular]}>
                          Costo: ${costoBolsa.toLocaleString('es-AR')}/bolsa · $
                          {l.precioCompraKg.toLocaleString('es-AR')}/kg
                        </Text>

                        <View style={styles.progressTrack}>
                          <View style={[styles.progressFill, { width: `${pctRest}%` }]} />
                        </View>

                        <Text variant="bodySmall" style={styles.muted}>
                          Ingreso: {l.fechaIngreso}
                          {l.esStockInicial ? ' · Stock inicial' : ''} · De{' '}
                          {l.cantidadIngresadaKg.toFixed(2)} kg
                        </Text>
                      </View>
                    );
                  })
                )}
              </>
            ) : null}
          </ScrollView>
        </Dialog.ScrollArea>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    backgroundColor: COLORS.surface,
    ...NEUMORPHIC.card,
    borderRadius: RADIUS.tile,
    paddingBottom: SPACING.md,
    width: '92%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  headerTitle: {
    color: COLORS.text,
    fontWeight: '700',
    flex: 1,
  },
  closeBtn: {
    margin: 0,
    backgroundColor: COLORS.accent,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    borderRadius: RADIUS.control,
  },
  scrollArea: {
    maxHeight: 460,
    borderTopWidth: 0,
    borderBottomWidth: 0,
    paddingHorizontal: SPACING.xl,
  },
  scrollContent: {
    gap: SPACING.md,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  summaryBox: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: SPACING.md,
    gap: 2,
  },
  summaryText: {
    color: COLORS.text,
    fontWeight: '700',
  },
  loteCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: '#B5CECA',
    padding: SPACING.md,
    gap: 6,
  },
  loteCardNext: {
    borderColor: COLORS.primary,
    borderWidth: 1.5,
  },
  loteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  loteTitle: {
    color: COLORS.text,
    fontWeight: '700',
  },
  fifoPill: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.secondary,
    borderWidth: 1,
    borderRadius: RADIUS.badge,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  fifoPillText: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  loteQty: {
    color: COLORS.text,
    fontWeight: '700',
  },
  lotePrice: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.background,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.secondary,
    borderRadius: 3,
  },
  muted: {
    color: COLORS.mutedText,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
