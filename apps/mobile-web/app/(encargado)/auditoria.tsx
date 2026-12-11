import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, Snackbar, Text, TextInput } from 'react-native-paper';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { SearchablePicker } from '../../src/components/SearchablePicker';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';
import type { TipoAjusteStock } from '../../src/types/api';

type FiltroTipo = 'TODOS' | TipoAjusteStock;

const MOTIVOS_AUDITORIA = [
  'Recuento físico semanal',
  'Error de carga inicial',
  'Rotura / pérdida en depósito',
  'Diferencia de balanza',
];

function labelTipo(tipo: TipoAjusteStock): string {
  if (tipo === 'AUDITORIA_INVENTARIO') return 'Auditoría física';
  if (tipo === 'MERMA_CIERRE_BOLSA') return 'Cierre de bolsa';
  return 'Ajuste manual';
}

function formatFechaHora(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AuditoriaStockScreen() {
  const { idProducto: paramProdId } = useLocalSearchParams<{ idProducto?: string }>();
  const { usuario } = useAuth();
  const { isWideScreen } = useDeviceFontScale();
  const { stock, lotes, ajustes, auditoriaVentas, registrarAuditoriaStock } = useStore();
  const idSucursal = usuario?.idSucursal ?? 1;

  const productos = useMemo(
    () => stock.filter((s) => s.idSucursal === idSucursal && s.activo),
    [stock, idSucursal],
  );

  const [selectedProdId, setSelectedProdId] = useState<number | null>(() => {
    const parsed = Number(paramProdId);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  });
  const [selectedLoteId, setSelectedLoteId] = useState<number | null>(null);
  const [stockFisicoStr, setStockFisicoStr] = useState('');
  const [motivo, setMotivo] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODOS');
  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedProd = useMemo(
    () => productos.find((p) => p.idProducto === selectedProdId) ?? null,
    [productos, selectedProdId],
  );

  const lotesProd = useMemo(() => {
    if (!selectedProd) return [];
    return lotes
      .filter((l) => l.idSucursal === idSucursal && l.idProducto === selectedProd.idProducto)
      .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote);
  }, [lotes, idSucursal, selectedProd]);

  useEffect(() => {
    setSelectedLoteId(null);
    if (selectedProd) {
      setStockFisicoStr(String(selectedProd.cantidadDisponibleKg));
    } else {
      setStockFisicoStr('');
    }
    setError(null);
  }, [selectedProd?.idProducto]);

  const pickerOptions = useMemo(
    () =>
      productos.map((p) => ({
        value: String(p.idProducto),
        label: `${p.nombre} (${p.pesoBolsaKg} kg)`,
        subtitle: `Virtual: ${p.cantidadDisponibleKg.toFixed(2)} kg (~${p.bolsasEquivalentes.toFixed(1)} bolsas)`,
      })),
    [productos],
  );

  const fisicoNum = Number(stockFisicoStr.replace(',', '.'));
  const fisicoValido = stockFisicoStr.trim() !== '' && Number.isFinite(fisicoNum) && fisicoNum >= 0;
  const diferenciaKg =
    selectedProd && fisicoValido
      ? Number((fisicoNum - selectedProd.cantidadDisponibleKg).toFixed(3))
      : null;

  const impactoEstimado = useMemo(() => {
    if (!selectedProd || diferenciaKg == null || Math.abs(diferenciaKg) < 1e-6) return null;
    if (lotesProd.length === 0) return null;

    if (selectedLoteId != null) {
      const lote = lotesProd.find((l) => l.idLote === selectedLoteId);
      if (!lote) return null;
      return Math.round(diferenciaKg * lote.precioCompraKg * 100) / 100;
    }

    if (diferenciaKg < 0) {
      let porDescontar = Math.abs(diferenciaKg);
      let costo = 0;
      for (const l of lotesProd) {
        if (porDescontar <= 0) break;
        if (l.cantidadRestanteKg <= 0) continue;
        const toma = Math.min(l.cantidadRestanteKg, porDescontar);
        costo += toma * l.precioCompraKg;
        porDescontar -= toma;
      }
      return -Math.round(costo * 100) / 100;
    }

    const ultimoLote = lotesProd[lotesProd.length - 1];
    return Math.round(diferenciaKg * ultimoLote.precioCompraKg * 100) / 100;
  }, [selectedProd, diferenciaKg, lotesProd, selectedLoteId]);

  const historial = useMemo(() => {
    return ajustes.filter((a) => {
      if (a.idSucursal !== idSucursal) return false;
      if (filtroTipo !== 'TODOS' && a.tipo !== filtroTipo) return false;
      return true;
    });
  }, [ajustes, idSucursal, filtroTipo]);

  const historialVentas = useMemo(
    () =>
      auditoriaVentas
        .filter((a) => a.idSucursal === idSucursal)
        .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
    [auditoriaVentas, idSucursal],
  );

  const totalMermasHistorial = useMemo(
    () => historial.reduce((acc, a) => acc + a.costoMerma, 0),
    [historial],
  );

  async function handleSubmit() {
    if (!selectedProd) {
      setError('Seleccioná un producto para auditar.');
      return;
    }
    if (!fisicoValido) {
      setError('Ingresá un stock físico contado válido (mayor o igual a 0).');
      return;
    }
    if (diferenciaKg == null || Math.abs(diferenciaKg) < 1e-6) {
      setError('El stock físico coincide con el virtual; no hay diferencia para ajustar.');
      return;
    }
    if (motivo.trim().length < 3) {
      setError('El motivo de auditoría es obligatorio (mín. 3 caracteres).');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await registrarAuditoriaStock({
        idSucursal,
        idProducto: selectedProd.idProducto,
        stockFisicoKg: fisicoNum,
        motivo: motivo.trim(),
        ...(selectedLoteId ? { idLote: selectedLoteId } : {}),
      });
      const signo = (res.diferenciaKg ?? 0) > 0 ? '+' : '';
      setSnack(
        `Auditoría registrada (${signo}${res.diferenciaKg ?? -res.cantidadKg} kg) en ${res.productoNombre}.`,
      );
      setMotivo('');
      setSelectedLoteId(null);
      setStockFisicoStr(String(fisicoNum));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar la auditoría.');
    } finally {
      setSubmitting(false);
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

        {/* Bloque 1: Recuento físico vs. virtual y ajuste de lote */}
        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="titleLarge" style={styles.title}>
              Auditoría y cierre de inventario físico
            </Text>
            <Text variant="bodyMedium" style={styles.muted}>
              Compará el stock físico contado contra el stock virtual para calcular diferencias,
              ajustar el lote correspondiente y dejar registro auditable.
            </Text>

            <SearchablePicker
              label="Producto a auditar *"
              value={selectedProdId != null ? String(selectedProdId) : ''}
              options={pickerOptions}
              placeholder="Buscar producto..."
              onSelect={(v) => setSelectedProdId(Number(v))}
            />

            {selectedProd ? (
              <>
                <View style={styles.virtualBox}>
                  <Text variant="labelLarge" style={styles.sectionLabel}>
                    Stock virtual registrado
                  </Text>
                  <Text variant="titleMedium" style={[styles.title, styles.tabular]}>
                    {selectedProd.cantidadDisponibleKg.toFixed(3)} kg (~
                    {selectedProd.bolsasEquivalentes.toFixed(2)} bolsas de {selectedProd.pesoBolsaKg} kg)
                  </Text>
                </View>

                {lotesProd.length > 0 ? (
                  <View style={styles.lotesWrap}>
                    <Text variant="labelLarge" style={styles.sectionLabel}>
                      Lote a ajustar (opcional)
                    </Text>
                    <View style={styles.chipsRow}>
                      <Chip
                        selected={selectedLoteId === null}
                        onPress={() => setSelectedLoteId(null)}
                      >
                        Automático (FIFO / último lote)
                      </Chip>
                      {lotesProd.map((l) => (
                        <Chip
                          key={l.idLote}
                          selected={selectedLoteId === l.idLote}
                          onPress={() => setSelectedLoteId(l.idLote)}
                        >
                          Lote #{l.idLote} ({l.cantidadRestanteKg} kg · ${l.precioCompraKg}/kg)
                        </Chip>
                      ))}
                    </View>
                  </View>
                ) : null}

                <TextInput
                  label="Stock físico contado (kg) *"
                  value={stockFisicoStr}
                  onChangeText={(t) => {
                    setStockFisicoStr(t);
                    if (error) setError(null);
                  }}
                  keyboardType="decimal-pad"
                  mode="outlined"
                  style={styles.input}
                />
                {fisicoValido ? (
                  <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                    Equivale a ~{(fisicoNum / selectedProd.pesoBolsaKg).toFixed(2)} bolsas de{' '}
                    {selectedProd.pesoBolsaKg} kg
                  </Text>
                ) : null}

                {diferenciaKg != null ? (
                  <View
                    style={[
                      styles.diffBox,
                      diferenciaKg < 0
                        ? styles.diffBoxErr
                        : diferenciaKg > 0
                          ? styles.diffBoxOk
                          : styles.diffBoxNeutral,
                    ]}
                  >
                    <Text
                      variant="titleSmall"
                      style={[
                        styles.tabular,
                        diferenciaKg < 0
                          ? styles.errText
                          : diferenciaKg > 0
                            ? styles.okText
                            : styles.muted,
                      ]}
                    >
                      Diferencia:{' '}
                      {diferenciaKg > 0
                        ? `+${diferenciaKg.toFixed(3)} kg (Sobrante)`
                        : diferenciaKg < 0
                          ? `${diferenciaKg.toFixed(3)} kg (Faltante)`
                          : '0 kg (Coincide con el virtual)'}
                    </Text>
                    {impactoEstimado != null ? (
                      <Text
                        variant="bodyMedium"
                        style={[
                          styles.tabular,
                          diferenciaKg < 0 ? styles.errText : styles.okText,
                        ]}
                      >
                        {diferenciaKg < 0
                          ? `Costo de merma estimado (FIFO): -$${Math.abs(impactoEstimado).toLocaleString('es-AR')}`
                          : `Recupero de inventario estimado: +$${impactoEstimado.toLocaleString('es-AR')}`}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                <TextInput
                  label="Motivo de la auditoría (obligatorio) *"
                  value={motivo}
                  onChangeText={(t) => {
                    setMotivo(t);
                    if (error) setError(null);
                  }}
                  placeholder="Ej: Recuento físico semanal de depósito"
                  mode="outlined"
                  style={styles.input}
                />
                <View style={styles.chipsRow}>
                  {MOTIVOS_AUDITORIA.map((m) => (
                    <Chip
                      key={m}
                      selected={motivo.trim() === m}
                      onPress={() => {
                        setMotivo(m);
                        if (error) setError(null);
                      }}
                    >
                      {m}
                    </Chip>
                  ))}
                </View>

                {error ? <Text style={styles.errText}>{error}</Text> : null}

                <Button
                  mode="contained"
                  icon="clipboard-check-outline"
                  onPress={handleSubmit}
                  disabled={submitting || diferenciaKg == null || Math.abs(diferenciaKg) < 1e-6}
                  loading={submitting}
                  contentStyle={styles.btn}
                >
                  Confirmar ajuste de inventario
                </Button>
              </>
            ) : null}
          </Card.Content>
        </Card>

        {/* Bloque 2: Historial auditable */}
        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="titleMedium" style={styles.title}>
              Historial de auditorías y cierres de bolsa
            </Text>
            <View style={styles.chipsRow}>
              {(
                [
                  { key: 'TODOS', label: 'Todos' },
                  { key: 'AUDITORIA_INVENTARIO', label: 'Auditorías' },
                  { key: 'MERMA_CIERRE_BOLSA', label: 'Cierres de bolsa' },
                  { key: 'AJUSTE_MANUAL', label: 'Manuales' },
                ] as { key: FiltroTipo; label: string }[]
              ).map((f) => (
                <Chip
                  key={f.key}
                  selected={filtroTipo === f.key}
                  onPress={() => setFiltroTipo(f.key)}
                >
                  {f.label}
                </Chip>
              ))}
            </View>
            <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
              {historial.length} registros · Mermas acumuladas: $
              {Math.round(totalMermasHistorial).toLocaleString('es-AR')}
            </Text>

            {historial.length === 0 ? (
              <Text variant="bodyMedium" style={styles.muted}>
                Sin ajustes registrados para el filtro seleccionado.
              </Text>
            ) : (
              historial.map((aj, idx) => {
                const diff = aj.diferenciaKg ?? -aj.cantidadKg;
                const esSobrante = diff > 0;
                return (
                  <View key={aj.idAjuste} style={styles.histRow}>
                    <View style={styles.rowBetween}>
                      <Text variant="labelMedium" style={styles.tipoBadge}>
                        {labelTipo(aj.tipo)} · Lote #{aj.idLote}
                      </Text>
                      <Text variant="bodySmall" style={styles.muted}>
                        {formatFechaHora(aj.fechaHora)}
                      </Text>
                    </View>
                    <Text variant="titleSmall" style={styles.title}>
                      {aj.productoNombre}
                    </Text>
                    <Text
                      variant="bodyMedium"
                      style={[styles.tabular, esSobrante ? styles.okText : styles.errText]}
                    >
                      Diferencia: {esSobrante ? `+${diff}` : diff} kg
                      {aj.stockVirtualKg != null && aj.stockFisicoKg != null
                        ? ` (Virtual ${aj.stockVirtualKg} kg → Físico ${aj.stockFisicoKg} kg)`
                        : ''}
                    </Text>
                    <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                      {esSobrante
                        ? `Impacto inventario: +$${Math.round(Math.abs(aj.impactoCosto ?? 0)).toLocaleString('es-AR')}`
                        : `Costo merma: -$${Math.round(aj.costoMerma).toLocaleString('es-AR')}`}
                      {aj.usuarioNombre ? ` · Registró: ${aj.usuarioNombre}` : ''}
                    </Text>
                    <Text variant="bodySmall" style={styles.motivoText}>
                      Motivo: {aj.motivo}
                    </Text>
                    {idx < historial.length - 1 ? <Divider style={styles.divider} /> : null}
                  </View>
                );
              })
            )}
          </Card.Content>
        </Card>

        {/* Bloque 3: Auditoría de ventas (ediciones y anulaciones) */}
        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="titleMedium" style={styles.title}>
              Auditoría de ventas ({historialVentas.length})
            </Text>
            {historialVentas.length === 0 ? (
              <Text variant="bodyMedium" style={styles.muted}>
                Sin ediciones ni anulaciones de ventas registradas.
              </Text>
            ) : (
              historialVentas.map((av, idx) => (
                <View key={av.idAuditoria} style={styles.histRow}>
                  <View style={styles.rowBetween}>
                    <Text
                      variant="labelMedium"
                      style={[
                        styles.tipoBadge,
                        av.accion === 'ANULACION' && styles.errText,
                      ]}
                    >
                      {av.accion === 'ANULACION' ? 'Anulación' : 'Edición'} · Venta #{av.idVenta}
                    </Text>
                    <Text variant="bodySmall" style={styles.muted}>
                      {formatFechaHora(av.fechaHora)}
                    </Text>
                  </View>
                  <Text variant="bodyMedium" style={[styles.title, styles.tabular]}>
                    {av.resumenAnterior} → {av.resumenNuevo}
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    Por {av.usuarioNombre}
                  </Text>
                  <Text variant="bodySmall" style={styles.motivoText}>
                    Motivo: {av.motivo}
                  </Text>
                  {idx < historialVentas.length - 1 ? <Divider style={styles.divider} /> : null}
                </View>
              ))
            )}
          </Card.Content>
        </Card>
      </ScrollView>

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3500}>
        {snack ?? ''}
      </Snackbar>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 10 },
  title: { color: COLORS.text, fontWeight: '700' },
  sectionLabel: { color: COLORS.primary, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  tabular: { fontVariant: ['tabular-nums'] },
  input: { backgroundColor: COLORS.surface },
  virtualBox: {
    backgroundColor: COLORS.background,
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    gap: 2,
  },
  lotesWrap: { gap: 6 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  diffBox: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    gap: 2,
  },
  diffBoxErr: { backgroundColor: COLORS.errBg, borderColor: COLORS.errText },
  diffBoxOk: { backgroundColor: COLORS.okBg, borderColor: COLORS.okText },
  diffBoxNeutral: { backgroundColor: COLORS.background, borderColor: COLORS.borderSubtle },
  errText: { color: COLORS.errText, fontWeight: '700' },
  okText: { color: COLORS.okText, fontWeight: '700' },
  histRow: { gap: 4, paddingVertical: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  tipoBadge: {
    color: COLORS.primary,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    fontWeight: '700',
  },
  motivoText: { color: COLORS.text },
  divider: { backgroundColor: COLORS.borderSubtle, marginTop: 6 },
});
