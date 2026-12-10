import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, Text } from 'react-native-paper';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

type FiltroVar = 'TODOS' | 'AUMENTOS' | 'BAJAS';

export default function HistorialPreciosEncargadoScreen() {
  const { usuario } = useAuth();
  const { historialPrecios } = useStore();
  const { isWideScreen } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;
  const [filtro, setFiltro] = useState<FiltroVar>('TODOS');

  const items = useMemo(() => {
    return historialPrecios
      .filter((h) => h.idSucursal === idSucursal)
      .filter((h) => {
        const varRef = h.variacionBolsaPct ?? h.variacionKgPct ?? 0;
        if (filtro === 'AUMENTOS') return varRef > 0;
        if (filtro === 'BAJAS') return varRef < 0;
        return true;
      });
  }, [historialPrecios, idSucursal, filtro]);

  return (
    <ScreenBackground variant="light">
      <ScrollView contentContainerStyle={getPageScrollStyle(isWideScreen, 'encargado')}>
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
            <Text variant="titleLarge" style={styles.title}>
              Cambios de precios y aumentos
            </Text>
            <View style={styles.chipsRow}>
              <Chip selected={filtro === 'TODOS'} onPress={() => setFiltro('TODOS')}>
                Todos ({historialPrecios.filter((h) => h.idSucursal === idSucursal).length})
              </Chip>
              <Chip selected={filtro === 'AUMENTOS'} onPress={() => setFiltro('AUMENTOS')}>
                Aumentos
              </Chip>
              <Chip selected={filtro === 'BAJAS'} onPress={() => setFiltro('BAJAS')}>
                Bajas
              </Chip>
            </View>
          </Card.Content>
        </Card>

        {items.length === 0 ? (
          <Card mode="outlined" style={styles.card}>
            <Card.Content>
              <Text variant="bodyMedium" style={styles.muted}>
                Sin cambios de precios registrados para este filtro.
              </Text>
            </Card.Content>
          </Card>
        ) : (
          items.map((h) => {
            const varBolsa = h.variacionBolsaPct;
            const varKg = h.variacionKgPct;
            return (
              <Card key={h.idHistorial} mode="outlined" style={styles.card}>
                <Card.Content style={styles.content}>
                  <View style={styles.rowBetween}>
                    <Text variant="titleMedium" style={[styles.title, styles.flex1]}>
                      {h.productoNombre} ({h.pesoBolsaKg} kg)
                    </Text>
                    <Text variant="bodySmall" style={styles.muted}>
                      {new Date(h.fechaHora).toLocaleDateString('es-AR')}
                    </Text>
                  </View>
                  <Text variant="bodySmall" style={styles.muted}>
                    Modificado por {h.usuarioNombre}
                  </Text>
                  <Divider style={styles.divider} />
                  {h.precioBolsaNuevo != null ? (
                    <View style={styles.rowBetween}>
                      <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                        Bolsa: ${h.precioBolsaAnterior?.toLocaleString('es-AR') ?? '—'} →{' '}
                        <Text style={styles.title}>
                          ${h.precioBolsaNuevo.toLocaleString('es-AR')}
                        </Text>
                      </Text>
                      {varBolsa != null ? (
                        <Text
                          variant="labelLarge"
                          style={[
                            styles.tabular,
                            varBolsa > 0 ? styles.errText : styles.okText,
                          ]}
                        >
                          {varBolsa > 0 ? `+${varBolsa}%` : `${varBolsa}%`}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                  {h.precioKgNuevo != null ? (
                    <View style={styles.rowBetween}>
                      <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                        Kg: ${h.precioKgAnterior?.toLocaleString('es-AR') ?? '—'} →{' '}
                        <Text style={styles.title}>
                          ${h.precioKgNuevo.toLocaleString('es-AR')}
                        </Text>
                      </Text>
                      {varKg != null ? (
                        <Text
                          variant="labelLarge"
                          style={[
                            styles.tabular,
                            varKg > 0 ? styles.errText : styles.okText,
                          ]}
                        >
                          {varKg > 0 ? `+${varKg}%` : `${varKg}%`}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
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
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 8 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  flex1: { flex: 1 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  okText: { color: COLORS.okText, fontWeight: '700' },
  errText: { color: COLORS.errText, fontWeight: '700' },
  divider: { backgroundColor: COLORS.borderSubtle },
  tabular: { fontVariant: ['tabular-nums'] },
});
