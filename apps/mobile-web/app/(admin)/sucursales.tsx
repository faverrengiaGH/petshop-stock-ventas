import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Dialog, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import { StatusBadge } from '../../src/components/StatusBadge';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS } from '../../src/theme/theme';
import type { SucursalResumen } from '../../src/types/api';

export default function SucursalesScreen() {
  const { sucursales, stock, ventas, crearSucursal, editarSucursal, bajaSucursal } = useStore();
  const { isLargeFont } = useDeviceFontScale();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SucursalResumen | null>(null);
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);
  const [selectedSucId, setSelectedSucId] = useState<number | null>(null);

  function openNew() {
    setEditing(null);
    setNombre('');
    setDireccion('');
    setErr(null);
    setDialogOpen(true);
  }

  function openEdit(s: SucursalResumen) {
    setEditing(s);
    setNombre(s.nombre);
    setDireccion(s.direccion);
    setErr(null);
    setDialogOpen(true);
  }

  function handleSave() {
    setErr(null);
    try {
      if (editing) {
        editarSucursal(editing.idSucursal, nombre, direccion);
        setSnack('Sucursal actualizada.');
      } else {
        crearSucursal(nombre, direccion);
        setSnack('Sucursal registrada.');
      }
      setDialogOpen(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al guardar.');
    }
  }

  const branchStock = selectedSucId != null ? stock.filter((s) => s.idSucursal === selectedSucId) : [];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
          <Text variant="titleLarge" style={styles.title}>
            Sucursales ({sucursales.length})
          </Text>
          <Button mode="contained" icon="plus" onPress={openNew} contentStyle={styles.btn}>
            Nueva sucursal
          </Button>
        </View>

        {sucursales.map((s) => {
          const totalVentas = ventas
            .filter((v) => v.idSucursal === s.idSucursal)
            .reduce((acc, v) => acc + v.total, 0);
          return (
            <Card key={s.idSucursal} mode="outlined" style={styles.card}>
              <Card.Content style={styles.content}>
                <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                  <View style={styles.flex1}>
                    <Text variant="titleMedium" style={styles.title}>
                      {s.nombre}
                    </Text>
                    <Text variant="bodyMedium" style={styles.muted}>
                      {s.direccion} · Ventas: ${totalVentas.toLocaleString('es-AR')}
                    </Text>
                  </View>
                  <StatusBadge estado={s.activa ? 'NORMAL' : 'INACTIVO'} />
                </View>

                <View style={[styles.actionsRow, isLargeFont && styles.stackCol]}>
                  <Button
                    mode="outlined"
                    onPress={() => setSelectedSucId(selectedSucId === s.idSucursal ? null : s.idSucursal)}
                    contentStyle={styles.btn}
                  >
                    {selectedSucId === s.idSucursal ? 'Ocultar stock' : 'Ver stock'}
                  </Button>
                  <Button mode="outlined" onPress={() => openEdit(s)} contentStyle={styles.btn}>
                    Editar
                  </Button>
                  {s.activa ? (
                    <Button
                      mode="text"
                      textColor={COLORS.errText}
                      onPress={() => {
                        bajaSucursal(s.idSucursal);
                        setSnack(`Sucursal "${s.nombre}" dada de baja junto con sus encargados.`);
                      }}
                    >
                      Dar de baja
                    </Button>
                  ) : null}
                </View>

                {selectedSucId === s.idSucursal ? (
                  <View style={styles.stockBox}>
                    <Text variant="labelLarge" style={styles.title}>
                      Stock actual en {s.nombre}
                    </Text>
                    {branchStock.length === 0 ? (
                      <Text style={styles.muted}>Sin productos cargados.</Text>
                    ) : (
                      branchStock.map((p) => (
                        <Text key={p.idProducto} variant="bodyMedium" style={styles.tabular}>
                          • {p.nombre} ({p.pesoBolsaKg} kg): {p.cantidadDisponibleKg.toFixed(2)} kg · Bolsa $
                          {p.precioVentaBolsa?.toLocaleString('es-AR') ?? '-'}
                        </Text>
                      ))
                    )}
                  </View>
                ) : null}
              </Card.Content>
            </Card>
          );
        })}
      </ScrollView>

      <Portal>
        <Dialog visible={dialogOpen} onDismiss={() => setDialogOpen(false)} style={styles.dialog}>
          <Dialog.Title>{editing ? 'Modificar sucursal' : 'Registrar sucursal'}</Dialog.Title>
          <Dialog.Content style={styles.content}>
            <TextInput label="Nombre *" value={nombre} onChangeText={setNombre} mode="outlined" style={styles.input} />
            <TextInput label="Dirección *" value={direccion} onChangeText={setDireccion} mode="outlined" style={styles.input} />
            {err ? <Text style={styles.errText}>{err}</Text> : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDialogOpen(false)}>Cancelar</Button>
            <Button mode="contained" onPress={handleSave}>
              Guardar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3500}>
        {snack ?? ''}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 16, gap: 12, paddingBottom: 28 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  stackCol: { flexDirection: 'column', alignItems: 'stretch' },
  flex1: { flex: 1 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.borderSubtle },
  content: { gap: 10 },
  actionsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  stockBox: { backgroundColor: COLORS.background, padding: 10, borderRadius: 6, gap: 4 },
  tabular: { fontVariant: ['tabular-nums'], color: COLORS.text },
  dialog: { backgroundColor: COLORS.surface },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
});
