import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Portal, Searchbar, Snackbar, Text, TextInput } from 'react-native-paper';
import { ScreenBackground } from '../../../src/components/ScreenBackground';
import { StatusBadge } from '../../../src/components/StatusBadge';
import { useAuth } from '../../../src/context/AuthContext';
import { useStore } from '../../../src/context/StoreContext';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS } from '../../../src/theme/theme';

type Filtro = 'TODOS' | 'BAJO' | 'INACTIVOS';

export default function StockScreen() {
  const { usuario } = useAuth();
  const { stock, crearProductoEnSucursal } = useStore();
  const { isLargeFont } = useDeviceFontScale();
  const idSucursal = usuario?.idSucursal ?? 1;

  const [query, setQuery] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('TODOS');
  const [dialogVisible, setDialogVisible] = useState(false);
  const [nombre, setNombre] = useState('');
  const [marca, setMarca] = useState('');
  const [categoria, setCategoria] = useState('Perros');
  const [pesoBolsa, setPesoBolsa] = useState('20');
  const [precioBolsa, setPrecioBolsa] = useState('');
  const [precioKg, setPrecioKg] = useState('');
  const [stockMin, setStockMin] = useState('10');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stock.filter((s) => {
      if (s.idSucursal !== idSucursal) return false;
      if (filtro === 'INACTIVOS') {
        if (s.activo) return false;
      } else {
        if (!s.activo) return false;
        if (filtro === 'BAJO' && s.estadoStock !== 'BAJO' && s.estadoStock !== 'AGOTADO') return false;
      }
      return !q || s.nombre.toLowerCase().includes(q) || s.marca.toLowerCase().includes(q);
    });
  }, [stock, idSucursal, filtro, query]);

  function handleCreateProduct() {
    setFormErr(null);
    const pBolsa = Number(pesoBolsa.replace(',', '.'));
    const vBolsa = precioBolsa.trim() ? Number(precioBolsa.replace(',', '.')) : null;
    const vKg = precioKg.trim() ? Number(precioKg.replace(',', '.')) : null;
    const sMin = Number(stockMin.replace(',', '.')) || 0;

    try {
      const created = crearProductoEnSucursal({
        idSucursal,
        nombre,
        marca,
        categoria,
        pesoBolsaKg: pBolsa,
        precioVentaBolsa: vBolsa,
        precioVentaKg: vKg,
        stockMinimoKg: sMin,
      });
      setDialogVisible(false);
      setNombre('');
      setMarca('');
      setPrecioBolsa('');
      setPrecioKg('');
      setSnack(`Producto "${created.nombre}" creado. Ahora podés ingresar su primer lote.`);
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : 'No se pudo crear el producto.');
    }
  }

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Searchbar
          placeholder="Buscar..."
          value={query}
          onChangeText={setQuery}
          style={styles.searchbar}
        />

        <View style={[styles.actionsRow, isLargeFont && styles.stackCol]}>
          <Button
            mode="contained"
            icon="plus-box-outline"
            onPress={() => router.push('/(encargado)/ingresar-lote')}
            contentStyle={styles.btn}
            style={styles.flex1}
          >
            Cargar lote
          </Button>
          <Button
            mode="outlined"
            icon="plus"
            onPress={() => setDialogVisible(true)}
            contentStyle={styles.btn}
            style={styles.flex1}
          >
            Nuevo
          </Button>
        </View>

        <View style={styles.chipsRow}>
          <Chip
            selected={filtro === 'TODOS'}
            onPress={() => setFiltro('TODOS')}
            style={styles.chip}
          >
            Activos
          </Chip>
          <Chip
            selected={filtro === 'BAJO'}
            onPress={() => setFiltro('BAJO')}
            style={styles.chip}
          >
            Stock bajo
          </Chip>
          <Chip
            selected={filtro === 'INACTIVOS'}
            onPress={() => setFiltro('INACTIVOS')}
            style={styles.chip}
          >
            Inactivos
          </Chip>
          <Chip
            icon="calculator-variant-outline"
            onPress={() => router.push('/(encargado)/valorizacion')}
            style={styles.chip}
          >
            Valorización
          </Chip>
        </View>

        {items.length === 0 ? (
          <Card mode="outlined" style={styles.card}>
            <Card.Content>
              <Text variant="bodyLarge" style={styles.muted}>
                Sin productos para el filtro seleccionado.
              </Text>
            </Card.Content>
          </Card>
        ) : (
          items.map((prod) => (
            <Card key={prod.idProducto} mode="outlined" style={styles.card}>
              <Card.Content style={styles.content}>
                <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                  <View style={styles.flex1}>
                    <Text variant="titleMedium" style={styles.title}>
                      {prod.nombre} · {prod.pesoBolsaKg} kg
                    </Text>
                    <Text variant="bodyMedium" style={[styles.muted, styles.tabular]}>
                      Stock: {prod.cantidadDisponibleKg.toFixed(2)} kg (~{prod.bolsasEquivalentes.toFixed(1)} bolsas)
                    </Text>
                    <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                      {prod.precioVentaBolsa != null
                        ? `Bolsa $${prod.precioVentaBolsa.toLocaleString('es-AR')}`
                        : 'Sin venta por bolsa'}{' '}
                      ·{' '}
                      {prod.precioVentaKg != null
                        ? `Kg $${prod.precioVentaKg.toLocaleString('es-AR')}`
                        : 'Solo bolsa cerrada'}
                    </Text>
                  </View>
                  <StatusBadge estado={prod.estadoStock} />
                </View>
                <Button
                  mode="outlined"
                  icon="pencil-outline"
                  onPress={() => router.push(`/(encargado)/producto/${prod.idProducto}`)}
                  contentStyle={styles.btn}
                >
                  Editar
                </Button>
              </Card.Content>
            </Card>
          ))
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={dialogVisible} onDismiss={() => setDialogVisible(false)} style={styles.dialog}>
          <Dialog.Title>Nuevo producto en catálogo</Dialog.Title>
          <Dialog.ScrollArea style={styles.dialogScroll}>
            <ScrollView contentContainerStyle={styles.dialogContent}>
              <TextInput label="Nombre *" value={nombre} onChangeText={setNombre} mode="outlined" style={styles.input} />
              <TextInput label="Marca" value={marca} onChangeText={setMarca} mode="outlined" style={styles.input} />
              <TextInput label="Categoría" value={categoria} onChangeText={setCategoria} mode="outlined" style={styles.input} />
              <TextInput label="Peso de bolsa (kg) *" value={pesoBolsa} onChangeText={setPesoBolsa} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
              <TextInput label="Precio bolsa ($)" value={precioBolsa} onChangeText={setPrecioBolsa} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
              <TextInput label="Precio kg ($)" value={precioKg} onChangeText={setPrecioKg} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
              <TextInput label="Mínimo (kg)" value={stockMin} onChangeText={setStockMin} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
              {formErr ? <Text style={styles.errText}>{formErr}</Text> : null}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setDialogVisible(false)}>Cancelar</Button>
            <Button mode="contained" onPress={handleCreateProduct}>
              Crear producto
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3500}>
        {snack ?? ''}
      </Snackbar>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  searchbar: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderSubtle },
  actionsRow: { flexDirection: 'row', gap: 8 },
  stackCol: { flexDirection: 'column', alignItems: 'stretch' },
  flex1: { flex: 1 },
  btn: { minHeight: 48 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: COLORS.surface, borderColor: COLORS.borderSubtle },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.borderSubtle },
  content: { gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  title: { color: COLORS.text, fontWeight: '700' },
  muted: { color: COLORS.mutedText },
  tabular: { fontVariant: ['tabular-nums'] },
  dialog: { backgroundColor: COLORS.surface, maxHeight: '85%' },
  dialogScroll: { paddingHorizontal: 0 },
  dialogContent: { padding: 16, gap: 10 },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
});
