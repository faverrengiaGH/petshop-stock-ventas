import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

export default function AdminResumenScreen() {
  const { logout } = useAuth();
  const { sucursales, ventas, gastos, ajustes, alertas } = useStore();
  const { isLargeFont, isWideScreen } = useDeviceFontScale();
  const periodo = '2026-12';

  const kpis = useMemo(() => {
    const vMes = ventas.filter((v) => v.fechaHora.startsWith(periodo));
    const totalVentas = vMes.reduce((a, v) => a + v.total, 0);
    const costoFifo = vMes.reduce((a, v) => a + v.costoFifoTotal, 0);
    const totalGastos = gastos
      .filter((g) => g.periodo === periodo)
      .reduce((a, g) => a + g.monto, 0);
    const totalMermas = ajustes
      .filter((a) => a.fechaHora.startsWith(periodo))
      .reduce((acc, a) => acc + a.costoMerma, 0);
    const rentabilidadNeta = totalVentas - costoFifo - totalMermas - totalGastos;
    return { totalVentas, totalGastos, rentabilidadNeta };
  }, [ventas, gastos, ajustes]);

  const activas = sucursales.filter((s) => s.activa);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={getPageScrollStyle(isWideScreen, 'admin')}
    >
      <View style={[styles.headerRow, (!isWideScreen || isLargeFont) && styles.stackCol]}>
        <View style={isWideScreen && !isLargeFont ? styles.flex1 : undefined}>
          <Text variant="headlineSmall" style={styles.title}>
            Resumen Consolidado ({periodo})
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            {activas.length} sucursales activas
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Button
            mode="contained"
            icon="storefront-outline"
            onPress={() => router.push('/(admin)/sucursales')}
            contentStyle={styles.btnContent}
          >
            Ver Sucursales
          </Button>
          {!isWideScreen ? (
            <Button
              mode="outlined"
              onPress={() => {
                logout();
                router.replace('/(auth)/login');
              }}
              textColor={COLORS.errText}
              contentStyle={styles.btnContent}
            >
              Salir
            </Button>
          ) : null}
        </View>
      </View>

      <View style={[styles.kpiGrid, (!isWideScreen || isLargeFont) && styles.stackCol]}>
        <Card mode="outlined" style={[styles.kpiCard, isWideScreen && !isLargeFont && styles.flex1]}>
          <Card.Content>
            <Text variant="labelLarge" style={styles.muted}>
              Ventas consolidadas
            </Text>
            <Text variant="headlineSmall" style={[styles.kpiVal, styles.tabular]}>
              ${kpis.totalVentas.toLocaleString('es-AR')}
            </Text>
          </Card.Content>
        </Card>

        <Card mode="outlined" style={[styles.kpiCard, isWideScreen && !isLargeFont && styles.flex1]}>
          <Card.Content>
            <Text variant="labelLarge" style={styles.muted}>
              Gastos fijos
            </Text>
            <Text variant="headlineSmall" style={[styles.kpiVal, styles.tabular]}>
              ${kpis.totalGastos.toLocaleString('es-AR')}
            </Text>
          </Card.Content>
        </Card>

        <Card
          mode="outlined"
          style={[
            styles.kpiCard,
            kpis.rentabilidadNeta >= 0 ? styles.okCard : styles.errCard,
            isWideScreen && !isLargeFont && styles.flex1,
          ]}
        >
          <Card.Content>
            <Text
              variant="labelLarge"
              style={{ color: kpis.rentabilidadNeta >= 0 ? COLORS.okText : COLORS.errText, fontWeight: '700' }}
            >
              Rentabilidad neta FIFO
            </Text>
            <Text
              variant="headlineSmall"
              style={[
                styles.kpiVal,
                styles.tabular,
                { color: kpis.rentabilidadNeta >= 0 ? COLORS.okText : COLORS.errText },
              ]}
            >
              ${kpis.rentabilidadNeta.toLocaleString('es-AR')}
            </Text>
          </Card.Content>
        </Card>
      </View>

      <Card mode="outlined" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" style={styles.title}>
            Alertas Activas ({alertas.length})
          </Text>
          {alertas.length === 0 ? (
            <Text style={styles.muted}>Sin alertas activas en las sucursales.</Text>
          ) : (
            alertas.map((a) => (
              <View key={a.id} style={styles.alertRow}>
                <MaterialCommunityIcons name="alert-outline" size={18} color={COLORS.warnText} />
                <Text variant="bodyMedium" style={styles.alertText}>
                  {a.sucursalNombre} — {a.mensaje}
                </Text>
              </View>
            ))
          )}
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: 16, gap: 14, paddingBottom: 28 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
    marginBottom: 8,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  stackCol: { flexDirection: 'column', alignItems: 'stretch' },
  flex1: { flex: 1 },
  title: { color: COLORS.text, fontWeight: '700', marginBottom: 4 },
  muted: { color: COLORS.mutedText },
  btnContent: { minHeight: 48 },
  kpiGrid: { flexDirection: 'row', gap: 12 },
  kpiCard: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  okCard: { backgroundColor: COLORS.okBg, borderColor: COLORS.okText },
  errCard: { backgroundColor: COLORS.errBg, borderColor: COLORS.errText },
  kpiVal: { color: COLORS.text, fontWeight: '700', marginTop: 4 },
  tabular: { fontVariant: ['tabular-nums'] },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 10 },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warnBg,
    borderColor: COLORS.warnText,
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
  },
  alertText: { color: COLORS.warnText, fontWeight: '600', flex: 1 },
});
