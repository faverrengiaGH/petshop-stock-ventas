import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Dialog, IconButton, Portal, Text, TextInput } from 'react-native-paper';
import { useStore } from '../context/StoreContext';
import { COLORS, NEUMORPHIC, RADIUS, SPACING } from '../theme/theme';
import type { LoteItem, StockSucursalItem } from '../types/api';
import { ProductTitle } from './WeightBadge';

const MOTIVOS_RAPIDOS = [
  'Recuento físico',
  'Diferencia de balanza',
  'Rotura / pérdida',
  'Error de carga',
];

interface Props {
  visible: boolean;
  producto: StockSucursalItem | null;
  lotes: LoteItem[];
  onDismiss: () => void;
  onAdjusted?: (msg: string) => void;
}

/**
 * Muestra el desglose visual de bolsas/lotes activos en orden FIFO
 * con su precio de compra por bolsa y por kg.
 */
export function BolsasFifoDialog({ visible, producto, lotes, onDismiss, onAdjusted }: Props) {
  const { registrarAuditoriaStock } = useStore();

  const [adjusting, setAdjusting] = useState(false);
  const [targetLoteId, setTargetLoteId] = useState<number | null>(null);
  const [kgInput, setKgInput] = useState('');
  const [motivo, setMotivo] = useState('');
  const [adjError, setAdjError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

  useEffect(() => {
    if (!visible) {
      setAdjusting(false);
      setTargetLoteId(null);
      setKgInput('');
      setMotivo('');
      setAdjError(null);
    }
  }, [visible, producto?.idProducto]);

  const targetLote = useMemo(
    () => (targetLoteId != null ? activeLotes.find((l) => l.idLote === targetLoteId) ?? null : null),
    [activeLotes, targetLoteId],
  );

  function openAdjustTotal() {
    if (!producto) return;
    setTargetLoteId(null);
    setKgInput(String(producto.cantidadDisponibleKg));
    setMotivo('');
    setAdjError(null);
    setAdjusting(true);
  }

  function openAdjustLote(lote: LoteItem) {
    setTargetLoteId(lote.idLote);
    setKgInput(String(lote.cantidadRestanteKg));
    setMotivo('');
    setAdjError(null);
    setAdjusting(true);
  }

  const parsedKg = Number(kgInput.replace(',', '.'));
  const kgValido = kgInput.trim() !== '' && Number.isFinite(parsedKg) && parsedKg >= 0;

  const stockFisicoCalculado = useMemo(() => {
    if (!producto || !kgValido) return null;
    if (targetLote) {
      return Math.max(
        0,
        Number((producto.cantidadDisponibleKg - targetLote.cantidadRestanteKg + parsedKg).toFixed(3)),
      );
    }
    return Number(parsedKg.toFixed(3));
  }, [producto, kgValido, parsedKg, targetLote]);

  const diferenciaKg =
    producto && stockFisicoCalculado != null
      ? Number((stockFisicoCalculado - producto.cantidadDisponibleKg).toFixed(3))
      : null;

  async function handleConfirmAdjust() {
    if (!producto) return;
    if (!kgValido || stockFisicoCalculado == null) {
      setAdjError('Ingresá una cantidad en kg válida (mayor o igual a 0).');
      return;
    }
    if (diferenciaKg == null || Math.abs(diferenciaKg) < 1e-6) {
      setAdjError('El valor ingresado coincide con el stock actual; no hay diferencia.');
      return;
    }
    if (motivo.trim().length < 3) {
      setAdjError('El motivo es obligatorio (mín. 3 caracteres).');
      return;
    }

    setAdjError(null);
    setSubmitting(true);
    try {
      const res = await registrarAuditoriaStock({
        idSucursal: producto.idSucursal,
        idProducto: producto.idProducto,
        stockFisicoKg: stockFisicoCalculado,
        motivo: motivo.trim(),
        ...(targetLote ? { idLote: targetLote.idLote } : {}),
      });
      const signo = (res.diferenciaKg ?? 0) > 0 ? '+' : '';
      const msg = `Stock ajustado (${signo}${res.diferenciaKg ?? -res.cantidadKg} kg) en ${producto.nombre}.`;
      setAdjusting(false);
      setTargetLoteId(null);
      setMotivo('');
      onAdjusted?.(msg);
    } catch (e) {
      setAdjError(e instanceof Error ? e.message : 'No se pudo registrar el ajuste.');
    } finally {
      setSubmitting(false);
    }
  }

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
                  <View style={styles.summaryTopRow}>
                    <View style={styles.flex1}>
                      <Text variant="bodyMedium" style={[styles.summaryText, styles.tabular]}>
                        Disponible: ~{producto.bolsasEquivalentes.toFixed(1)} bolsas (
                        {producto.cantidadDisponibleKg.toFixed(2)} kg)
                      </Text>
                      <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                        Valor FIFO restante: ${Math.round(totalValor).toLocaleString('es-AR')}
                      </Text>
                    </View>
                    {!adjusting ? (
                      <Button
                        compact
                        mode="outlined"
                        icon="tune-vertical"
                        onPress={openAdjustTotal}
                        style={styles.adjustOutlineBtn}
                      >
                        Ajustar stock
                      </Button>
                    ) : null}
                  </View>
                </View>

                {adjusting ? (
                  <View style={styles.adjustBox}>
                    <View style={styles.loteHeader}>
                      <Text variant="titleSmall" style={styles.loteTitle}>
                        {targetLote
                          ? `Ajustar Lote #${targetLote.idLote}`
                          : 'Ajustar stock físico total'}
                      </Text>
                      <Button compact onPress={() => setAdjusting(false)} disabled={submitting}>
                        Cancelar
                      </Button>
                    </View>

                    <Text variant="bodySmall" style={styles.muted}>
                      {targetLote
                        ? `Saldo actual del lote: ${targetLote.cantidadRestanteKg.toFixed(2)} kg ($${targetLote.precioCompraKg.toLocaleString('es-AR')}/kg)`
                        : `Stock virtual actual: ${producto.cantidadDisponibleKg.toFixed(2)} kg (ajuste automático FIFO)`}
                    </Text>

                    <TextInput
                      label={
                        targetLote
                          ? `Nuevo saldo del Lote #${targetLote.idLote} (kg) *`
                          : 'Stock físico contado total (kg) *'
                      }
                      value={kgInput}
                      onChangeText={(t) => {
                        setKgInput(t);
                        if (adjError) setAdjError(null);
                      }}
                      keyboardType="decimal-pad"
                      mode="outlined"
                      style={styles.input}
                    />

                    {diferenciaKg != null && Math.abs(diferenciaKg) >= 1e-6 ? (
                      <Text
                        variant="bodySmall"
                        style={[
                          styles.tabular,
                          {
                            color: diferenciaKg < 0 ? COLORS.errText : COLORS.okText,
                            fontWeight: '700',
                          },
                        ]}
                      >
                        Diferencia: {diferenciaKg > 0 ? `+${diferenciaKg.toFixed(2)}` : diferenciaKg.toFixed(2)} kg
                        {stockFisicoCalculado != null
                          ? ` · Nuevo total: ${stockFisicoCalculado.toFixed(2)} kg`
                          : ''}
                      </Text>
                    ) : null}

                    <TextInput
                      label="Motivo del ajuste (obligatorio) *"
                      value={motivo}
                      onChangeText={(t) => {
                        setMotivo(t);
                        if (adjError) setAdjError(null);
                      }}
                      mode="outlined"
                      style={styles.input}
                    />

                    <View style={styles.chipsRow}>
                      {MOTIVOS_RAPIDOS.map((m) => (
                        <Chip
                          key={m}
                          selected={motivo.trim() === m}
                          onPress={() => {
                            setMotivo(m);
                            if (adjError) setAdjError(null);
                          }}
                        >
                          {m}
                        </Chip>
                      ))}
                    </View>

                    {adjError ? <Text style={styles.errText}>{adjError}</Text> : null}

                    <Button
                      mode="contained"
                      icon="check"
                      onPress={handleConfirmAdjust}
                      loading={submitting}
                      disabled={submitting || diferenciaKg == null || Math.abs(diferenciaKg) < 1e-6}
                      contentStyle={styles.confirmBtn}
                    >
                      Confirmar ajuste
                    </Button>
                  </View>
                ) : null}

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

                        <View style={styles.loteFooter}>
                          <View style={styles.flex1}>
                            <Text variant="bodySmall" style={styles.muted}>
                              Ingreso: {l.fechaIngreso}
                              {l.esStockInicial ? ' · Stock inicial' : ''} · De{' '}
                              {l.cantidadIngresadaKg.toFixed(2)} kg
                            </Text>
                            {l.fechaVencimiento ? (() => {
                              const diffDays = Math.ceil(
                                (new Date(`${l.fechaVencimiento}T00:00:00`).getTime() - Date.now()) /
                                  86400000,
                              );
                              const vencido = diffDays < 0;
                              const proximo = !vencido && diffDays <= 30;
                              return (
                                <Text
                                  variant="bodySmall"
                                  style={[
                                    styles.tabular,
                                    vencido
                                      ? styles.expErrText
                                      : proximo
                                        ? styles.expWarnText
                                        : styles.muted,
                                  ]}
                                >
                                  Vence: {l.fechaVencimiento}
                                  {vencido
                                    ? ' (Vencido)'
                                    : proximo
                                      ? ` (Próximo a vencer · ${diffDays}d)`
                                      : ''}
                                </Text>
                              );
                            })() : null}
                          </View>
                          <Button
                            compact
                            mode="text"
                            icon="pencil-outline"
                            onPress={() => openAdjustLote(l)}
                          >
                            Ajustar lote
                          </Button>
                        </View>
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
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    flexWrap: 'wrap',
  },
  flex1: { flex: 1 },
  adjustOutlineBtn: {
    borderColor: COLORS.primary,
  },
  adjustBox: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.control,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  input: {
    backgroundColor: COLORS.surface,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  confirmBtn: {
    minHeight: 44,
  },
  errText: {
    color: COLORS.errText,
    fontWeight: '600',
  },
  expErrText: {
    color: COLORS.errText,
    fontWeight: '700',
  },
  expWarnText: {
    color: COLORS.warnText,
    fontWeight: '700',
  },
  loteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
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
