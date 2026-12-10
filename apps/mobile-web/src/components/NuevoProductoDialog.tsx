import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Dialog, Portal, Text, TextInput } from 'react-native-paper';
import { useStore } from '../context/StoreContext';
import { COLORS } from '../theme/theme';
import type { StockSucursalItem } from '../types/api';
import { SearchablePicker } from './SearchablePicker';

interface Props {
  visible: boolean;
  idSucursal: number;
  onDismiss: () => void;
  onCreated: (producto: StockSucursalItem) => void;
}

export function NuevoProductoDialog({ visible, idSucursal, onDismiss, onCreated }: Props) {
  const { marcas, categorias, registrarMarca, registrarCategoria, crearProductoEnSucursal } = useStore();

  const [nombre, setNombre] = useState('');
  const [marca, setMarca] = useState(marcas[0] ?? 'Purina');
  const [categoria, setCategoria] = useState(categorias[0] ?? 'Perros');
  const [pesoBolsa, setPesoBolsa] = useState('20');
  const [precioBolsa, setPrecioBolsa] = useState('');
  const [precioKg, setPrecioKg] = useState('');
  const [stockMin, setStockMin] = useState('10');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleCreate() {
    setFormErr(null);
    const pBolsa = Number(pesoBolsa.replace(',', '.'));
    const vBolsa = precioBolsa.trim() ? Number(precioBolsa.replace(',', '.')) : null;
    const vKg = precioKg.trim() ? Number(precioKg.replace(',', '.')) : null;
    const sMin = Number(stockMin.replace(',', '.')) || 0;

    setSubmitting(true);
    try {
      const created = await crearProductoEnSucursal({
        idSucursal,
        nombre,
        marca,
        categoria,
        pesoBolsaKg: pBolsa,
        precioVentaBolsa: vBolsa,
        precioVentaKg: vKg,
        stockMinimoKg: sMin,
      });
      setNombre('');
      setPrecioBolsa('');
      setPrecioKg('');
      onDismiss();
      onCreated(created);
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : 'No se pudo crear el producto.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>Nuevo producto</Dialog.Title>
        <Dialog.ScrollArea style={styles.dialogScroll}>
          <ScrollView contentContainerStyle={styles.dialogContent} keyboardShouldPersistTaps="handled">
            <TextInput label="Nombre *" value={nombre} onChangeText={setNombre} mode="outlined" style={styles.input} />
            <SearchablePicker
              label="Marca *"
              value={marca}
              options={marcas.map((m) => ({ value: m, label: m }))}
              allowCreate
              onSelect={setMarca}
              onCreateNew={registrarMarca}
            />
            <SearchablePicker
              label="Categoría *"
              value={categoria}
              options={categorias.map((c) => ({ value: c, label: c }))}
              allowCreate
              onSelect={setCategoria}
              onCreateNew={registrarCategoria}
            />
            <TextInput label="Peso bolsa (kg) *" value={pesoBolsa} onChangeText={setPesoBolsa} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
            <TextInput label="Precio bolsa ($)" value={precioBolsa} onChangeText={setPrecioBolsa} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
            <TextInput label="Precio kg ($)" value={precioKg} onChangeText={setPrecioKg} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
            <TextInput label="Mínimo (kg)" value={stockMin} onChangeText={setStockMin} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
            {formErr ? <Text style={styles.errText}>{formErr}</Text> : null}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Cancelar</Button>
          <Button mode="contained" onPress={handleCreate}>
            Crear
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: { backgroundColor: COLORS.surface, maxHeight: '85%', width: '92%', maxWidth: 520, alignSelf: 'center', borderRadius: 12 },
  dialogScroll: { paddingHorizontal: 0 },
  dialogContent: { padding: 16, gap: 10 },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
});
