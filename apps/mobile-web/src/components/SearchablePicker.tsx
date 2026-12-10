import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, List, Portal, Searchbar, Text, TextInput } from 'react-native-paper';
import { COLORS } from '../theme/theme';

export interface PickerOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface Props {
  label: string;
  value: string;
  options: PickerOption[];
  placeholder?: string;
  allowCreate?: boolean;
  onSelect: (value: string) => void;
  onCreateNew?: (newLabel: string) => string | Promise<string | void> | void;
}

export function SearchablePicker({
  label,
  value,
  options,
  placeholder = 'Seleccionar...',
  allowCreate = false,
  onSelect,
  onCreateNew,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedOption = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subtitle && o.subtitle.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const exactMatch = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q.length > 0 && options.some((o) => o.label.toLowerCase() === q);
  }, [options, query]);

  async function handleCreate() {
    const clean = query.trim();
    if (!clean || !onCreateNew) return;
    const createdVal = await onCreateNew(clean);
    if (typeof createdVal === 'string' && createdVal.length > 0) {
      onSelect(createdVal);
    }
    setQuery('');
    setOpen(false);
  }

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <View pointerEvents="none" style={styles.inputWrap}>
          <TextInput
            label={label}
            value={selectedOption?.label ?? (value || '')}
            placeholder={placeholder}
            mode="outlined"
            editable={false}
            style={styles.input}
            contentStyle={styles.inputContent}
          />
          <MaterialCommunityIcons
            name="chevron-down"
            size={22}
            color={COLORS.mutedText}
            style={styles.chevronIcon}
          />
        </View>
      </Pressable>

      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)} style={styles.dialog}>
          <Dialog.Title style={styles.title}>{label}</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <Searchbar
              placeholder={allowCreate ? 'Buscar o escribir para crear nueva...' : 'Buscar...'}
              value={query}
              onChangeText={setQuery}
              style={styles.search}
            />
            {allowCreate && query.trim().length > 0 && !exactMatch && onCreateNew ? (
              <Button
                mode="contained"
                icon="plus"
                onPress={handleCreate}
                contentStyle={styles.createBtn}
                style={styles.createWrap}
              >
                Crear "{query.trim()}"
              </Button>
            ) : null}
            {allowCreate && query.trim().length === 0 && onCreateNew ? (
              <Text variant="bodySmall" style={styles.createHint}>
                ¿No está en la lista? Escribí el nombre arriba para crearla al instante.
              </Text>
            ) : null}
            <ScrollView style={styles.listScroll} keyboardShouldPersistTaps="handled">
              {filtered.map((opt) => (
                <List.Item
                  key={opt.value}
                  title={opt.label}
                  description={opt.subtitle}
                  onPress={() => {
                    onSelect(opt.value);
                    setQuery('');
                    setOpen(false);
                  }}
                  right={(p) =>
                    opt.value === value ? <List.Icon {...p} icon="check" color={COLORS.primary} /> : null
                  }
                  style={styles.item}
                />
              ))}
              {filtered.length === 0 && !allowCreate ? (
                <Text variant="bodyMedium" style={styles.empty}>
                  Sin resultados.
                </Text>
              ) : null}
            </ScrollView>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)}>Cerrar</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  inputWrap: { position: 'relative', justifyContent: 'center' },
  input: { backgroundColor: COLORS.surface },
  inputContent: { paddingRight: 36 },
  chevronIcon: { position: 'absolute', right: 12, top: '50%', marginTop: -8 },
  dialog: { backgroundColor: COLORS.surface, maxHeight: '80%', width: '92%', maxWidth: 520, alignSelf: 'center', borderRadius: 12 },
  title: { color: COLORS.text, fontWeight: '700' },
  dialogContent: { gap: 10 },
  search: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.borderSubtle },
  listScroll: { maxHeight: 280 },
  item: { minHeight: 52 },
  empty: { color: COLORS.mutedText, paddingVertical: 12, textAlign: 'center' },
  createHint: { color: COLORS.primary, fontWeight: '600' },
  createWrap: { marginTop: 2 },
  createBtn: { minHeight: 48 },
});
