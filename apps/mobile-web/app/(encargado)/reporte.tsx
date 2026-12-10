import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Card,
  Chip,
  Divider,
  SegmentedButtons,
  Text,
  TextInput,
} from 'react-native-paper';
import { PeriodoPicker } from '../../src/components/PeriodoPicker';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { USE_MOCKS } from '../../src/services/apiClient';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';
import type { ReporteMensual } from '../../src/types/api';

type ModoFiltro = 'MES' | 'RANGO';

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysAgoIso(days: number): string {
  const dt = new Date(Date.now() - days * 86400 * 1000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function ReporteMensualScreen() {
  const { usuario } = useAuth();
  const { ventas, ajustes, gastos, obtenerReporteMensual } = useStore();
  const { isWideScreen, isLargeFont } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  const [modo, setModo] = useState<ModoFiltro>('MES');
  const [periodo, setPeriodo] = useState('2026-12');
  const [desde, setDesde] = useState(() => daysAgoIso(30));
  const [hasta, setHasta] = useState(() => todayIso());
  const [reporteApi, setReporteApi] = useState<ReporteMensual | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargarReporte = useCallback(async () => {
    if (USE_MOCKS) return;
    setLoading(true);
    setError(null);
    try {
      const params = modo === 'MES' ? { periodo } : { desde: desde.trim(), hasta: hasta.trim() };
      const data = await obtenerReporteMensual(idSucursal, params);
      setReporteApi(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el reporte.');
      setReporteApi(null);
    } finally {
      setLoading(false);
    }
  }, [idSucursal, modo, periodo, desde, hasta, obtenerReporteMensual]);

  useEffect(() => {
    if (modo === 'MES') {
      void cargarReporte();
    }
  }, [modo, periodo, cargarReporte]);

  const fallbackLocal = useMemo<ReporteMensual>(() => {
    const vMes = ventas.filter((v) =>
      modo === 'MES'
        ? v.idSucursal === idSucursal && v.fechaHora.startsWith(periodo)
        : v.idSucursal === idSucursal &&
          v.fechaHora.slice(0, 10) >= desde &&
          v.fechaHora.slice(0, 10) <= hasta,
    );
    const totalFacturado = vMes.reduce((a, v) => a + v.total, 0);
    const costoFifoTotal = vMes.reduce((a, v) => a + v.costoFifoTotal, 0);
    const totalMermas = ajustes
      .filter((a) =>
        modo === 'MES'
          ? a.idSucursal === idSucursal && a.fechaHora.startsWith(periodo)
          : a.idSucursal === idSucursal &&
            a.fechaHora.slice(0, 10) >= desde &&
            a.fechaHora.slice(0, 10) <= hasta,
      )
      .reduce((acc, a) => acc + a.costoMerma, 0);
    const gastosFiltrados = gastos.filter((g) =>
      modo === 'MES'
        ? g.idSucursal === idSucursal && g.periodo === periodo
        : g.idSucursal === idSucursal &&
          g.periodo >= desde.slice(0, 7) &&
          g.periodo <= hasta.slice(0, 7),
    );
    const totalGastosFijos = gastosFiltrados.reduce((acc, g) => acc + g.monto, 0);
    const gananciaBrutaFifo = totalFacturado - costoFifoTotal;
    const rentabilidadNeta = gananciaBrutaFifo - totalMermas - totalGastosFijos;

    const conceptoMap = new Map<string, number>();
    for (const g of gastosFiltrados) {
      const k = g.conceptoNombre ?? g.descripcion;
      conceptoMap.set(k, (conceptoMap.get(k) ?? 0) + g.monto);
    }
    const gastosPorConcepto = Array.from(conceptoMap.entries())
      .map(([concepto, monto]) => ({ concepto, monto }))
      .sort((a, b) => b.monto - a.monto);

    const porProd = new Map<
      number,
      { idProducto: number; nombre: string; cantidadKg: number; monto: number; descuentoPromocion: number }
    >();
    let totalDescuentosPromocion = 0;
    for (const v of vMes) {
      for (const it of v.items) {
        const desc = it.descuentoPromocion ?? 0;
        totalDescuentosPromocion += desc;
        const cur = porProd.get(it.idProducto) ?? {
          idProducto: it.idProducto,
          nombre: it.productoNombre,
          cantidadKg: 0,
          monto: 0,
          descuentoPromocion: 0,
        };
        cur.cantidadKg += it.kgDescontados;
        cur.monto += it.subtotal;
        cur.descuentoPromocion += desc;
        porProd.set(it.idProducto, cur);
      }
    }
    const prods = Array.from(porProd.values());

    return {
      idSucursal,
      periodo: modo === 'MES' ? periodo : `${desde} a ${hasta}`,
      desde: modo === 'RANGO' ? desde : null,
      hasta: modo === 'RANGO' ? hasta : null,
      cantidadVentas: vMes.length,
      totalFacturado,
      totalDescuentosPromocion,
      costoFifoTotal,
      gananciaBrutaFifo,
      margenBrutoPorcentaje:
        totalFacturado > 0 ? Math.round((gananciaBrutaFifo / totalFacturado) * 10000) / 100 : null,
      totalMermas,
      totalGastosFijos,
      gastosPorConcepto,
      rentabilidadNeta,
      margenNetoPorcentaje:
        totalFacturado > 0 ? Math.round((rentabilidadNeta / totalFacturado) * 10000) / 100 : null,
      topProductosPorCantidad: [...prods].sort((a, b) => b.cantidadKg - a.cantidadKg).slice(0, 5),
      topProductosPorMonto: [...prods].sort((a, b) => b.monto - a.monto).slice(0, 5),
      comparativoMesAnterior: null,
    };
  }, [ventas, ajustes, gastos, idSucursal, modo, periodo, desde, hasta]);

  const data = USE_MOCKS ? fallbackLocal : reporteApi;

  return (
    <ScreenBackground variant="light">
      <ScrollView
        contentContainerStyle={getPageScrollStyle(isWideScreen, 'encargado')}
        keyboardShouldPersistTaps="handled"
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

        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <SegmentedButtons
              value={modo}
              onValueChange={(v) => setModo(v as ModoFiltro)}
              buttons={[
                { value: 'MES', label: 'Por mes' },
                { value: 'RANGO', label: 'Rango de fechas' },
              ]}
            />
            {modo === 'MES' ? (
              <PeriodoPicker value={periodo} onChange={setPeriodo} />
            ) : (
              <View style={styles.rangeBox}>
                <View style={[styles.rangeRow, isLargeFont && styles.stackCol]}>
                  <TextInput
                    label="Desde (AAAA-MM-DD)"
                    value={desde}
                    onChangeText={setDesde}
                    mode="outlined"
                    style={styles.rangeInput}
                  />
                  <TextInput
                    label="Hasta (AAAA-MM-DD)"
                    value={hasta}
                    onChangeText={setHasta}
                    mode="outlined"
                    style={styles.rangeInput}
                  />
                </View>
                <View style={styles.chipsRow}>
                  <Chip
                    onPress={() => {
                      setDesde(daysAgoIso(7));
                      setHasta(todayIso());
                    }}
                  >
                    Últimos 7 días
                  </Chip>
                  <Chip
                    onPress={() => {
                      setDesde(daysAgoIso(30));
                      setHasta(todayIso());
                    }}
                  >
                    Últimos 30 días
                  </Chip>
                  <Chip
                    onPress={() => {
                      setDesde('2026-11-01');
                      setHasta(todayIso());
                    }}
                  >
                    Nov–Dic 2026
                  </Chip>
                </View>
                <Button mode="contained" onPress={() => void cargarReporte()} contentStyle={styles.btn}>
                  Consultar rango
                </Button>
              </View>
            )}
          </Card.Content>
        </Card>

        {loading ? (
          <Card mode="outlined" style={styles.card}>
            <Card.Content style={styles.loadingBox}>
              <ActivityIndicator color={COLORS.primary} />
              <Text variant="bodyMedium" style={styles.muted}>
                Calculando reporte...
              </Text>
            </Card.Content>
          </Card>
        ) : null}

        {error ? (
          <Card mode="outlined" style={styles.card}>
            <Card.Content>
              <Text style={styles.errText}>{error}</Text>
            </Card.Content>
          </Card>
        ) : null}

        {data ? (
          <>
            <Card mode="outlined" style={styles.card}>
              <Card.Content style={styles.content}>
                <Text variant="titleMedium" style={styles.title}>
                  Resultados · {data.periodo}
                </Text>

                <View style={[styles.kpiRow, isLargeFont && styles.stackCol]}>
                  <View style={styles.kpiBox}>
                    <Text variant="labelMedium" style={styles.muted}>
                      Total vendido ({data.cantidadVentas} ventas)
                    </Text>
                    <Text variant="titleLarge" style={[styles.primaryVal, styles.tabular]}>
                      ${Math.round(data.totalFacturado).toLocaleString('es-AR')}
                    </Text>
                  </View>
                  <View style={styles.kpiBox}>
                    <Text variant="labelMedium" style={styles.muted}>
                      Costo compras (FIFO)
                    </Text>
                    <Text variant="titleLarge" style={[styles.title, styles.tabular]}>
                      -${Math.round(data.costoFifoTotal).toLocaleString('es-AR')}
                    </Text>
                  </View>
                  <View style={[styles.kpiBox, styles.okBox]}>
                    <Text variant="labelMedium" style={styles.okText}>
                      Ganancia bruta
                      {data.margenBrutoPorcentaje != null ? ` (${data.margenBrutoPorcentaje}%)` : ''}
                    </Text>
                    <Text variant="titleLarge" style={[styles.okText, styles.tabular]}>
                      ${Math.round(data.gananciaBrutaFifo).toLocaleString('es-AR')}
                    </Text>
                  </View>
                </View>

                <Divider style={styles.divider} />
                <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                  Descontado por promociones/redondeos: $
                  {Math.round(data.totalDescuentosPromocion).toLocaleString('es-AR')}
                </Text>
                <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                  Mermas por cierre/auditoría: -${Math.round(data.totalMermas).toLocaleString('es-AR')}
                </Text>
                <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                  Gastos fijos del período: -${Math.round(data.totalGastosFijos).toLocaleString('es-AR')}
                </Text>
                <Divider style={styles.divider} />

                <View style={[styles.netBox, data.rentabilidadNeta < 0 ? styles.netNeg : styles.netPos]}>
                  <Text
                    variant="titleMedium"
                    style={[
                      styles.tabular,
                      {
                        color: data.rentabilidadNeta < 0 ? COLORS.errText : COLORS.okText,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    Rentabilidad neta: ${Math.round(data.rentabilidadNeta).toLocaleString('es-AR')}
                    {data.margenNetoPorcentaje != null
                      ? ` · Margen neto: ${data.margenNetoPorcentaje}%`
                      : ''}
                  </Text>
                </View>

                {data.comparativoMesAnterior ? (
                  <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                    Mes anterior ({data.comparativoMesAnterior.periodoAnterior}): vendido $
                    {Math.round(data.comparativoMesAnterior.totalFacturadoAnterior).toLocaleString(
                      'es-AR',
                    )}
                    {data.comparativoMesAnterior.variacionFacturadoPorcentaje != null
                      ? ` (${data.comparativoMesAnterior.variacionFacturadoPorcentaje > 0 ? '+' : ''}${data.comparativoMesAnterior.variacionFacturadoPorcentaje}%)`
                      : ''}
                  </Text>
                ) : null}
              </Card.Content>
            </Card>

            <Card mode="outlined" style={styles.card}>
              <Card.Content style={styles.content}>
                <Text variant="titleMedium" style={styles.title}>
                  Gastos por concepto nomenclado
                </Text>
                {data.gastosPorConcepto.length === 0 ? (
                  <Text style={styles.muted}>Sin gastos fijos registrados en el período.</Text>
                ) : (
                  data.gastosPorConcepto.map((g) => (
                    <View key={g.concepto} style={styles.rowBetween}>
                      <Text variant="bodyMedium" style={styles.title}>
                        {g.concepto}
                      </Text>
                      <Text variant="bodyMedium" style={styles.tabular}>
                        ${Math.round(g.monto).toLocaleString('es-AR')}
                      </Text>
                    </View>
                  ))
                )}
              </Card.Content>
            </Card>

            <Card mode="outlined" style={styles.card}>
              <Card.Content style={styles.content}>
                <Text variant="titleMedium" style={styles.title}>
                  Top 5 productos por monto
                </Text>
                {data.topProductosPorMonto.length === 0 ? (
                  <Text style={styles.muted}>Sin ventas para el período seleccionado.</Text>
                ) : (
                  data.topProductosPorMonto.map((t) => (
                    <Text key={t.idProducto} variant="bodyMedium" style={styles.tabular}>
                      • {t.nombre}: {t.cantidadKg.toFixed(2)} kg · $
                      {Math.round(t.monto).toLocaleString('es-AR')}
                      {t.descuentoPromocion > 0
                        ? ` (Desc.: $${Math.round(t.descuentoPromocion).toLocaleString('es-AR')})`
                        : ''}
                    </Text>
                  ))
                )}
              </Card.Content>
            </Card>
          </>
        ) : null}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 10 },
  rangeBox: { gap: 8 },
  rangeRow: { flexDirection: 'row', gap: 8 },
  rangeInput: { flex: 1, backgroundColor: COLORS.surface },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  stackCol: { flexDirection: 'column', alignItems: 'stretch' },
  kpiBox: {
    flex: 1,
    padding: 10,
    borderRadius: 6,
    backgroundColor: COLORS.background,
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    gap: 2,
  },
  okBox: { backgroundColor: COLORS.okBg, borderColor: COLORS.okText },
  primaryVal: { color: COLORS.primary, fontWeight: '700' },
  okText: { color: COLORS.okText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '700' },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  divider: { backgroundColor: COLORS.borderSubtle, marginVertical: 4 },
  tabular: { fontVariant: ['tabular-nums'], color: COLORS.text },
  netBox: { padding: 10, borderRadius: 6, borderWidth: 1 },
  netPos: { backgroundColor: COLORS.okBg, borderColor: COLORS.okText },
  netNeg: { backgroundColor: COLORS.errBg, borderColor: COLORS.errText },
});
