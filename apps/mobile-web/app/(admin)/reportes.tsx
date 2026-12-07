import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, Divider, Text } from 'react-native-paper';
import { PeriodoPicker } from '../../src/components/PeriodoPicker';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

export default function ReportesConsolidadosScreen() {
  const { sucursales, ventas, gastos, ajustes } = useStore();
  const { isWideScreen } = useDeviceFontScale();
  const [periodo, setPeriodo] = useState('2026-12');

  const data = useMemo(() => {
    const activas = sucursales.filter((s) => s.activa);
    const porSucursal = activas.map((s) => {
      const vSuc = ventas.filter((v) => v.idSucursal === s.idSucursal && v.fechaHora.startsWith(periodo));
      const totalVentas = vSuc.reduce((a, v) => a + v.total, 0);
      const costoFifo = vSuc.reduce((a, v) => a + v.costoFifoTotal, 0);
      const totalGastos = gastos
        .filter((g) => g.idSucursal === s.idSucursal && g.periodo === periodo)
        .reduce((a, g) => a + g.monto, 0);
      const totalMermas = ajustes
        .filter((a) => a.idSucursal === s.idSucursal && a.fechaHora.startsWith(periodo))
        .reduce((acc, a) => acc + a.costoMerma, 0);
      const rentabilidadNeta = totalVentas - costoFifo - totalMermas - totalGastos;
      return { sucursal: s, totalVentas, totalGastos, rentabilidadNeta };
    });

    const prodMap = new Map<string, { nombre: string; kg: number; monto: number }>();
    for (const v of ventas.filter((x) => x.fechaHora.startsWith(periodo))) {
      for (const it of v.items) {
        const cur = prodMap.get(it.productoNombre) ?? { nombre: it.productoNombre, kg: 0, monto: 0 };
        cur.kg += it.kgDescontados;
        cur.monto += it.subtotal;
        prodMap.set(it.productoNombre, cur);
      }
    }
    const top5 = Array.from(prodMap.values()).sort((a, b) => b.monto - a.monto).slice(0, 5);
    return { porSucursal, top5 };
  }, [sucursales, ventas, gastos, ajustes, periodo]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={getPageScrollStyle(isWideScreen, 'admin')}
    >
      <Text variant="headlineSmall" style={styles.pageTitle}>
        Reportes Consolidados
      </Text>
      <PeriodoPicker value={periodo} onChange={setPeriodo} label="Período consolidado" />

      <Card mode="outlined" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" style={styles.title}>
            Por sucursal
          </Text>
          {data.porSucursal.map((row) => (
            <View key={row.sucursal.idSucursal} style={styles.rowBlock}>
              <Text variant="titleSmall" style={styles.title}>
                {row.sucursal.nombre}
              </Text>
              <Text variant="bodyMedium" style={styles.tabular}>
                Ventas: ${row.totalVentas.toLocaleString('es-AR')} · Gastos: ${row.totalGastos.toLocaleString('es-AR')}
              </Text>
              <Text
                variant="bodyMedium"
                style={[
                  styles.tabular,
                  { color: row.rentabilidadNeta < 0 ? COLORS.errText : COLORS.okText, fontWeight: '700' },
                ]}
              >
                Rentabilidad neta: ${row.rentabilidadNeta.toLocaleString('es-AR')}
              </Text>
              <Divider style={styles.divider} />
            </View>
          ))}
        </Card.Content>
      </Card>

      <Card mode="outlined" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" style={styles.title}>
            Top 5 productos
          </Text>
          {data.top5.length === 0 ? (
            <Text style={styles.muted}>Sin datos de ventas para el período.</Text>
          ) : (
            data.top5.map((p) => (
              <Text key={p.nombre} variant="bodyMedium" style={styles.tabular}>
                • {p.nombre}: {p.kg.toFixed(2)} kg · ${p.monto.toLocaleString('es-AR')}
              </Text>
            ))
          )}
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 16, gap: 12, paddingBottom: 28 },
  pageTitle: { color: COLORS.text, fontWeight: '700' },
  input: { backgroundColor: COLORS.surface },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 10 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  rowBlock: { gap: 3 },
  divider: { backgroundColor: COLORS.borderSubtle, marginTop: 6 },
  tabular: { fontVariant: ['tabular-nums'], color: COLORS.text },
});
