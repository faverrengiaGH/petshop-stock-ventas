import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Divider,
  SegmentedButtons,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { SearchablePicker } from '../../src/components/SearchablePicker';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

type TabProductos = 'VENCIMIENTOS' | 'TRANSFERENCIAS' | 'PRECIOS';

export default function AdminProductosScreen() {
  const {
    sucursales,
    stock,
    lotes,
    historialPrecios,
    transferencias,
    transferirStock,
  } = useStore();
  const { isWideScreen, isLargeFont } = useDeviceFontScale();

  const activas = useMemo(() => sucursales.filter((s) => s.activa), [sucursales]);
  const [tab, setTab] = useState<TabProductos>('PRECIOS');
  const [sucFilter, setSucFilter] = useState<number | null>(null);
  const [soloAumentos, setSoloAumentos] = useState(false);

  // Transferencia state
  const [origenId, setOrigenId] = useState<number>(activas[0]?.idSucursal ?? 1);
  const [destinoId, setDestinoId] = useState<number>(activas[1]?.idSucursal ?? activas[0]?.idSucursal ?? 1);
  const [prodId, setProdId] = useState<number | null>(null);
  const [unidadTrans, setUnidadTrans] = useState<'BOLSA' | 'KG'>('BOLSA');
  const [cantidadStr, setCantidadStr] = useState('');
  const [motivoTrans, setMotivoTrans] = useState('');
  const [transErr, setTransErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  const destinosDisponibles = useMemo(
    () => activas.filter((s) => s.idSucursal !== origenId),
    [activas, origenId],
  );

  const destinoEfectivoId = useMemo(() => {
    if (destinosDisponibles.some((s) => s.idSucursal === destinoId)) return destinoId;
    return destinosDisponibles[0]?.idSucursal ?? null;
  }, [destinosDisponibles, destinoId]);

  const selectedOrigenProd = useMemo(
    () =>
      prodId != null
        ? stock.find((s) => s.idSucursal === origenId && s.idProducto === prodId) ?? null
        : null,
    [stock, origenId, prodId],
  );

  const cantidadNum = Number(cantidadStr.replace(',', '.'));
  const cantidadKgCalculada = useMemo(() => {
    if (!Number.isFinite(cantidadNum) || cantidadNum <= 0) return 0;
    if (unidadTrans === 'BOLSA') {
      if (!selectedOrigenProd) return 0;
      return Math.round(cantidadNum * selectedOrigenProd.pesoBolsaKg * 1000) / 1000;
    }
    return Math.round(cantidadNum * 1000) / 1000;
  }, [cantidadNum, unidadTrans, selectedOrigenProd]);

  const lotesConVencimiento = useMemo(() => {
    const sucMap = new Map(sucursales.map((s) => [s.idSucursal, s.nombre]));
    const prodMap = new Map(stock.map((s) => [s.idProducto, `${s.nombre} (${s.pesoBolsaKg} kg)`]));
    return lotes
      .filter((l) => l.cantidadRestanteKg > 0 && l.fechaVencimiento)
      .filter((l) => (sucFilter != null ? l.idSucursal === sucFilter : true))
      .map((l) => {
        const diffDays = Math.ceil(
          (new Date(`${l.fechaVencimiento}T00:00:00`).getTime() - Date.now()) / 86400000,
        );
        return {
          ...l,
          sucursalNombre: sucMap.get(l.idSucursal) ?? `Sucursal #${l.idSucursal}`,
          productoNombre: prodMap.get(l.idProducto) ?? `Producto #${l.idProducto}`,
          diffDays,
        };
      })
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [lotes, sucursales, stock, sucFilter]);

  const historialFiltrado = useMemo(() => {
    return historialPrecios
      .filter((h) => (sucFilter != null ? h.idSucursal === sucFilter : true))
      .filter((h) => {
        if (!soloAumentos) return true;
        const v = h.variacionBolsaPct ?? h.variacionKgPct ?? 0;
        return v > 0;
      });
  }, [historialPrecios, sucFilter, soloAumentos]);

  const productosOrigenOptions = useMemo(() => {
    return stock
      .filter((s) => s.idSucursal === origenId && s.activo && s.cantidadDisponibleKg > 0)
      .map((s) => ({
        value: String(s.idProducto),
        label: `${s.nombre} (${s.pesoBolsaKg} kg)`,
        subtitle: `Disponible en origen: ${s.cantidadDisponibleKg.toFixed(2)} kg`,
      }));
  }, [stock, origenId]);

  async function handleTransfer() {
    if (destinoEfectivoId == null || origenId === destinoEfectivoId) {
      setTransErr('Necesitás seleccionar una sucursal de destino distinta a la de origen.');
      return;
    }
    if (prodId == null || !selectedOrigenProd) {
      setTransErr('Seleccioná un producto con stock en la sucursal origen.');
      return;
    }
    if (!Number.isFinite(cantidadNum) || cantidadNum <= 0 || cantidadKgCalculada <= 0) {
      setTransErr(
        unidadTrans === 'BOLSA'
          ? 'Ingresá una cantidad válida de bolsas (> 0).'
          : 'Ingresá una cantidad válida en kg (> 0).',
      );
      return;
    }

    setTransErr(null);
    setSubmitting(true);
    try {
      const creada = await transferirStock({
        idSucursalOrigen: origenId,
        idSucursalDestino: destinoEfectivoId,
        idProducto: prodId,
        cantidadKg: cantidadKgCalculada,
        ...(motivoTrans.trim() ? { motivo: motivoTrans.trim() } : {}),
      });
      setSnack(
        `Transferidos ${creada.cantidadKg} kg de ${creada.productoNombre} (${creada.sucursalOrigenNombre} → ${creada.sucursalDestinoNombre}).`,
      );
      setCantidadStr('');
      setMotivoTrans('');
    } catch (e) {
      setTransErr(e instanceof Error ? e.message : 'No se pudo completar la transferencia.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={getPageScrollStyle(isWideScreen, 'admin')}
      keyboardShouldPersistTaps="handled"
    >
      <Text variant="headlineSmall" style={styles.pageTitle}>
        Productos, Precios y Transferencias
      </Text>

      <SegmentedButtons
        value={tab}
        onValueChange={(v) => setTab(v as TabProductos)}
        buttons={[
          { value: 'PRECIOS', label: 'Cambios de precios', style: { flex: 1 } },
          { value: 'TRANSFERENCIAS', label: 'Transferencias', style: { flex: 1 } },
          { value: 'VENCIMIENTOS', label: 'Vencimientos', style: { flex: 1 } },
        ]}
      />

      {tab !== 'TRANSFERENCIAS' ? (
        <View style={styles.chipsRow}>
          <Chip selected={sucFilter === null} onPress={() => setSucFilter(null)}>
            Todas las sucursales
          </Chip>
          {activas.map((s) => (
            <Chip
              key={s.idSucursal}
              selected={sucFilter === s.idSucursal}
              onPress={() => setSucFilter(s.idSucursal)}
            >
              {s.nombre}
            </Chip>
          ))}
          {tab === 'PRECIOS' ? (
            <Chip selected={soloAumentos} onPress={() => setSoloAumentos((v) => !v)}>
              Solo aumentos
            </Chip>
          ) : null}
        </View>
      ) : null}

      {tab === 'PRECIOS' ? (
        historialFiltrado.length === 0 ? (
          <Card mode="outlined" style={styles.card}>
            <Card.Content>
              <Text style={styles.muted}>Sin cambios de precios registrados para este filtro.</Text>
            </Card.Content>
          </Card>
        ) : (
          historialFiltrado.map((h) => (
            <Card key={h.idHistorial} mode="outlined" style={styles.card}>
              <Card.Content style={styles.content}>
                <View style={styles.rowBetween}>
                  <Text variant="titleMedium" style={[styles.title, styles.flex1]}>
                    {h.productoNombre} ({h.pesoBolsaKg} kg)
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    {new Date(h.fechaHora).toLocaleDateString('es-AR')}
                  </Text>
                </View>
                <Text variant="bodySmall" style={styles.muted}>
                  {h.sucursalNombre} · Modificó: {h.usuarioNombre}
                </Text>
                <Divider style={styles.divider} />
                {h.precioBolsaNuevo != null ? (
                  <View style={styles.rowBetween}>
                    <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                      Bolsa: ${h.precioBolsaAnterior?.toLocaleString('es-AR') ?? '—'} →{' '}
                      <Text style={styles.title}>
                        ${h.precioBolsaNuevo.toLocaleString('es-AR')}
                      </Text>
                    </Text>
                    {h.variacionBolsaPct != null ? (
                      <Text
                        variant="labelLarge"
                        style={[
                          styles.tabular,
                          h.variacionBolsaPct > 0 ? styles.errText : styles.okText,
                        ]}
                      >
                        {h.variacionBolsaPct > 0 ? `+${h.variacionBolsaPct}%` : `${h.variacionBolsaPct}%`}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                {h.precioKgNuevo != null ? (
                  <View style={styles.rowBetween}>
                    <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                      Kg: ${h.precioKgAnterior?.toLocaleString('es-AR') ?? '—'} →{' '}
                      <Text style={styles.title}>
                        ${h.precioKgNuevo.toLocaleString('es-AR')}
                      </Text>
                    </Text>
                    {h.variacionKgPct != null ? (
                      <Text
                        variant="labelLarge"
                        style={[
                          styles.tabular,
                          h.variacionKgPct > 0 ? styles.errText : styles.okText,
                        ]}
                      >
                        {h.variacionKgPct > 0 ? `+${h.variacionKgPct}%` : `${h.variacionKgPct}%`}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </Card.Content>
            </Card>
          ))
        )
      ) : null}

      {tab === 'VENCIMIENTOS' ? (
        lotesConVencimiento.length === 0 ? (
          <Card mode="outlined" style={styles.card}>
            <Card.Content>
              <Text style={styles.muted}>No hay lotes activos con fecha de vencimiento.</Text>
            </Card.Content>
          </Card>
        ) : (
          lotesConVencimiento.map((l) => {
            const vencido = l.diffDays < 0;
            const proximo = !vencido && l.diffDays <= 30;
            return (
              <Card
                key={l.idLote}
                mode="outlined"
                style={[styles.card, vencido ? styles.cardErr : proximo ? styles.cardWarn : null]}
              >
                <Card.Content style={styles.content}>
                  <View style={styles.rowBetween}>
                    <Text variant="titleMedium" style={[styles.title, styles.flex1]}>
                      {l.productoNombre}
                    </Text>
                    <Chip
                      compact
                      style={vencido ? styles.errChip : proximo ? styles.warnChip : styles.okChip}
                      textStyle={vencido ? styles.errText : proximo ? styles.warnText : styles.okText}
                    >
                      {vencido
                        ? `Vencido (${l.fechaVencimiento})`
                        : proximo
                          ? `Vence en ${l.diffDays}d (${l.fechaVencimiento})`
                          : `Vence ${l.fechaVencimiento}`}
                    </Chip>
                  </View>
                  <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                    {l.sucursalNombre} · Lote #{l.idLote} · Saldo: {l.cantidadRestanteKg.toFixed(2)} kg ·
                    Ingreso: {l.fechaIngreso}
                  </Text>
                </Card.Content>
              </Card>
            );
          })
        )
      ) : null}

      {tab === 'TRANSFERENCIAS' ? (
        <>
          <Card mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <Text variant="titleMedium" style={styles.title}>
                Nueva transferencia entre sucursales
              </Text>
              <Text variant="labelLarge" style={styles.sectionLabel}>
                Sucursal origen
              </Text>
              <View style={styles.chipsRow}>
                {activas.map((s) => (
                  <Chip
                    key={`orig-${s.idSucursal}`}
                    selected={origenId === s.idSucursal}
                    onPress={() => {
                      setOrigenId(s.idSucursal);
                      const nextDest = activas.find((x) => x.idSucursal !== s.idSucursal);
                      if (nextDest && destinoId === s.idSucursal) {
                        setDestinoId(nextDest.idSucursal);
                      }
                      setProdId(null);
                    }}
                  >
                    {s.nombre}
                  </Chip>
                ))}
              </View>

              <Text variant="labelLarge" style={styles.sectionLabel}>
                Sucursal destino
              </Text>
              {destinosDisponibles.length === 0 ? (
                <Text variant="bodySmall" style={styles.errText}>
                  Necesitás al menos 2 sucursales activas para realizar transferencias.
                </Text>
              ) : (
                <View style={styles.chipsRow}>
                  {destinosDisponibles.map((s) => (
                    <Chip
                      key={`dest-${s.idSucursal}`}
                      selected={destinoEfectivoId === s.idSucursal}
                      onPress={() => setDestinoId(s.idSucursal)}
                    >
                      {s.nombre}
                    </Chip>
                  ))}
                </View>
              )}

              <SearchablePicker
                label="Producto a transferir *"
                value={prodId != null ? String(prodId) : ''}
                options={productosOrigenOptions}
                placeholder="Seleccionar producto..."
                onSelect={(v) => setProdId(Number(v))}
              />

              <SegmentedButtons
                value={unidadTrans}
                onValueChange={(v) => setUnidadTrans(v as 'BOLSA' | 'KG')}
                buttons={[
                  { value: 'BOLSA', label: 'Por bolsas', style: { flex: 1 } },
                  { value: 'KG', label: 'Por kg', style: { flex: 1 } },
                ]}
              />

              <View style={[styles.rowGap, isLargeFont && styles.stackCol]}>
                <TextInput
                  label={unidadTrans === 'BOLSA' ? 'Cantidad de bolsas *' : 'Cantidad (kg) *'}
                  value={cantidadStr}
                  onChangeText={setCantidadStr}
                  keyboardType="decimal-pad"
                  mode="outlined"
                  style={[styles.input, styles.flex1]}
                />
                <TextInput
                  label="Motivo / nota (opcional)"
                  value={motivoTrans}
                  onChangeText={setMotivoTrans}
                  mode="outlined"
                  style={[styles.input, styles.flex1]}
                />
              </View>

              {selectedOrigenProd && cantidadKgCalculada > 0 ? (
                <Text variant="bodySmall" style={[styles.primaryText, styles.tabular]}>
                  Equivale a {cantidadKgCalculada.toFixed(2)} kg (~
                  {(cantidadKgCalculada / selectedOrigenProd.pesoBolsaKg).toFixed(2)} bolsas de{' '}
                  {selectedOrigenProd.pesoBolsaKg} kg)
                </Text>
              ) : null}

              {transErr ? <Text style={styles.errText}>{transErr}</Text> : null}

              <Button
                mode="contained"
                icon="swap-horizontal"
                onPress={handleTransfer}
                loading={submitting}
                disabled={submitting || destinosDisponibles.length === 0}
                contentStyle={styles.btn}
              >
                Confirmar transferencia FIFO
              </Button>
            </Card.Content>
          </Card>

          <Card mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <Text variant="titleMedium" style={styles.title}>
                Auditoría de transferencias ({transferencias.length})
              </Text>
              <Divider style={styles.divider} />
              {transferencias.length === 0 ? (
                <Text style={styles.muted}>Sin transferencias registradas aún.</Text>
              ) : (
                transferencias.map((t, idx) => (
                  <View key={t.idTransferencia} style={styles.transRow}>
                    <View style={styles.rowBetween}>
                      <Text variant="titleSmall" style={[styles.title, styles.flex1]}>
                        {t.productoNombre} ({t.pesoBolsaKg} kg)
                      </Text>
                      <Text variant="titleSmall" style={[styles.primaryText, styles.tabular]}>
                        {t.cantidadKg} kg
                      </Text>
                    </View>
                    <Text variant="bodySmall" style={styles.muted}>
                      {t.sucursalOrigenNombre} → {t.sucursalDestinoNombre} · Costo FIFO: $
                      {Math.round(t.costoFifoTotal).toLocaleString('es-AR')}
                    </Text>
                    <Text variant="bodySmall" style={styles.muted}>
                      Por {t.usuarioNombre} · {new Date(t.fechaHora).toLocaleString('es-AR')}
                      {t.motivo ? ` · Motivo: ${t.motivo}` : ''}
                    </Text>
                    {idx < transferencias.length - 1 ? <Divider style={styles.divider} /> : null}
                  </View>
                ))
              )}
            </Card.Content>
          </Card>
        </>
      ) : null}

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3500}>
        {snack ?? ''}
      </Snackbar>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  pageTitle: { color: COLORS.text, fontWeight: '700' },
  sectionLabel: { color: COLORS.primary, fontWeight: '700' },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  cardWarn: { borderColor: COLORS.warnText, borderWidth: 1.5 },
  cardErr: { borderColor: COLORS.errText, borderWidth: 1.5 },
  content: { gap: 10 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowGap: { flexDirection: 'row', gap: 8 },
  stackCol: { flexDirection: 'column', alignItems: 'stretch' },
  flex1: { flex: 1 },
  input: { backgroundColor: COLORS.surface },
  btn: { minHeight: 48 },
  title: { color: COLORS.text, fontWeight: '700' },
  primaryText: { color: COLORS.primary, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  okText: { color: COLORS.okText, fontWeight: '700' },
  warnText: { color: COLORS.warnText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '700' },
  okChip: { backgroundColor: COLORS.okBg, borderColor: COLORS.okText, borderWidth: 1 },
  warnChip: { backgroundColor: COLORS.warnBg, borderColor: COLORS.warnText, borderWidth: 1 },
  errChip: { backgroundColor: COLORS.errBg, borderColor: COLORS.errText, borderWidth: 1 },
  divider: { backgroundColor: COLORS.borderSubtle },
  transRow: { gap: 4, paddingVertical: 4 },
  tabular: { fontVariant: ['tabular-nums'] },
});
