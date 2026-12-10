import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Dialog, Portal, Text, TextInput } from 'react-native-paper';
import { useStore } from '../context/StoreContext';
import { COLORS } from '../theme/theme';

const MOTIVOS_CIERRE = [
  'Bolsa vacía en mostrador',
  'Diferencia de pesaje',
  'Rotura o pérdida',
  'Humedad / merma natural',
];

interface Props {
  visible: boolean;
  idSucursal: number;
  idProducto: number | null;
  productoNombre: string;
  onDismiss: () => void;
  onSuccess: (mensaje: string) => void;
}

export function TerminarBolsaDialog({
  visible,
  idSucursal,
  idProducto,
  productoNombre,
  onDismiss,
  onSuccess,
}: Props) {
  const { obtenerRemanenteBolsa, terminarBolsa } = useStore();
  const [kgInput, setKgInput] = useState('0');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<{ idLote: number; cantidadSugeridaKg: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    if (!visible || idProducto == null) {
      setInfo(null);
      return;
    }
    setError(null);
    setMotivo('');
    void obtenerRemanenteBolsa(idSucursal, idProducto).then((res) => {
      if (!active) return;
      setInfo(res);
      if (res) {
        setKgInput(String(res.cantidadSugeridaKg));
      }
    });
    return () => {
      active = false;
    };
  }, [visible, idSucursal, idProducto, obtenerRemanenteBolsa]);

  async function handleConfirm() {
    if (idProducto == null || submitting) return;
    const parsed = Number(kgInput.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Ingresá una cantidad en kg mayor a cero.');
      return;
    }
    const motivoTrim = motivo.trim();
    if (motivoTrim.length < 3) {
      setError('El motivo de cierre de bolsa es obligatorio (mín. 3 caracteres) para auditoría.');
      return;
    }
    setSubmitting(true);
    try {
      const ajuste = await terminarBolsa(idSucursal, idProducto, parsed, motivoTrim);
      onDismiss();
      onSuccess(`Cierre auditado: ${ajuste.cantidadKg} kg de ${ajuste.productoNombre}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar la merma.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title style={styles.title}>Terminar bolsa abierta</Dialog.Title>
        <Dialog.Content style={styles.content}>
          <Text variant="bodyLarge" style={styles.product}>
            {productoNombre}
          </Text>
          {info ? (
            <View style={styles.noticeBox}>
              <Text variant="bodyMedium" style={styles.noticeText}>
                Lote FIFO #{info.idLote} · Remanente sugerido: {info.cantidadSugeridaKg} kg. Se
                registrará como merma auditada sin modificar tus ventas.
              </Text>
            </View>
          ) : (
            <Text variant="bodyMedium" style={styles.errorText}>
              No hay lotes activos con saldo disponible.
            </Text>
          )}

          <TextInput
            label="Cantidad a dar de baja (kg)"
            value={kgInput}
            onChangeText={setKgInput}
            keyboardType="decimal-pad"
            mode="outlined"
            style={styles.input}
          />
          <TextInput
            label="Motivo de cierre (obligatorio) *"
            value={motivo}
            onChangeText={(t) => {
              setMotivo(t);
              if (error) setError(null);
            }}
            placeholder="Ej: Bolsa vacía con resto de polvo"
            mode="outlined"
            style={styles.input}
          />
          <View style={styles.chipsRow}>
            {MOTIVOS_CIERRE.map((m) => (
              <Chip
                key={m}
                selected={motivo.trim() === m}
                onPress={() => {
                  setMotivo(m);
                  if (error) setError(null);
                }}
              >
                {m}
              </Chip>
            ))}
          </View>
          {error ? (
            <Text variant="bodySmall" style={styles.errorText}>
              {error}
            </Text>
          ) : null}
        </Dialog.Content>
        <Dialog.Actions style={styles.actions}>
          <Button onPress={onDismiss} textColor={COLORS.mutedText} contentStyle={styles.btn}>
            Cancelar
          </Button>
          <Button
            mode="contained"
            buttonColor={COLORS.errText}
            onPress={handleConfirm}
            disabled={!info || submitting}
            loading={submitting}
            contentStyle={styles.btn}
          >
            Confirmar cierre
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: { backgroundColor: COLORS.surface, borderRadius: 12, width: '92%', maxWidth: 520, alignSelf: 'center' },
  title: { color: COLORS.errText, fontWeight: '700' },
  content: { gap: 10 },
  product: { color: COLORS.text, fontWeight: '700' },
  noticeBox: {
    backgroundColor: COLORS.errBg,
    borderColor: COLORS.errText,
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
  },
  noticeText: { color: COLORS.errText, fontWeight: '600' },
  input: { backgroundColor: COLORS.surface },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  errorText: { color: COLORS.errText, fontWeight: '600' },
  actions: { paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
  btn: { minHeight: 48 },
});
