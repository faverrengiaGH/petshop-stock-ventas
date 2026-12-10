import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text } from 'react-native-paper';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle } from '../../src/theme/theme';

export default function VentasSucursalScreen() {
  const { usuario } = useAuth();
  const { ventas } = useStore();
  const { isLargeFont, isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  // RN-25-1: El Encargado solo visualiza ventas de su propia sucursal
  const ventasSucursal = useMemo(
    () =>
      ventas
        .filter((v) => v.idSucursal === idSucursal)
        .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
    [ventas, idSucursal],
  );

  const totales = useMemo(() => {
    const vendido = ventasSucursal.reduce((acc, v) => acc + v.total, 0);
    const costo = ventasSucursal.reduce((acc, v) => acc + v.costoFifoTotal, 0);
    const ganancia = Math.round((vendido - costo) * 100) / 100;
    const margenPct = vendido > 0 ? Math.round((ganancia / vendido) * 1000) / 10 : null;
    return { vendido, costo, ganancia, margenPct };
  }, [ventasSucursal]);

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

        {ventasSucursal.length > 0 ? (
          <Card mode="outlined" style={styles.summaryCard}>
            <Card.Content style={styles.content}>
              <Text variant="titleMedium" style={styles.title}>
                Resumen de ventas ({ventasSucursal.length})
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
              <Card key={v.idVenta} mode="outlined" style={styles.card}>
                <Card.Content style={styles.content}>
                  <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                    <Text variant="titleMedium" style={styles.title}>
                      Venta #{v.idVenta}
                    </Text>
                    <Text variant="titleMedium" style={[styles.total, styles.tabular]}>
                      Vendido: ${v.total.toLocaleString('es-AR')}
                    </Text>
                  </View>
                  <Text variant="bodySmall" style={styles.muted}>
                    {new Date(v.fechaHora).toLocaleString('es-AR')} · {v.vendedorNombre}
                  </Text>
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
                  <Divider style={styles.divider} />
                  {v.items.map((it, idx) => (
                    <Text key={idx} variant="bodyMedium" style={[styles.itemText, styles.tabular]}>
                      • {it.productoNombre} —{' '}
                      {it.formato === 'BOLSA' ? `${it.cantidad} bolsa(s)` : `${it.kgDescontados} kg`} ($
                      {it.subtotal.toLocaleString('es-AR')})
                    </Text>
                  ))}
                </Card.Content>
              </Card>
            );
          })
        )}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  headerRow: { alignSelf: 'flex-start' },
  backBtn: { backgroundColor: COLORS.surface },
  btn: { minHeight: 48 },
  summaryCard: { backgroundColor: COLORS.surface, borderColor: COLORS.primary, borderWidth: 1.5 },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.borderSubtle },
  content: { gap: 6 },
  metricsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  metricBox: {
    flex: 1,
    padding: 10,
    borderRadius: 6,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 2,
  },
  profitBoxOk: { backgroundColor: COLORS.okBg, borderColor: COLORS.okText },
  profitBoxErr: { backgroundColor: COLORS.errBg, borderColor: COLORS.errText },
  profitLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: COLORS.background,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stackCol: { flexDirection: 'column', alignItems: 'stretch', gap: 6 },
  title: { color: COLORS.text, fontWeight: '700' },
  total: { color: COLORS.primary, fontWeight: '700' },
  okText: { color: COLORS.okText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  divider: { backgroundColor: COLORS.borderSubtle, marginVertical: 4 },
  itemText: { color: COLORS.text },
  tabular: { fontVariant: ['tabular-nums'] },
});
