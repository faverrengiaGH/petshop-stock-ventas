import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Divider, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle } from '../../src/theme/theme';
import type { MetodoPago } from '../../src/types/api';

const METODOS_PAGO: { value: MetodoPago; label: string }[] = [
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'TRANSFERENCIA', label: 'Transferencia' },
  { value: 'DEBITO', label: 'Débito' },
  { value: 'CREDITO', label: 'Crédito' },
];

function labelMetodoPago(m?: MetodoPago): string {
  if (m === 'TRANSFERENCIA') return 'Transferencia';
  if (m === 'DEBITO') return 'Débito';
  if (m === 'CREDITO') return 'Crédito';
  return 'Efectivo';
}

export default function VentasSucursalScreen() {
  const { usuario } = useAuth();
  const { ventas, anularVenta, editarVenta } = useStore();
  const { isLargeFont, isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  const [anularId, setAnularId] = useState<number | null>(null);
  const [motivo, setMotivo] = useState('');
  const [anularErr, setAnularErr] = useState<string | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [editMetodo, setEditMetodo] = useState<MetodoPago>('EFECTIVO');
  const [editTotalStr, setEditTotalStr] = useState('');
  const [editMotivo, setEditMotivo] = useState('');
  const [editErr, setEditErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  const ventasSucursal = useMemo(
    () =>
      ventas
        .filter((v) => v.idSucursal === idSucursal)
        .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
    [ventas, idSucursal],
  );

  const ventasActivas = useMemo(
    () => ventasSucursal.filter((v) => !v.anulada),
    [ventasSucursal],
  );

  const totales = useMemo(() => {
    const vendido = ventasActivas.reduce((acc, v) => acc + v.total, 0);
    const costo = ventasActivas.reduce((acc, v) => acc + v.costoFifoTotal, 0);
    const ganancia = Math.round((vendido - costo) * 100) / 100;
    const margenPct = vendido > 0 ? Math.round((ganancia / vendido) * 1000) / 10 : null;
    return { vendido, costo, ganancia, margenPct };
  }, [ventasActivas]);

  async function handleConfirmAnular() {
    if (anularId == null) return;
    if (motivo.trim().length < 3) {
      setAnularErr('El motivo de anulación es obligatorio (mín. 3 caracteres).');
      return;
    }
    setAnularErr(null);
    setSubmitting(true);
    try {
      await anularVenta(idSucursal, anularId, motivo.trim());
      setSnack(`Venta #${anularId} anulada y stock restaurado en lotes FIFO.`);
      setAnularId(null);
      setMotivo('');
    } catch (e) {
      setAnularErr(e instanceof Error ? e.message : 'No se pudo anular la venta.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmEdit() {
    if (editId == null) return;
    const totalNum = Number(editTotalStr.replace(',', '.'));
    if (!Number.isFinite(totalNum) || totalNum <= 0) {
      setEditErr('Ingresá un total válido (> 0).');
      return;
    }
    if (editMotivo.trim().length < 3) {
      setEditErr('El motivo de edición es obligatorio (mín. 3 caracteres).');
      return;
    }
    setEditErr(null);
    setSubmitting(true);
    try {
      await editarVenta(idSucursal, editId, {
        metodoPago: editMetodo,
        totalManual: totalNum,
        motivo: editMotivo.trim(),
      });
      setSnack(`Venta #${editId} actualizada y registrada en auditoría.`);
      setEditId(null);
      setEditMotivo('');
    } catch (e) {
      setEditErr(e instanceof Error ? e.message : 'No se pudo editar la venta.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={getPageScrollStyle(isWideScreen, 'encargado')}>
        <View style={styles.headerRow}>
          <Button
            mode="outlined"
            icon="arrow-left"
            onPress={() => router.back()}
            contentStyle={styles.btn}
            style={styles.backBtn}
          >
            Volver
          </Button>
        </View>

        {ventasActivas.length > 0 ? (
          <Card mode="outlined" style={styles.summaryCard}>
            <Card.Content style={styles.content}>
              <Text variant="titleMedium" style={styles.title}>
                Resumen de ventas activas ({ventasActivas.length})
              </Text>
              <View style={[styles.metricsRow, isLargeFont && styles.stackCol]}>
                <View style={styles.metricBox}>
                  <Text variant="labelMedium" style={styles.muted}>
                    Total vendido
                  </Text>
                  <Text variant="titleLarge" style={[styles.total, styles.tabular]}>
                    ${Math.round(totales.vendido).toLocaleString('es-AR')}
                  </Text>
                </View>
                <View style={styles.metricBox}>
                  <Text variant="labelMedium" style={styles.muted}>
                    Costo compras (FIFO)
                  </Text>
                  <Text variant="titleLarge" style={[styles.title, styles.tabular]}>
                    ${Math.round(totales.costo).toLocaleString('es-AR')}
                  </Text>
                </View>
                <View
                  style={[
                    styles.metricBox,
                    totales.ganancia >= 0 ? styles.profitBoxOk : styles.profitBoxErr,
                  ]}
                >
                  <Text
                    variant="labelMedium"
                    style={totales.ganancia >= 0 ? styles.okText : styles.errText}
                  >
                    Ganancia bruta{totales.margenPct != null ? ` (${totales.margenPct}%)` : ''}
                  </Text>
                  <Text
                    variant="titleLarge"
                    style={[
                      styles.tabular,
                      totales.ganancia >= 0 ? styles.okText : styles.errText,
                    ]}
                  >
                    ${Math.round(totales.ganancia).toLocaleString('es-AR')}
                  </Text>
                </View>
              </View>
            </Card.Content>
          </Card>
        ) : null}

        {ventasSucursal.length === 0 ? (
          <Card mode="outlined" style={styles.card}>
            <Card.Content>
              <Text variant="bodyLarge" style={styles.muted}>
                No hay ventas registradas en esta sucursal.
              </Text>
            </Card.Content>
          </Card>
        ) : (
          ventasSucursal.map((v) => {
            const ganancia = Math.round((v.total - v.costoFifoTotal) * 100) / 100;
            const margen = v.total > 0 ? Math.round((ganancia / v.total) * 1000) / 10 : null;
            return (
              <Card key={v.idVenta} mode="outlined" style={[styles.card, v.anulada && styles.cardAnulada]}>
                <Card.Content style={styles.content}>
                  <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                    <View style={styles.titleBadgesRow}>
                      <Text variant="titleMedium" style={styles.title}>
                        Venta #{v.idVenta}
                      </Text>
                      <Chip compact style={styles.payChip}>
                        {labelMetodoPago(v.metodoPago)}
                      </Chip>
                      {v.anulada ? (
                        <Chip compact style={styles.anuladaChip} textStyle={styles.errText}>
                          ANULADA
                        </Chip>
                      ) : null}
                    </View>
                    <Text
                      variant="titleMedium"
                      style={[styles.total, styles.tabular, v.anulada && styles.strikeText]}
                    >
                      Vendido: ${v.total.toLocaleString('es-AR')}
                    </Text>
                  </View>

                  <Text variant="bodySmall" style={styles.muted}>
                    {new Date(v.fechaHora).toLocaleString('es-AR')} · {v.vendedorNombre}
                  </Text>

                  {v.anulada ? (
                    <View style={styles.anuladaBox}>
                      <Text variant="bodySmall" style={styles.errText}>
                        Anulada{v.usuarioAnulacionNombre ? ` por ${v.usuarioAnulacionNombre}` : ''}
                        {v.fechaAnulacion ? ` (${new Date(v.fechaAnulacion).toLocaleString('es-AR')})` : ''}
                      </Text>
                      {v.motivoAnulacion ? (
                        <Text variant="bodySmall" style={styles.title}>
                          Motivo: {v.motivoAnulacion}
                        </Text>
                      ) : null}
                    </View>
                  ) : (
                    <View style={styles.profitLine}>
                      <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                        Costo compras (FIFO): ${v.costoFifoTotal.toLocaleString('es-AR')}
                      </Text>
                      <Text
                        variant="bodyMedium"
                        style={[
                          styles.tabular,
                          ganancia >= 0 ? styles.okText : styles.errText,
                        ]}
                      >
                        Ganancia bruta: ${ganancia.toLocaleString('es-AR')}
                        {margen != null ? ` (${margen}%)` : ''}
                      </Text>
                    </View>
                  )}

                  <Divider style={styles.divider} />
                  {v.items.map((it, idx) => (
                    <View key={`${v.idVenta}-${idx}`} style={styles.itemRow}>
                      <Text variant="bodyMedium" style={styles.itemText}>
                        • {it.productoNombre} —{' '}
                        {it.formato === 'BOLSA'
                          ? `${it.cantidad} bolsa(s) (${it.kgDescontados} kg)`
                          : `${it.kgDescontados} kg`}
                      </Text>
                      <Text variant="bodyMedium" style={[styles.itemAmount, styles.tabular]}>
                        ${it.subtotal.toLocaleString('es-AR')}
                      </Text>
                    </View>
                  ))}

                  {!v.anulada ? (
                    <View style={styles.saleActionsRow}>
                      <Button
                        mode="outlined"
                        icon="pencil-outline"
                        onPress={() => {
                          setEditId(v.idVenta);
                          setEditMetodo(v.metodoPago ?? 'EFECTIVO');
                          setEditTotalStr(String(v.total));
                          setEditMotivo('');
                          setEditErr(null);
                        }}
                      >
                        Editar
                      </Button>
                      <Button
                        mode="outlined"
                        icon="cancel"
                        textColor={COLORS.errText}
                        onPress={() => {
                          setAnularId(v.idVenta);
                          setMotivo('');
                          setAnularErr(null);
                        }}
                        style={styles.anularBtn}
                      >
                        Anular venta
                      </Button>
                    </View>
                  ) : null}
                </Card.Content>
              </Card>
            );
          })
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={editId != null} onDismiss={() => setEditId(null)} style={styles.dialog}>
          <Dialog.Title style={styles.title}>Editar Venta #{editId}</Dialog.Title>
          <Dialog.Content style={styles.content}>
            <Text variant="labelLarge" style={styles.title}>
              Método de pago
            </Text>
            <View style={styles.chipsRow}>
              {METODOS_PAGO.map((mp) => (
                <Chip
                  key={mp.value}
                  selected={editMetodo === mp.value}
                  onPress={() => setEditMetodo(mp.value)}
                >
                  {mp.label}
                </Chip>
              ))}
            </View>
            <TextInput
              label="Total ($)"
              value={editTotalStr}
              onChangeText={(t) => {
                setEditTotalStr(t);
                if (editErr) setEditErr(null);
              }}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Motivo de edición (obligatorio) *"
              value={editMotivo}
              onChangeText={(t) => {
                setEditMotivo(t);
                if (editErr) setEditErr(null);
              }}
              placeholder="Ej: Corrección de medio de pago / ajuste redondeo"
              mode="outlined"
              style={styles.input}
            />
            {editErr ? <Text style={styles.errText}>{editErr}</Text> : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEditId(null)} disabled={submitting}>
              Cancelar
            </Button>
            <Button
              mode="contained"
              onPress={handleConfirmEdit}
              loading={submitting}
              disabled={submitting}
            >
              Guardar cambios
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={anularId != null} onDismiss={() => setAnularId(null)} style={styles.dialog}>
          <Dialog.Title style={styles.title}>Anular Venta #{anularId}</Dialog.Title>
          <Dialog.Content style={styles.content}>
            <Text variant="bodyMedium" style={styles.muted}>
              Esta acción devolverá los kilogramos descontados a los lotes FIFO originales y dejará
              registro auditable.
            </Text>
            <TextInput
              label="Motivo de anulación (obligatorio) *"
              value={motivo}
              onChangeText={(t) => {
                setMotivo(t);
                if (anularErr) setAnularErr(null);
              }}
              placeholder="Ej: Error de carga / devolución de cliente"
              mode="outlined"
              style={styles.input}
            />
            {anularErr ? <Text style={styles.errText}>{anularErr}</Text> : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setAnularId(null)} disabled={submitting}>
              Cancelar
            </Button>
            <Button
              mode="contained"
              buttonColor={COLORS.errText}
              onPress={handleConfirmAnular}
              loading={submitting}
              disabled={submitting}
            >
              Confirmar anulación
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3500}>
        {snack ?? ''}
      </Snackbar>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 48 },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.primary,
    borderWidth: 1.5,
  },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.borderSubtle },
  cardAnulada: { opacity: 0.85, borderColor: COLORS.errText },
  content: { gap: 8 },
  metricsRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  metricBox: {
    flex: 1,
    minWidth: 130,
    backgroundColor: COLORS.background,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 10,
    gap: 2,
  },
  profitBoxOk: { backgroundColor: COLORS.okBg, borderColor: COLORS.okText },
  profitBoxErr: { backgroundColor: COLORS.errBg, borderColor: COLORS.errText },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  titleBadgesRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 },
  payChip: { backgroundColor: COLORS.accent },
  anuladaChip: { backgroundColor: COLORS.errBg, borderColor: COLORS.errText, borderWidth: 1 },
  anuladaBox: {
    backgroundColor: COLORS.errBg,
    borderColor: COLORS.errText,
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
    gap: 2,
  },
  strikeText: { textDecorationLine: 'line-through', color: COLORS.mutedText },
  saleActionsRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  anularBtn: { borderColor: COLORS.errText },
  dialog: { backgroundColor: COLORS.surface, maxWidth: 480, width: '92%', alignSelf: 'center', borderRadius: 12 },
  input: { backgroundColor: COLORS.surface },
  stackCol: { flexDirection: 'column', alignItems: 'stretch' },
  title: { color: COLORS.text, fontWeight: '700' },
  total: { color: COLORS.primary, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  profitLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  okText: { color: COLORS.okText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '700' },
  tabular: { fontVariant: ['tabular-nums'] },
  divider: { backgroundColor: COLORS.borderSubtle, marginVertical: 4 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  itemText: { color: COLORS.text, flex: 1 },
  itemAmount: { color: COLORS.text, fontWeight: '700' },
});
