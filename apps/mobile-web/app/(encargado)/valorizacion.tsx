import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text } from 'react-native-paper';
import { FadedScrollView } from '../../src/components/FadedScrollView';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { ProductTitle } from '../../src/components/WeightBadge';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

export default function ValorizacionFifoScreen() {
  const { usuario } = useAuth();
  const { stock, lotes } = useStore();
  const { isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  const resumen = useMemo(() => {
    return stock
      .filter((s) => s.idSucursal === idSucursal && s.cantidadDisponibleKg > 0)
      .map((s) => {
        const activeLotes = lotes
          .filter((l) => l.idSucursal === idSucursal && l.idProducto === s.idProducto && l.cantidadRestanteKg > 0)
          .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso) || a.idLote - b.idLote);
        const totalKg = activeLotes.reduce((acc, l) => acc + l.cantidadRestanteKg, 0);
        const valorTotal = activeLotes.reduce((acc, l) => acc + l.cantidadRestanteKg * l.precioCompraKg, 0);
        const costoPromKg = totalKg > 0 ? valorTotal / totalKg : 0;
        return { producto: s, activeLotes, totalKg, valorTotal, costoPromKg };
      });
  }, [stock, lotes, idSucursal]);

  return (
    <ScreenBackground variant="light">
      <FadedScrollView variant="light" contentContainerStyle={getPageScrollStyle(isWideScreen, 'encargado')}>
      <View style={styles.backWrap}>
        <Button mode="outlined" icon="arrow-left" onPress={() => router.back()} contentStyle={styles.btn} style={styles.backBtn}>
          Volver
        </Button>
      </View>

      {resumen.map(({ producto, activeLotes, totalKg, valorTotal, costoPromKg }) => (
        <Card key={producto.idProducto} mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <ProductTitle nombre={producto.nombre} pesoBolsaKg={producto.pesoBolsaKg} />
            <Text variant="bodyMedium" style={[styles.highlight, styles.tabular]}>
              Costo promedio FIFO: ${Math.round(costoPromKg).toLocaleString('es-AR')}/kg · Valor total: $
              {Math.round(valorTotal).toLocaleString('es-AR')} ({totalKg.toFixed(2)} kg)
            </Text>
            <Divider style={styles.divider} />
            {activeLotes.map((l) => (
              <Text key={l.idLote} variant="bodySmall" style={[styles.muted, styles.tabular]}>
                Lote #{l.idLote} ({l.fechaIngreso}{l.esStockInicial ? ' · Inicial' : ''}):{' '}
                {l.cantidadRestanteKg.toFixed(2)} kg × ${l.precioCompraKg.toLocaleString('es-AR')}/kg
              </Text>
            ))}
          </Card.Content>
        </Card>
      ))}
      </FadedScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  backWrap: { alignSelf: 'flex-start' },
  backBtn: { backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 8 },
  title: { color: COLORS.text, fontWeight: '700' },
  highlight: { color: COLORS.primary, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  divider: { backgroundColor: COLORS.borderSubtle },
  tabular: { fontVariant: ['tabular-nums'] },
});
