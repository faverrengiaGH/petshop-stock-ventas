import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Snackbar, Text, TextInput } from 'react-native-paper';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { COLORS } from '../../src/theme/theme';

export default function AnotacionesScreen() {
  const { usuario } = useAuth();
  const { anotaciones, crearAnotacion, eliminarAnotacion } = useStore();
  const idSucursal = usuario?.idSucursal ?? 1;

  const [contenido, setContenido] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  const lista = useMemo(
    () =>
      anotaciones
        .filter((a) => a.idSucursal === idSucursal)
        .sort((a, b) => b.fechaCreacion.localeCompare(a.fechaCreacion)),
    [anotaciones, idSucursal],
  );

  function handleAdd() {
    setError(null);
    try {
      crearAnotacion(idSucursal, usuario?.nombre ?? 'Encargado', contenido);
      setContenido('');
      setSnack('Anotación guardada.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Button mode="outlined" icon="arrow-left" onPress={() => router.back()} contentStyle={styles.btn} style={styles.backBtn}>
        Volver
      </Button>

      <Card mode="outlined" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" style={styles.title}>Nueva nota</Text>
          <TextInput
            label="Escribir nota..."
            value={contenido}
            onChangeText={setContenido}
            multiline
            numberOfLines={3}
            mode="outlined"
            style={styles.input}
          />
          {error ? <Text style={styles.errText}>{error}</Text> : null}
          <Button mode="contained" onPress={handleAdd} contentStyle={styles.btn}>
            Guardar
          </Button>
        </Card.Content>
      </Card>

      {lista.map((a) => (
        <Card key={a.idAnotacion} mode="outlined" style={styles.card}>
          <Card.Content style={styles.content}>
            <Text variant="bodyLarge" style={styles.title}>{a.contenido}</Text>
            <View style={styles.rowBetween}>
              <Text variant="bodySmall" style={styles.muted}>
                {new Date(a.fechaCreacion).toLocaleString('es-AR')} · {a.autorNombre}
              </Text>
              <Button compact textColor={COLORS.errText} onPress={() => eliminarAnotacion(a.idAnotacion)}>
                Eliminar
              </Button>
            </View>
          </Card.Content>
        </Card>
      ))}

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3000}>
        {snack ?? ''}
      </Snackbar>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  backBtn: { alignSelf: 'flex-start' },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.borderSubtle },
  content: { gap: 8 },
  title: { color: COLORS.text, fontWeight: '600' },
  muted: { color: COLORS.mutedText },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
