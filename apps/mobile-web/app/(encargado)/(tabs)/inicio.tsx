import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text } from 'react-native-paper';
import { ScreenBackground } from '../../../src/components/ScreenBackground';
import { useAuth } from '../../../src/context/AuthContext';
import { useStore } from '../../../src/context/StoreContext';
import { COLORS } from '../../../src/theme/theme';

export default function InicioScreen() {
  const { usuario } = useAuth();
  const { anotaciones } = useStore();
  const idSucursal = usuario?.idSucursal ?? 1;

  const notas = useMemo(
    () =>
      anotaciones
        .filter((a) => a.idSucursal === idSucursal)
        .sort((a, b) => b.fechaCreacion.localeCompare(a.fechaCreacion)),
    [anotaciones, idSucursal],
  );

  return (
    <ScreenBackground>
      <View style={styles.container}>
        {/* Cuadro de anotaciones arriba con scroll interno propio */}
        <Card mode="outlined" style={styles.notesCard}>
          <View style={styles.notesHeader}>
            <Text variant="titleMedium" style={styles.title}>
              Anotaciones ({notas.length})
            </Text>
            <Button compact onPress={() => router.push('/(encargado)/anotaciones')}>
              Editar
            </Button>
          </View>
          <Divider style={styles.divider} />
          <ScrollView
            style={styles.notesScroll}
            contentContainerStyle={styles.notesContent}
            nestedScrollEnabled
          >
            {notas.length === 0 ? (
              <Text variant="bodyMedium" style={styles.muted}>
                Sin anotaciones pendientes en esta sucursal.
              </Text>
            ) : (
              notas.map((n, idx) => (
                <View key={n.idAnotacion} style={styles.noteItem}>
                  <Text variant="bodyLarge" style={styles.noteText}>
                    • {n.contenido}
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    {new Date(n.fechaCreacion).toLocaleDateString('es-AR')} · {n.autorNombre}
                  </Text>
                  {idx < notas.length - 1 ? <Divider style={styles.divider} /> : null}
                </View>
              ))
            )}
          </ScrollView>
        </Card>

        {/* Botones fijos siempre abajo */}
        <View style={styles.actionsBox}>
          <Button
            mode="contained"
            icon="cart-outline"
            onPress={() => router.push('/(encargado)/(tabs)/vender')}
            buttonColor={COLORS.accent}
            textColor={COLORS.text}
            contentStyle={styles.primaryContent}
            labelStyle={styles.primaryLabel}
          >
            Vender
          </Button>

          <Button
            mode="outlined"
            icon="plus-box-outline"
            onPress={() => router.push('/(encargado)/ingresar-lote')}
            contentStyle={styles.secondaryContent}
            style={styles.secondaryBtn}
            textColor={COLORS.text}
          >
            Registrar Nuevo Stock
          </Button>

          <Button
            mode="outlined"
            icon="package-variant-closed"
            onPress={() => router.push('/(encargado)/(tabs)/stock')}
            contentStyle={styles.secondaryContent}
            style={styles.secondaryBtn}
            textColor={COLORS.text}
          >
            Editar Stock
          </Button>

          <Button
            mode="outlined"
            icon="account-cog-outline"
            onPress={() => router.push('/(encargado)/(tabs)/mas')}
            contentStyle={styles.secondaryContent}
            style={styles.secondaryBtn}
            textColor={COLORS.text}
          >
            Cuenta y Operaciones
          </Button>
        </View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    gap: 14,
    justifyContent: 'space-between',
  },
  notesCard: {
    flex: 1,
    minHeight: 160,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSubtle,
    overflow: 'hidden',
  },
  notesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  notesScroll: {
    flex: 1,
  },
  notesContent: {
    padding: 14,
    gap: 10,
  },
  actionsBox: {
    gap: 10,
  },
  primaryContent: {
    minHeight: 56,
  },
  primaryLabel: {
    fontSize: 17,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSubtle,
  },
  secondaryContent: {
    minHeight: 50,
  },
  title: {
    color: COLORS.text,
    fontWeight: '700',
  },
  muted: {
    color: COLORS.mutedText,
  },
  divider: {
    backgroundColor: COLORS.borderSubtle,
  },
  noteItem: {
    gap: 4,
  },
  noteText: {
    color: COLORS.text,
  },
});
