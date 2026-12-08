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
          Volver a Vender
        </Button>
      </View>

      {ventasSucursal.length === 0 ? (
        <Card mode="outlined" style={styles.card}>
          <Card.Content>
            <Text variant="bodyLarge" style={styles.muted}>
              No hay ventas registradas en esta sucursal.
            </Text>
          </Card.Content>
        </Card>
      ) : (
        ventasSucursal.map((v) => (
          <Card key={v.idVenta} mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                <Text variant="titleMedium" style={styles.title}>
                  Venta #{v.idVenta}
                </Text>
                <Text variant="titleMedium" style={[styles.total, styles.tabular]}>
                  ${v.total.toLocaleString('es-AR')}
                </Text>
              </View>
              <Text variant="bodySmall" style={styles.muted}>
                {new Date(v.fechaHora).toLocaleString('es-AR')} · {v.vendedorNombre}
              </Text>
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
        ))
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
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.borderSubtle },
  content: { gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stackCol: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  title: { color: COLORS.text, fontWeight: '700' },
  total: { color: COLORS.primary, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  divider: { backgroundColor: COLORS.borderSubtle, marginVertical: 4 },
  itemText: { color: COLORS.text },
  tabular: { fontVariant: ['tabular-nums'] },
});
