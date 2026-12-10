import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Dialog, Portal, Searchbar, Snackbar, Text, TextInput } from 'react-native-paper';
import { FadedScrollView } from '../../src/components/FadedScrollView';
import { StatusBadge } from '../../src/components/StatusBadge';
import { ProductTitle } from '../../src/components/WeightBadge';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC, RADIUS, SPACING } from '../../src/theme/theme';
import type { SucursalResumen } from '../../src/types/api';

export default function SucursalesScreen() {
  const {
    sucursales,
    stock,
    ventas,
    crearSucursal,
    editarSucursal,
    bajaSucursal,
    editarProducto,
    actualizarPrecios,
  } = useStore();
  const { isLargeFont, isWideScreen } = useDeviceFontScale();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SucursalResumen | null>(null);
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);
  const [selectedSucId, setSelectedSucId] = useState<number | null>(null);
  const [stockQuery, setStockQuery] = useState('');
  const [confirmBajaSuc, setConfirmBajaSuc] = useState<SucursalResumen | null>(null);
  const [priceProdId, setPriceProdId] = useState<number | null>(null);
  const [pNombre, setPNombre] = useState('');
  const [pMarca, setPMarca] = useState('');
  const [pCategoria, setPCategoria] = useState('');
  const [pPeso, setPPeso] = useState('');
  const [pBolsa, setPBolsa] = useState('');
  const [pKg, setPKg] = useState('');
  const [pPromo, setPPromo] = useState('0');
  const [pStockMin, setPStockMin] = useState('0');
  const [pErr, setPErr] = useState<string | null>(null);
  const [savingProd, setSavingProd] = useState(false);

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

  async function handleSave() {
    setErr(null);
    try {
      if (editing) {
        await editarSucursal(editing.idSucursal, nombre, direccion);
        setSnack('Sucursal actualizada.');
      } else {
        await crearSucursal(nombre, direccion);
        setSnack('Sucursal registrada.');
      }
      setDialogOpen(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al guardar.');
    }
  }

  const branchStock = selectedSucId != null ? stock.filter((s) => s.idSucursal === selectedSucId) : [];
  const filteredBranchStock = branchStock.filter((p) => {
    const q = stockQuery.trim().toLowerCase();
    return !q || p.nombre.toLowerCase().includes(q) || p.marca.toLowerCase().includes(q);
  });

  return (
    <View style={styles.screen}>
      <FadedScrollView variant="light" contentContainerStyle={getPageScrollStyle(isWideScreen, 'admin')}>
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
                    onPress={() => {
                      setSelectedSucId(selectedSucId === s.idSucursal ? null : s.idSucursal);
                      setStockQuery('');
                    }}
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
                      onPress={() => setConfirmBajaSuc(s)}
                    >
                      Dar de baja
                    </Button>
                  ) : null}
                </View>

                {selectedSucId === s.idSucursal ? (
                  <View style={styles.stockBox}>
                    <Text variant="labelLarge" style={styles.title}>
                      Stock y precios en {s.nombre} ({filteredBranchStock.length})
                    </Text>
                    <Searchbar
                      placeholder="Buscar producto o marca..."
                      value={stockQuery}
                      onChangeText={setStockQuery}
                      style={styles.stockSearch}
                    />
                    {filteredBranchStock.length === 0 ? (
                      <Text style={styles.muted}>Sin productos coincidentes.</Text>
                    ) : (
                      filteredBranchStock.map((p) => (
                        <View key={p.idProducto} style={styles.branchProdCard}>
                          <View style={[styles.rowBetween, isLargeFont && styles.stackCol]}>
                            <View style={[styles.flex1, styles.branchProdInfo]}>
                              <ProductTitle nombre={p.nombre} pesoBolsaKg={p.pesoBolsaKg} />
                              <Text variant="bodySmall" style={[styles.muted, styles.tabular]}>
                                {p.marca} · {p.categoria} · Stock: {p.cantidadDisponibleKg.toFixed(2)} kg
                              </Text>
                              <Text variant="bodySmall" style={[styles.tabular, styles.priceLine]}>
                                Bolsa ${p.precioVentaBolsa?.toLocaleString('es-AR') ?? '-'} · Kg $
                                {p.precioVentaKg?.toLocaleString('es-AR') ?? '-'}
                                {p.promocionPorcentaje ? ` (-${p.promocionPorcentaje}%)` : ''}
                              </Text>
                              <View style={styles.badgeWrap}>
                                <StatusBadge estado={p.estadoStock} />
                              </View>
                            </View>
                            <Button
                              mode="outlined"
                              icon="pencil-outline"
                              onPress={() => {
                                setPriceProdId(p.idProducto);
                                setPNombre(p.nombre);
                                setPMarca(p.marca);
                                setPCategoria(p.categoria);
                                setPPeso(String(p.pesoBolsaKg));
                                setPBolsa(p.precioVentaBolsa != null ? String(p.precioVentaBolsa) : '');
                                setPKg(p.precioVentaKg != null ? String(p.precioVentaKg) : '');
                                setPPromo(p.promocionPorcentaje ? String(p.promocionPorcentaje) : '0');
                                setPStockMin(String(p.stockMinimoKg));
                                setPErr(null);
                              }}
                              contentStyle={styles.editProdBtnContent}
                              style={styles.editProdBtn}
                            >
                              Editar
                            </Button>
                          </View>
                        </View>
                      ))
                    )}
                  </View>
                ) : null}
              </Card.Content>
            </Card>
          );
        })}
      </FadedScrollView>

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
        <Dialog visible={confirmBajaSuc != null} onDismiss={() => setConfirmBajaSuc(null)} style={styles.dialog}>
          <Dialog.Title style={{ color: COLORS.errText }}>Confirmar baja de sucursal</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              ¿Dar de baja "{confirmBajaSuc?.nombre}"? Todos sus encargados asignados quedarán inactivos automáticamente. El historial de ventas se conserva.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmBajaSuc(null)}>Cancelar</Button>
            <Button
              mode="contained"
              buttonColor={COLORS.errText}
              onPress={() => {
                if (!confirmBajaSuc) return;
                bajaSucursal(confirmBajaSuc.idSucursal);
                setSnack(`Sucursal "${confirmBajaSuc.nombre}" dada de baja.`);
                setConfirmBajaSuc(null);
              }}
            >
              Confirmar baja
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={priceProdId != null} onDismiss={() => setPriceProdId(null)} style={styles.dialog}>
          <Dialog.Title>Editar producto</Dialog.Title>
          <Dialog.ScrollArea style={styles.dialogScroll}>
            <ScrollView contentContainerStyle={styles.dialogScrollContent} keyboardShouldPersistTaps="handled">
              <TextInput label="Nombre *" value={pNombre} onChangeText={setPNombre} mode="outlined" style={styles.input} />
              <TextInput label="Marca *" value={pMarca} onChangeText={setPMarca} mode="outlined" style={styles.input} />
              <TextInput label="Categoría *" value={pCategoria} onChangeText={setPCategoria} mode="outlined" style={styles.input} />
              <TextInput label="Peso bolsa (kg) *" value={pPeso} onChangeText={setPPeso} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
              <TextInput label="Precio bolsa ($)" value={pBolsa} onChangeText={setPBolsa} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
              <TextInput label="Precio kg ($)" value={pKg} onChangeText={setPKg} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
              <TextInput label="Promoción (%)" value={pPromo} onChangeText={setPPromo} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
              <TextInput label="Stock mínimo (kg)" value={pStockMin} onChangeText={setPStockMin} keyboardType="decimal-pad" mode="outlined" style={styles.input} />
              {pErr ? <Text style={styles.errText}>{pErr}</Text> : null}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setPriceProdId(null)} disabled={savingProd}>Cancelar</Button>
            <Button
              mode="contained"
              loading={savingProd}
              disabled={savingProd}
              onPress={async () => {
                if (selectedSucId == null || priceProdId == null) return;
                const pesoNum = Number(pPeso.replace(',', '.'));
                if (!pNombre.trim() || !pMarca.trim() || !pCategoria.trim() || !Number.isFinite(pesoNum) || pesoNum <= 0) {
                  setPErr('Completá nombre, marca, categoría y un peso mayor a cero.');
                  return;
                }
                setPErr(null);
                setSavingProd(true);
                try {
                  await editarProducto({
                    idProducto: priceProdId,
                    nombre: pNombre,
                    marca: pMarca,
                    categoria: pCategoria,
                    pesoBolsaKg: pesoNum,
                  });
                  await actualizarPrecios({
                    idSucursal: selectedSucId,
                    idProducto: priceProdId,
                    precioVentaBolsa: pBolsa.trim() ? Number(pBolsa.replace(',', '.')) : null,
                    precioVentaKg: pKg.trim() ? Number(pKg.replace(',', '.')) : null,
                    promocionPorcentaje: Number(pPromo.replace(',', '.')) || null,
                    stockMinimoKg: Number(pStockMin.replace(',', '.')) || 0,
                  });
                  setSnack('Producto y precios actualizados.');
                  setPriceProdId(null);
                } catch (e) {
                  setPErr(e instanceof Error ? e.message : 'Error al actualizar.');
                } finally {
                  setSavingProd(false);
                }
              }}
            >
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
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 10 },
  actionsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  stockBox: {
    backgroundColor: COLORS.background,
    padding: SPACING.md,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: SPACING.md,
  },
  stockSearch: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: '#B5CECA',
  },
  branchProdCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: '#B5CECA',
    padding: SPACING.md,
  },
  branchProdInfo: { gap: 3 },
  priceLine: { fontWeight: '600' },
  badgeWrap: { alignSelf: 'flex-start', marginTop: 4 },
  editProdBtn: { borderRadius: RADIUS.control, borderColor: COLORS.primary },
  editProdBtnContent: { minHeight: 40, paddingHorizontal: 4 },
  dialogScroll: { maxHeight: 420 },
  dialogScrollContent: { gap: SPACING.sm, paddingVertical: SPACING.sm },
  tabular: { fontVariant: ['tabular-nums'], color: COLORS.text },
  dialog: { backgroundColor: COLORS.surface, width: '92%', maxWidth: 520, alignSelf: 'center', borderRadius: RADIUS.tile },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
});
