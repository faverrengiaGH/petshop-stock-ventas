import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, SegmentedButtons, Snackbar, Text, TextInput } from 'react-native-paper';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { useAuth } from '../../src/context/AuthContext';
import { useStore } from '../../src/context/StoreContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, getPageScrollStyle, NEUMORPHIC } from '../../src/theme/theme';

function buildCallUrl(rawPhone: string): string | null {
  const trimmed = rawPhone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 6) return null;
  return `tel:${hasPlus ? '+' : ''}${digits}`;
}

function buildWhatsAppUrl(rawPhone: string, nombre: string): string | null {
  let digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) return null;
  // Normalización para números argentinos locales (ej. 342-555-0142 o 0342-555-0142)
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `549${digits.slice(1)}`;
  } else if (digits.length === 10 && !digits.startsWith('54')) {
    digits = `549${digits}`;
  }
  const msg = encodeURIComponent(`Hola ${nombre.trim()}, te contacto desde PetShop Gestión.`);
  return `https://wa.me/${digits}?text=${msg}`;
}

export default function AnotacionesScreen() {
  const { usuario } = useAuth();
  const { isWideScreen } = useDeviceFontScale();
  const {
    anotaciones,
    contactos,
    stock,
    lotes,
    crearAnotacion,
    editarAnotacion,
    eliminarAnotacion,
    crearContacto,
    eliminarContacto,
  } = useStore();
  const idSucursal = usuario?.idSucursal ?? 1;

  const [tab, setTab] = useState<'NOTAS' | 'CONTACTOS'>('NOTAS');

  // Notas
  const [contenido, setContenido] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');

  // Contactos
  const [cNombre, setCNombre] = useState('');
  const [cTelefono, setCTelefono] = useState('');
  const [cDetalle, setCDetalle] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  const avisosBajoStock = useMemo(
    () =>
      stock
        .filter(
          (s) =>
            s.idSucursal === idSucursal &&
            s.activo &&
            (s.estadoStock === 'BAJO' || s.estadoStock === 'AGOTADO'),
        )
        .sort((a, b) => a.cantidadDisponibleKg - b.cantidadDisponibleKg),
    [stock, idSucursal],
  );

  const avisosVencimiento = useMemo(() => {
    const prodMap = new Map(
      stock
        .filter((s) => s.idSucursal === idSucursal && s.activo)
        .map((s) => [s.idProducto, s]),
    );
    return lotes
      .filter(
        (l) =>
          l.idSucursal === idSucursal &&
          l.cantidadRestanteKg > 0 &&
          Boolean(l.fechaVencimiento) &&
          prodMap.has(l.idProducto),
      )
      .map((l) => {
        const diffDays = Math.ceil(
          (new Date(`${l.fechaVencimiento}T00:00:00`).getTime() - Date.now()) / 86400000,
        );
        const prod = prodMap.get(l.idProducto)!;
        return {
          idLote: l.idLote,
          idProducto: l.idProducto,
          nombre: prod.nombre,
          pesoBolsaKg: prod.pesoBolsaKg,
          cantidadRestanteKg: l.cantidadRestanteKg,
          fechaVencimiento: l.fechaVencimiento!,
          diffDays,
        };
      })
      .filter((x) => x.diffDays <= 30)
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [lotes, stock, idSucursal]);

  const listaNotas = useMemo(
    () =>
      anotaciones
        .filter((a) => a.idSucursal === idSucursal)
        .sort((a, b) => b.fechaCreacion.localeCompare(a.fechaCreacion)),
    [anotaciones, idSucursal],
  );

  const listaContactos = useMemo(
    () => contactos.filter((c) => c.idSucursal === idSucursal),
    [contactos, idSucursal],
  );

  async function handleAddNote() {
    setError(null);
    try {
      await crearAnotacion(idSucursal, usuario?.nombre ?? 'Encargado', contenido);
      setContenido('');
      setSnack('Nota guardada.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    }
  }

  async function handleSaveEdit(id: number) {
    setError(null);
    try {
      await editarAnotacion(id, editingText);
      setEditingId(null);
      setEditingText('');
      setSnack('Nota actualizada.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo actualizar.');
    }
  }

  async function handleAddContact() {
    setError(null);
    try {
      await crearContacto(idSucursal, cNombre, cTelefono, cDetalle);
      setCNombre('');
      setCTelefono('');
      setCDetalle('');
      setSnack('Contacto guardado.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el contacto.');
    }
  }

  async function handleCall(nombre: string, telefono: string) {
    const url = buildCallUrl(telefono);
    if (!url) {
      setSnack('Número de teléfono inválido para llamar.');
      return;
    }
    try {
      await Linking.openURL(url);
    } catch {
      setSnack(`No se pudo iniciar la llamada a ${nombre}.`);
    }
  }

  async function handleWhatsApp(nombre: string, telefono: string) {
    const url = buildWhatsAppUrl(telefono, nombre);
    if (!url) {
      setSnack('Número de teléfono inválido para WhatsApp.');
      return;
    }
    try {
      await Linking.openURL(url);
    } catch {
      setSnack(`No se pudo abrir WhatsApp para ${nombre}.`);
    }
  }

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

        <SegmentedButtons
          value={tab}
          onValueChange={(v) => {
            setError(null);
            setTab(v as 'NOTAS' | 'CONTACTOS');
          }}
          buttons={[
            { value: 'NOTAS', label: 'Notas' },
            { value: 'CONTACTOS', label: 'Proveedores' },
          ]}
        />

        {tab === 'NOTAS' ? (
          <>
            {avisosVencimiento.length > 0 ? (
              <Card mode="outlined" style={styles.card}>
                <Card.Content style={styles.content}>
                  <Text variant="titleMedium" style={styles.alertHeading}>
                    Avisos automáticos de vencimiento ({avisosVencimiento.length})
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    Lotes activos vencidos o próximos a vencer dentro de los próximos 30 días.
                  </Text>
                  {avisosVencimiento.map((v) => {
                    const vencido = v.diffDays < 0;
                    return (
                      <View
                        key={`exp-${v.idLote}`}
                        style={[styles.alertRow, vencido && styles.alertRowErr]}
                      >
                        <MaterialCommunityIcons
                          name="calendar-alert"
                          size={18}
                          color={vencido ? COLORS.errText : COLORS.warnText}
                        />
                        <View style={styles.flex1}>
                          <Text
                            variant="bodyMedium"
                            style={[
                              styles.title,
                              { color: vencido ? COLORS.errText : COLORS.warnText },
                            ]}
                          >
                            {vencido ? 'Vencido' : 'Por vencer'}: {v.nombre} ({v.pesoBolsaKg} kg)
                          </Text>
                          <Text variant="bodySmall" style={styles.muted}>
                            Lote #{v.idLote} ({v.cantidadRestanteKg.toFixed(2)} kg) · Vence{' '}
                            {v.fechaVencimiento}
                            {!vencido ? ` (en ${v.diffDays} días)` : ''}
                          </Text>
                        </View>
                        <Button
                          compact
                          mode="outlined"
                          onPress={() => router.push('/(encargado)/(tabs)/stock')}
                          textColor={vencido ? COLORS.errText : COLORS.warnText}
                        >
                          Ver stock
                        </Button>
                      </View>
                    );
                  })}
                </Card.Content>
              </Card>
            ) : null}

            {avisosBajoStock.length > 0 ? (
              <Card mode="outlined" style={styles.card}>
                <Card.Content style={styles.content}>
                  <Text variant="titleMedium" style={styles.alertHeading}>
                    Avisos automáticos de bajo stock ({avisosBajoStock.length})
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    Desaparecen automáticamente cuando reponés stock por encima del mínimo.
                  </Text>
                  {avisosBajoStock.map((p) => {
                    const agotado = p.estadoStock === 'AGOTADO';
                    return (
                      <View
                        key={`alert-${p.idProducto}`}
                        style={[styles.alertRow, agotado && styles.alertRowErr]}
                      >
                        <MaterialCommunityIcons
                          name={agotado ? 'alert-circle-outline' : 'alert-outline'}
                          size={18}
                          color={agotado ? COLORS.errText : COLORS.warnText}
                        />
                        <View style={styles.flex1}>
                          <Text
                            variant="bodyMedium"
                            style={{
                              color: agotado ? COLORS.errText : COLORS.warnText,
                              fontWeight: '700',
                            }}
                          >
                            {p.nombre} ({p.pesoBolsaKg} kg)
                          </Text>
                          <Text variant="bodySmall" style={styles.muted}>
                            Disponible: {p.cantidadDisponibleKg.toFixed(1)} kg · Mínimo:{' '}
                            {p.stockMinimoKg} kg
                          </Text>
                        </View>
                        <Button
                          compact
                          mode="outlined"
                          onPress={() => router.push('/(encargado)/ingresar-lote')}
                        >
                          Reponer
                        </Button>
                      </View>
                    );
                  })}
                </Card.Content>
              </Card>
            ) : null}

            <Card mode="outlined" style={styles.card}>
              <Card.Content style={styles.content}>
                <Text variant="titleMedium" style={styles.title}>
                  Nueva nota
                </Text>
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
                <Button mode="contained" onPress={handleAddNote} contentStyle={styles.btn}>
                  Guardar
                </Button>
              </Card.Content>
            </Card>

            {listaNotas.map((a) => (
              <Card key={a.idAnotacion} mode="outlined" style={styles.card}>
                <Card.Content style={styles.content}>
                  {editingId === a.idAnotacion ? (
                    <>
                      <TextInput
                        value={editingText}
                        onChangeText={setEditingText}
                        multiline
                        mode="outlined"
                        style={styles.input}
                      />
                      <View style={styles.rowBetween}>
                        <Button compact onPress={() => setEditingId(null)}>
                          Cancelar
                        </Button>
                        <Button mode="contained" compact onPress={() => handleSaveEdit(a.idAnotacion)}>
                          Guardar
                        </Button>
                      </View>
                    </>
                  ) : (
                    <>
                      <Text variant="bodyLarge" style={styles.title}>
                        {a.contenido}
                      </Text>
                      <View style={styles.rowBetween}>
                        <Text variant="bodySmall" style={styles.muted}>
                          {new Date(a.fechaCreacion).toLocaleString('es-AR')} · {a.autorNombre}
                        </Text>
                        <View style={styles.rowActions}>
                          <Button
                            compact
                            onPress={() => {
                              setEditingId(a.idAnotacion);
                              setEditingText(a.contenido);
                            }}
                          >
                            Editar
                          </Button>
                          <Button
                            compact
                            textColor={COLORS.errText}
                            onPress={() => eliminarAnotacion(a.idAnotacion)}
                          >
                            Eliminar
                          </Button>
                        </View>
                      </View>
                    </>
                  )}
                </Card.Content>
              </Card>
            ))}
          </>
        ) : (
          <>
            <Card mode="outlined" style={styles.card}>
              <Card.Content style={styles.content}>
                <Text variant="titleMedium" style={styles.title}>
                  Nuevo proveedor / contacto
                </Text>
                <TextInput
                  label="Nombre / Empresa *"
                  value={cNombre}
                  onChangeText={setCNombre}
                  mode="outlined"
                  style={styles.input}
                />
                <TextInput
                  label="Teléfono *"
                  value={cTelefono}
                  onChangeText={setCTelefono}
                  keyboardType="phone-pad"
                  mode="outlined"
                  style={styles.input}
                />
                <TextInput
                  label="Detalle (opcional)"
                  value={cDetalle}
                  onChangeText={setCDetalle}
                  mode="outlined"
                  style={styles.input}
                />
                {error ? <Text style={styles.errText}>{error}</Text> : null}
                <Button mode="contained" onPress={handleAddContact} contentStyle={styles.btn}>
                  Guardar contacto
                </Button>
              </Card.Content>
            </Card>

            {listaContactos.length === 0 ? (
              <Card mode="outlined" style={styles.card}>
                <Card.Content style={styles.content}>
                  <Text variant="bodyMedium" style={styles.muted}>
                    No hay proveedores o contactos guardados en esta sucursal.
                  </Text>
                </Card.Content>
              </Card>
            ) : (
              listaContactos.map((c) => (
                <Card key={c.idContacto} mode="outlined" style={styles.card}>
                  <Card.Content style={styles.content}>
                    <Text variant="titleMedium" style={styles.title}>
                      {c.nombre}
                    </Text>
                    <Text variant="bodyLarge" style={styles.phoneText}>
                      {c.telefono}
                    </Text>
                    {c.detalle ? (
                      <Text variant="bodySmall" style={styles.muted}>
                        {c.detalle}
                      </Text>
                    ) : null}
                    <View style={styles.contactActionsRow}>
                      <View style={styles.contactPrimaryActions}>
                        <Button
                          mode="outlined"
                          icon="phone-outline"
                          compact
                          accessibilityLabel={`Llamar a ${c.nombre}`}
                          onPress={() => handleCall(c.nombre, c.telefono)}
                          contentStyle={styles.contactBtnContent}
                          style={styles.callBtn}
                          textColor={COLORS.primary}
                        >
                          Llamar
                        </Button>
                        <Button
                          mode="contained"
                          icon="whatsapp"
                          compact
                          accessibilityLabel={`Enviar WhatsApp a ${c.nombre}`}
                          onPress={() => handleWhatsApp(c.nombre, c.telefono)}
                          contentStyle={styles.contactBtnContent}
                          buttonColor="#0F6D5E"
                          textColor="#FFFFFF"
                        >
                          WhatsApp
                        </Button>
                      </View>
                      <Button
                        compact
                        textColor={COLORS.errText}
                        onPress={() => eliminarContacto(c.idContacto)}
                      >
                        Eliminar
                      </Button>
                    </View>
                  </Card.Content>
                </Card>
              ))
            )}
          </>
        )}
      </ScrollView>

      <Snackbar visible={snack != null} onDismiss={() => setSnack(null)} duration={3000}>
        {snack ?? ''}
      </Snackbar>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  backBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.surface, borderColor: '#8FAEA9' },
  btn: { minHeight: 48 },
  card: { backgroundColor: COLORS.surface, ...NEUMORPHIC.adminCard },
  content: { gap: 8 },
  title: { color: COLORS.text, fontWeight: '600' },
  phoneText: { color: COLORS.primary, fontWeight: '700', fontVariant: ['tabular-nums'] },
  muted: { color: COLORS.mutedText },
  input: { backgroundColor: COLORS.surface },
  errText: { color: COLORS.errText, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  rowActions: { flexDirection: 'row', gap: 4 },
  rowEnd: { alignItems: 'flex-end' },
  contactActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  contactPrimaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  contactBtnContent: {
    minHeight: 40,
    paddingHorizontal: 4,
  },
  callBtn: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surface,
  },
  flex1: { flex: 1 },
  alertHeading: { color: COLORS.warnText, fontWeight: '700' },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warnBg,
    borderColor: COLORS.warnText,
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
  },
  alertRowErr: {
    backgroundColor: COLORS.errBg,
    borderColor: COLORS.errText,
  },
});
