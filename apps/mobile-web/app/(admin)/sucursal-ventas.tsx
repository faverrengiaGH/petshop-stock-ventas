import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text } from 'react-native-paper';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

export default function AdminSucursalVentasScreen() {
  const { idSucursal: paramId } = useLocalSearchParams<{ idSucursal?: string }>();
  const { sucursales, ventas } = useStore();
  const { isWideScreen, isLargeFont } = useDeviceFontScale();

  const idSucursal = Number(paramId) || (sucursales[0]?.idSucursal ?? 1);
  const sucursal = sucursales.find((s) => s.idSucursal === idSucursal);

  const ventasSucursal = useMemo(
    () =>
      ventas
        .filter((v) => v.idSucursal === idSucursal)
        .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
    [ventas, idSucursal],
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={getPageScrollStyle(isWideScreen, 'admin')}
    >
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

      <Text variant="headlineSmall" style={styles.pageTitle}>
        Historial de ventas · {sucursal?.nombre ?? `Sucursal #${idSucursal}`} ({ventasSucursal.length})
      </Text>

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
              </Card.Content>
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btn: { minHeight: 48 },
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  pageTitle: { color: COLORS.text, fontWeight: '700' },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  stackCol: { flexDirection: 'column', alignItems: 'stretch' },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  total: { color: COLORS.primary, fontWeight: '700' },
  profitLine: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  okText: { color: COLORS.okText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '700' },
  divider: { backgroundColor: COLORS.borderSubtle, marginVertical: 4 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  itemText: { color: COLORS.text, flex: 1 },
  itemAmount: { color: COLORS.text, fontWeight: '700' },
  tabular: { fontVariant: ['tabular-nums'] },
});
