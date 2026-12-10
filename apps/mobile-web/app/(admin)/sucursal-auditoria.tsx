import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, Text } from 'react-native-paper';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';
import type { TipoAjusteStock } from '../../src/types/api';

type FiltroTipo = 'TODOS' | TipoAjusteStock;

function labelTipo(tipo: TipoAjusteStock): string {
  if (tipo === 'AUDITORIA_INVENTARIO') return 'Auditoría física';
  if (tipo === 'MERMA_CIERRE_BOLSA') return 'Cierre de bolsa';
  return 'Ajuste manual';
}

function formatFechaHora(iso: string): string {
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminSucursalAuditoriaScreen() {
  const { idSucursal: paramId } = useLocalSearchParams<{ idSucursal?: string }>();
  const { sucursales, ajustes, auditoriaVentas } = useStore();
  const { isWideScreen } = useDeviceFontScale();

  const idSucursal = Number(paramId) || (sucursales[0]?.idSucursal ?? 1);
  const sucursal = sucursales.find((s) => s.idSucursal === idSucursal);
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODOS');

  const historial = useMemo(
    () =>
      ajustes
        .filter((a) => {
          if (a.idSucursal !== idSucursal) return false;
          if (filtroTipo !== 'TODOS' && a.tipo !== filtroTipo) return false;
          return true;
        })
        .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
    [ajustes, idSucursal, filtroTipo],
  );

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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={getPageScrollStyle(isWideScreen, 'admin')}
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

      <Text variant="headlineSmall" style={styles.pageTitle}>
        Log de auditoría · {sucursal?.nombre ?? `Sucursal #${idSucursal}`}
      </Text>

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
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  btn: { minHeight: 48 },
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  pageTitle: { color: COLORS.text, fontWeight: '700' },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 10 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  histRow: { gap: 4, paddingVertical: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  tipoBadge: { color: COLORS.primary, fontWeight: '700' },
  okText: { color: COLORS.okText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '700' },
  motivoText: { color: COLORS.text },
  divider: { backgroundColor: COLORS.borderSubtle, marginTop: 8 },
  tabular: { fontVariant: ['tabular-nums'] },
});
