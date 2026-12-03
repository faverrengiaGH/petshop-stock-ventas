import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import { StatusBadge } from '../../src/components/StatusBadge';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS } from '../../src/theme/theme';
import type { Usuario } from '../../src/types/api';

export default function EncargadosScreen() {
  const { encargados, sucursales, crearEncargado, editarEncargado, bajaEncargado } = useStore();
  const { isLargeFont } = useDeviceFontScale();
  const sucursalesActivas = sucursales.filter((s) => s.activa);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Usuario | null>(null);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [idSucursal, setIdSucursal] = useState<number>(sucursalesActivas[0]?.idSucursal ?? 1);
  const [err, setErr] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  function openNew() {
    setEditing(null);
    setNombre('');
    setEmail('');
    setIdSucursal(sucursalesActivas[0]?.idSucursal ?? 1);
    setErr(null);
    setDialogOpen(true);
  }

  function openEdit(u: Usuario) {
    setEditing(u);
    setNombre(u.nombre);
    setEmail(u.email);
    setIdSucursal(u.idSucursal ?? sucursalesActivas[0]?.idSucursal ?? 1);
    setErr(null);
    setDialogOpen(true);
  }

  function handleSave() {
    setErr(null);
    try {
      if (editing) {
        editarEncargado(editing.idUsuario, nombre, email, idSucursal);
        setSnack('Encargado actualizado.');
      } else {
        crearEncargado(nombre, email, idSucursal);
        setSnack('Cuenta de encargado creada.');
      }
      setDialogOpen(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo guardar.');
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
          <Text variant="titleLarge" style={styles.title}>
            Encargados ({encargados.length})
          </Text>
          <Button
            mode="contained"
            icon="account-plus-outline"
            onPress={openNew}
            disabled={sucursalesActivas.length === 0}
            contentStyle={styles.btn}
          >
            Nuevo encargado
          </Button>
        </View>

        {encargados.map((u) => (
          <Card key={u.idUsuario} mode="outlined" style={styles.card}>
            <Card.Content style={styles.content}>
              <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                <View style={styles.flex1}>
                  <Text variant="titleMedium" style={styles.title}>
                    {u.nombre}
                  </Text>
                  <Text variant="bodyMedium" style={styles.muted}>
                    {u.email} · {u.sucursalNombre}
                  </Text>
                </View>
                <StatusBadge estado={u.activo !== false ? 'NORMAL' : 'INACTIVO'} />
              </View>

              <View style={[styles.actionsRow, isLargeFont && styles.stackCol]}>
                <Button mode="outlined" onPress={() => openEdit(u)} contentStyle={styles.btn}>
                  Editar
                </Button>
                {u.activo !== false ? (
                  <Button
                    mode="text"
                    textColor={COLORS.errText}
                    onPress={() => {
                      bajaEncargado(u.idUsuario);
                      setSnack(`Encargado ${u.nombre} dado de baja.`);
                    }}
                  >
                    Dar de baja
                  </Button>
                ) : null}
              </View>
            </Card.Content>
          </Card>
        ))}
      </ScrollView>

      <Portal>
        <Dialog visible={dialogOpen} onDismiss={() => setDialogOpen(false)} style={styles.dialog}>
          <Dialog.Title>{editing ? 'Modificar encargado' : 'Registrar encargado'}</Dialog.Title>
          <Dialog.Content style={styles.content}>
            <TextInput label="Nombre *" value={nombre} onChangeText={setNombre} mode="outlined" style={styles.input} />
            <TextInput
              label="Email *"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              mode="outlined"
              style={styles.input}
            />
            <Text variant="labelLarge" style={styles.title}>
              Sucursal asignada
            </Text>
            <View style={styles.chipsRow}>
              {sucursalesActivas.map((s) => (
                <Chip
                  key={s.idSucursal}
                  selected={idSucursal === s.idSucursal}
                  onPress={() => setIdSucursal(s.idSucursal)}
                >
                  {s.nombre}
                </Chip>
              ))}
            </View>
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
  actionsRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dialog: { backgroundColor: COLORS.surface },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
});
