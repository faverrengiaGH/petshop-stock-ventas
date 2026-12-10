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
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { USE_MOCKS } from '../../src/services/apiClient';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';
import type { ReporteConsolidado } from '../../src/types/api';

type ModoFiltro = 'MES' | 'RANGO';

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export default function ReportesConsolidadosScreen() {
  const { sucursales, ventas, gastos, ajustes, obtenerReporteConsolidado } = useStore();
  const { isWideScreen, isLargeFont } = useDeviceFontScale();

  const [modo, setModo] = useState<ModoFiltro>('MES');
  const [periodo, setPeriodo] = useState('2026-12');
  const [desde, setDesde] = useState('2026-11-01');
  const [hasta, setHasta] = useState(() => todayIso());
  const [sucursalFilter, setSucursalFilter] = useState<number | null>(null);
  const [reporteApi, setReporteApi] = useState<ReporteConsolidado | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activas = useMemo(() => sucursales.filter((s) => s.activa), [sucursales]);

  const cargarReporte = useCallback(async () => {
    if (USE_MOCKS) return;
    setLoading(true);
    setError(null);
    try {
      const params =
        modo === 'MES'
          ? { periodo, ...(sucursalFilter ? { idSucursal: sucursalFilter } : {}) }
          : {
              desde: desde.trim(),
              hasta: hasta.trim(),
              ...(sucursalFilter ? { idSucursal: sucursalFilter } : {}),
            };
      const data = await obtenerReporteConsolidado(params);
      setReporteApi(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el reporte consolidado.');
      setReporteApi(null);
    } finally {
      setLoading(false);
    }
  }, [modo, periodo, desde, hasta, sucursalFilter, obtenerReporteConsolidado]);

  useEffect(() => {
    if (modo === 'MES') {
      void cargarReporte();
    }
  }, [modo, periodo, sucursalFilter, cargarReporte]);

  const fallbackLocal = useMemo<ReporteConsolidado>(() => {
    const filtradas = sucursalFilter
      ? activas.filter((s) => s.idSucursal === sucursalFilter)
      : activas;
    const ids = new Set(filtradas.map((s) => s.idSucursal));
    const vMatch = ventas.filter(
      (v) =>
        ids.has(v.idSucursal) &&
        (modo === 'MES'
          ? v.fechaHora.startsWith(periodo)
          : v.fechaHora.slice(0, 10) >= desde && v.fechaHora.slice(0, 10) <= hasta),
    );
    const gMatch = gastos.filter(
      (g) =>
        ids.has(g.idSucursal) &&
        (modo === 'MES'
          ? g.periodo === periodo
          : g.periodo >= desde.slice(0, 7) && g.periodo <= hasta.slice(0, 7)),
    );
    const aMatch = ajustes.filter(
      (a) =>
        ids.has(a.idSucursal) &&
        (modo === 'MES'
          ? a.fechaHora.startsWith(periodo)
          : a.fechaHora.slice(0, 10) >= desde && a.fechaHora.slice(0, 10) <= hasta),
    );

    const conceptoMap = new Map<string, number>();
    for (const g of gMatch) {
      const k = g.conceptoNombre ?? g.descripcion;
      conceptoMap.set(k, (conceptoMap.get(k) ?? 0) + g.monto);
    }

    let totalVentas = 0;
    let costoFifoTotal = 0;
    let totalGastos = 0;
    let totalMermas = 0;
    let rentabilidadNetaTotal = 0;

    const rentabilidadNetaPorSucursal = filtradas.map((s) => {
      const vSuc = vMatch.filter((v) => v.idSucursal === s.idSucursal);
      const tv = vSuc.reduce((a, v) => a + v.total, 0);
      const cf = vSuc.reduce((a, v) => a + v.costoFifoTotal, 0);
      const gb = tv - cf;
      const tg = gMatch.filter((g) => g.idSucursal === s.idSucursal).reduce((a, g) => a + g.monto, 0);
      const tm = aMatch
        .filter((a) => a.idSucursal === s.idSucursal)
        .reduce((a, x) => a + x.costoMerma, 0);
      const rn = gb - tm - tg;
      totalVentas += tv;
      costoFifoTotal += cf;
      totalGastos += tg;
      totalMermas += tm;
      rentabilidadNetaTotal += rn;
      return {
        idSucursal: s.idSucursal,
        nombre: s.nombre,
        totalVentas: tv,
        costoFifoTotal: cf,
        gananciaBrutaFifo: gb,
        margenBrutoPorcentaje: tv > 0 ? Math.round((gb / tv) * 10000) / 100 : null,
        totalMermas: tm,
        totalGastos: tg,
        rentabilidadNeta: rn,
        margenNetoPorcentaje: tv > 0 ? Math.round((rn / tv) * 10000) / 100 : null,
        alertaNegativa: rn < 0,
      };
    });

    const prodMap = new Map<
      number,
      { idProducto: number; nombre: string; cantidadKg: number; monto: number; descuentoPromocion: number }
    >();
    for (const v of vMatch) {
      for (const it of v.items) {
        const cur = prodMap.get(it.idProducto) ?? {
          idProducto: it.idProducto,
          nombre: it.productoNombre,
          cantidadKg: 0,
          monto: 0,
          descuentoPromocion: 0,
        };
        cur.cantidadKg += it.kgDescontados;
        cur.monto += it.subtotal;
        cur.descuentoPromocion += it.descuentoPromocion ?? 0;
        prodMap.set(it.idProducto, cur);
      }
    }
    const prods = Array.from(prodMap.values()).map((p) => ({ ...p, desgloseSucursales: [] }));
    const gananciaBrutaTotal = totalVentas - costoFifoTotal;

    return {
      periodo: modo === 'MES' ? periodo : `${desde} a ${hasta}`,
      ventasPorSucursal: rentabilidadNetaPorSucursal.map((r) => ({
        idSucursal: r.idSucursal,
        nombre: r.nombre,
        cantidadVentas: 0,
        totalVentas: r.totalVentas,
        totalDescuentosPromocion: 0,
      })),
      totalVentas,
      totalDescuentosPromocion: 0,
      costoFifoTotal,
      gananciaBrutaTotal,
      margenBrutoPorcentaje:
        totalVentas > 0 ? Math.round((gananciaBrutaTotal / totalVentas) * 10000) / 100 : null,
      topProductosPorCantidad: [...prods].sort((a, b) => b.cantidadKg - a.cantidadKg).slice(0, 5),
      topProductosPorMonto: [...prods].sort((a, b) => b.monto - a.monto).slice(0, 5),
      gastosPorSucursal: rentabilidadNetaPorSucursal.map((r) => ({
        idSucursal: r.idSucursal,
        nombre: r.nombre,
        totalGastos: r.totalGastos,
      })),
      gastosPorConcepto: Array.from(conceptoMap.entries())
        .map(([concepto, monto]) => ({ concepto, monto }))
        .sort((a, b) => b.monto - a.monto),
      totalGastos,
      totalMermas,
      rentabilidadNetaPorSucursal,
      rentabilidadNetaTotal,
      margenNetoPorcentaje:
        totalVentas > 0 ? Math.round((rentabilidadNetaTotal / totalVentas) * 10000) / 100 : null,
    };
  }, [activas, sucursalFilter, ventas, gastos, ajustes, modo, periodo, desde, hasta]);

  const data = USE_MOCKS ? fallbackLocal : reporteApi;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={getPageScrollStyle(isWideScreen, 'admin')}
      keyboardShouldPersistTaps="handled"
    >
      <Text variant="headlineSmall" style={styles.pageTitle}>
        Reportes y Estadísticas
      </Text>

      <Card mode="outlined" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="labelLarge" style={styles.sectionLabel}>
            Filtrar por sucursal
          </Text>
          <View style={styles.chipsRow}>
            <Chip
              selected={sucursalFilter === null}
              onPress={() => setSucursalFilter(null)}
            >
              Todas las sucursales
            </Chip>
            {activas.map((s) => (
              <Chip
                key={s.idSucursal}
                selected={sucursalFilter === s.idSucursal}
                onPress={() => setSucursalFilter(s.idSucursal)}
              >
                {s.nombre}
              </Chip>
            ))}
          </View>

          <SegmentedButtons
            value={modo}
            onValueChange={(v) => setModo(v as ModoFiltro)}
            buttons={[
              { value: 'MES', label: 'Por mes' },
              { value: 'RANGO', label: 'Rango de fechas' },
            ]}
          />

          {modo === 'MES' ? (
            <PeriodoPicker value={periodo} onChange={setPeriodo} label="Período consolidado" />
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
            <Text style={styles.muted}>Calculando estadísticas...</Text>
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
          {/* Resumen financiero separado */}
          <Card mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <Text variant="titleMedium" style={styles.title}>
                Totales · {data.periodo}
              </Text>
              <View style={[styles.kpiGrid, (!isWideScreen || isLargeFont) && styles.stackCol]}>
                <View style={styles.kpiBox}>
                  <Text variant="labelMedium" style={styles.muted}>
                    Total vendido
                  </Text>
                  <Text variant="titleLarge" style={[styles.primaryVal, styles.tabular]}>
                    ${Math.round(data.totalVentas).toLocaleString('es-AR')}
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
                    ${Math.round(data.gananciaBrutaTotal).toLocaleString('es-AR')}
                  </Text>
                </View>
              </View>
              <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                Gastos fijos: -${Math.round(data.totalGastos).toLocaleString('es-AR')} · Mermas: -$
                {Math.round(data.totalMermas).toLocaleString('es-AR')}
              </Text>
              <View
                style={[
                  styles.netBox,
                  data.rentabilidadNetaTotal < 0 ? styles.errBox : styles.okBox,
                ]}
              >
                <Text
                  variant="titleMedium"
                  style={[
                    styles.tabular,
                    data.rentabilidadNetaTotal < 0 ? styles.errText : styles.okText,
                  ]}
                >
                  Rentabilidad neta: ${Math.round(data.rentabilidadNetaTotal).toLocaleString('es-AR')}
                  {data.margenNetoPorcentaje != null
                    ? ` · Margen neto: ${data.margenNetoPorcentaje}%`
                    : ''}
                </Text>
              </View>
            </Card.Content>
          </Card>

          {/* Desglose por sucursal */}
          <Card mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <Text variant="titleMedium" style={styles.title}>
                Desglose por sucursal
              </Text>
              {data.rentabilidadNetaPorSucursal.map((row, idx) => (
                <View key={row.idSucursal} style={styles.rowBlock}>
                  <Text variant="titleSmall" style={styles.title}>
                    {row.nombre}
                  </Text>
                  <Text variant="bodyMedium" style={styles.tabular}>
                    Vendido: ${Math.round(row.totalVentas).toLocaleString('es-AR')} · Costo FIFO: $
                    {Math.round(row.costoFifoTotal).toLocaleString('es-AR')}
                  </Text>
                  <Text variant="bodyMedium" style={styles.tabular}>
                    Ganancia bruta: ${Math.round(row.gananciaBrutaFifo).toLocaleString('es-AR')}
                    {row.margenBrutoPorcentaje != null ? ` (${row.margenBrutoPorcentaje}%)` : ''} ·
                    Gastos: ${Math.round(row.totalGastos).toLocaleString('es-AR')} · Mermas: $
                    {Math.round(row.totalMermas).toLocaleString('es-AR')}
                  </Text>
                  <Text
                    variant="bodyMedium"
                    style={[
                      styles.tabular,
                      row.rentabilidadNeta < 0 ? styles.errText : styles.okText,
                    ]}
                  >
                    Rentabilidad neta: ${Math.round(row.rentabilidadNeta).toLocaleString('es-AR')}
                    {row.margenNetoPorcentaje != null ? ` (${row.margenNetoPorcentaje}%)` : ''}
                  </Text>
                  {idx < data.rentabilidadNetaPorSucursal.length - 1 ? (
                    <Divider style={styles.divider} />
                  ) : null}
                </View>
              ))}
            </Card.Content>
          </Card>

          {/* Gastos por concepto nomenclado */}
          <Card mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <Text variant="titleMedium" style={styles.title}>
                Gastos fijos por concepto
              </Text>
              {data.gastosPorConcepto.length === 0 ? (
                <Text style={styles.muted}>Sin gastos fijos en el período.</Text>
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

          {/* Top 5 productos */}
          <Card mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <Text variant="titleMedium" style={styles.title}>
                Top 5 productos por monto
              </Text>
              {data.topProductosPorMonto.length === 0 ? (
                <Text style={styles.muted}>Sin datos de ventas para el período.</Text>
              ) : (
                data.topProductosPorMonto.map((p) => (
                  <Text key={p.idProducto} variant="bodyMedium" style={styles.tabular}>
                    • {p.nombre}: {p.cantidadKg.toFixed(2)} kg · $
                    {Math.round(p.monto).toLocaleString('es-AR')}
                  </Text>
                ))
              )}
            </Card.Content>
          </Card>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  pageTitle: { color: COLORS.text, fontWeight: '700' },
  sectionLabel: { color: COLORS.primary, fontWeight: '700' },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 10 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rangeBox: { gap: 8 },
  rangeRow: { flexDirection: 'row', gap: 8 },
  rangeInput: { flex: 1, backgroundColor: COLORS.surface },
  btn: { minHeight: 48 },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kpiGrid: { flexDirection: 'row', gap: 8 },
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
  errBox: { backgroundColor: COLORS.errBg, borderColor: COLORS.errText },
  netBox: { padding: 10, borderRadius: 6, borderWidth: 1 },
  primaryVal: { color: COLORS.primary, fontWeight: '700' },
  okText: { color: COLORS.okText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '700' },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowBlock: { gap: 3 },
  divider: { backgroundColor: COLORS.borderSubtle, marginTop: 6 },
  tabular: { fontVariant: ['tabular-nums'], color: COLORS.text },
});
