import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Card, Divider, List, Text } from 'react-native-paper';
import { ScreenBackground } from '../../../src/components/ScreenBackground';
import { useAuth } from '../../../src/context/AuthContext';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../../src/theme/theme';

export default function MasScreen() {
  const { usuario, logout } = useAuth();
  const { isWideScreen } = useDeviceFontScale();

  function handleLogout() {
    logout();
    router.replace('/(auth)/login');
  }

  return (
    <ScreenBackground variant="light">
      <ScrollView contentContainerStyle={getPageScrollStyle(isWideScreen, 'encargado')}>
      <Card mode="outlined" style={styles.card}>
        <List.Item
          title="Cambios de precios"
          description="Historial de aumentos y variaciones"
          left={(p) => <List.Icon {...p} icon="trending-up" color={COLORS.primary} />}
          right={(p) => <List.Icon {...p} icon="chevron-right" />}
          onPress={() => router.push('/(encargado)/historial-precios')}
          style={styles.listItem}
        />
        <Divider />
        <List.Item
          title="Auditoría de stock"
          description="Recuento físico, diferencias y cierres de bolsa"
          left={(p) => <List.Icon {...p} icon="clipboard-check-outline" color={COLORS.primary} />}
          right={(p) => <List.Icon {...p} icon="chevron-right" />}
          onPress={() => router.push('/(encargado)/auditoria')}
          style={styles.listItem}
        />
        <Divider />
        <List.Item
          title="Ventas"
          description="Historial de la sucursal"
          left={(p) => <List.Icon {...p} icon="history" color={COLORS.primary} />}
          right={(p) => <List.Icon {...p} icon="chevron-right" />}
          onPress={() => router.push('/(encargado)/ventas')}
          style={styles.listItem}
        />
        <Divider />
        <List.Item
          title="Reporte mensual"
          description="Totales y rentabilidad"
          left={(p) => <List.Icon {...p} icon="chart-bar" color={COLORS.primary} />}
          right={(p) => <List.Icon {...p} icon="chevron-right" />}
          onPress={() => router.push('/(encargado)/reporte')}
          style={styles.listItem}
        />
        <Divider />
        <List.Item
          title="Gastos fijos"
          description="Alquiler, servicios, impuestos"
          left={(p) => <List.Icon {...p} icon="receipt" color={COLORS.primary} />}
          right={(p) => <List.Icon {...p} icon="chevron-right" />}
          onPress={() => router.push('/(encargado)/gastos')}
          style={styles.listItem}
        />
        <Divider />
        <List.Item
          title="Anotaciones"
          description="Pedidos y recordatorios"
          left={(p) => <List.Icon {...p} icon="note-text-outline" color={COLORS.primary} />}
          right={(p) => <List.Icon {...p} icon="chevron-right" />}
          onPress={() => router.push('/(encargado)/anotaciones')}
          style={styles.listItem}
        />
      </Card>

      <Card mode="outlined" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" style={styles.title}>
            {usuario?.nombre}
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            {usuario?.email} · {usuario?.sucursalNombre}
          </Text>
          <Button
            mode="outlined"
            onPress={handleLogout}
            contentStyle={styles.btnContent}
            style={styles.logoutBtn}
            textColor={COLORS.errText}
          >
            Cerrar sesión
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 14, paddingBottom: 28 },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  listItem: { minHeight: 60, justifyContent: 'center' },
  content: { gap: 8 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  btnContent: { minHeight: 48 },
  logoutBtn: { borderColor: COLORS.errText, marginTop: 6 },
});
