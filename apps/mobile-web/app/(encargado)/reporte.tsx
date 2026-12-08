import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text } from 'react-native-paper';
import { PeriodoPicker } from '../../src/components/PeriodoPicker';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

export default function ReporteMensualScreen() {
  const { usuario } = useAuth();
  const { ventas, ajustes, gastos } = useStore();
  const { isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;
  const [periodo, setPeriodo] = useState('2026-12');

  const stats = useMemo(() => {
    const vMes = ventas.filter((v) => v.idSucursal === idSucursal && v.fechaHora.startsWith(periodo));
    const totalVentas = vMes.reduce((a, v) => a + v.total, 0);
    const costoFifo = vMes.reduce((a, v) => a + v.costoFifoTotal, 0);
    const mermasMes = ajustes
      .filter((a) => a.idSucursal === idSucursal && a.fechaHora.startsWith(periodo))
      .reduce((acc, a) => acc + a.costoMerma, 0);
    const gastosMes = gastos
      .filter((g) => g.idSucursal === idSucursal && g.periodo === periodo)
      .reduce((acc, g) => acc + g.monto, 0);
    const gananciaBruta = totalVentas - costoFifo;
    const rentabilidadNeta = gananciaBruta - mermasMes - gastosMes;

    const porProd = new Map<string, { nombre: string; kg: number; monto: number; descuento: number }>();
    let totalDescuentosPromo = 0;
    for (const v of vMes) {
      for (const it of v.items) {
        const desc = it.descuentoPromocion ?? 0;
        totalDescuentosPromo += desc;
        const cur = porProd.get(it.productoNombre) ?? {
          nombre: it.productoNombre,
          kg: 0,
          monto: 0,
          descuento: 0,
        };
        cur.kg += it.kgDescontados;
        cur.monto += it.subtotal;
        cur.descuento += desc;
        porProd.set(it.productoNombre, cur);
      }
    }
    const top = Array.from(porProd.values()).sort((a, b) => b.monto - a.monto).slice(0, 5);
    return {
      count: vMes.length,
      totalVentas,
      totalDescuentosPromo,
      gananciaBruta,
      mermasMes,
      gastosMes,
      rentabilidadNeta,
      top,
    };
  }, [ventas, ajustes, gastos, idSucursal, periodo]);

  return (
    <ScreenBackground variant="light">
      <ScrollView contentContainerStyle={getPageScrollStyle(isWideScreen, 'encargado')}>
      <Button mode="outlined" icon="arrow-left" onPress={() => router.back()} contentStyle={styles.btn} style={styles.backBtn}>
        Volver
      </Button>

      <PeriodoPicker value={periodo} onChange={setPeriodo} />

      <Card mode="outlined" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" style={styles.title}>Resumen {periodo}</Text>
          <Text variant="bodyLarge" style={styles.tabular}>Ventas ({stats.count}): ${stats.totalVentas.toLocaleString('es-AR')}</Text>
          <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>Descontado por promociones: ${stats.totalDescuentosPromo.toLocaleString('es-AR')}</Text>
          <Text variant="bodyLarge" style={styles.tabular}>Ganancia bruta FIFO: ${stats.gananciaBruta.toLocaleString('es-AR')}</Text>
          <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>Mermas por cierre: -${stats.mermasMes.toLocaleString('es-AR')}</Text>
          <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>Gastos fijos: -${stats.gastosMes.toLocaleString('es-AR')}</Text>
          <Divider style={styles.divider} />
          <View style={[styles.netBox, stats.rentabilidadNeta < 0 ? styles.netNeg : styles.netPos]}>
            <Text variant="titleMedium" style={{ color: stats.rentabilidadNeta < 0 ? COLORS.errText : COLORS.okText, fontWeight: '700' }}>
              Rentabilidad neta: ${stats.rentabilidadNeta.toLocaleString('es-AR')}
            </Text>
          </View>
        </Card.Content>
      </Card>

      <Card mode="outlined" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" style={styles.title}>Top productos del período</Text>
          {stats.top.length === 0 ? (
            <Text style={styles.muted}>Sin ventas para el período seleccionado.</Text>
          ) : (
            stats.top.map((t) => (
              <Text key={t.nombre} variant="bodyMedium" style={styles.tabular}>
                • {t.nombre}: {t.kg.toFixed(2)} kg · ${t.monto.toLocaleString('es-AR')}
                {t.descuento > 0 ? ` (Desc. promo: $${t.descuento.toLocaleString('es-AR')})` : ''}
              </Text>
            ))
          )}
        </Card.Content>
      </Card>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 48 },
  input: { backgroundColor: COLORS.surface },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 8 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  divider: { backgroundColor: COLORS.borderSubtle, marginVertical: 4 },
  tabular: { fontVariant: ['tabular-nums'], color: COLORS.text },
  netBox: { padding: 10, borderRadius: 6, borderWidth: 1 },
  netPos: { backgroundColor: COLORS.okBg, borderColor: COLORS.okText },
  netNeg: { backgroundColor: COLORS.errBg, borderColor: COLORS.errText },
});
