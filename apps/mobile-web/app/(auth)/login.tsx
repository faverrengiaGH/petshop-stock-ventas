import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenBackground } from '../../src/components/ScreenBackground';
import { useAuth } from '../../src/context/AuthContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { ApiError, USE_MOCKS } from '../../src/services/apiClient';
import { COLORS } from '../../src/theme/theme';

export default function LoginScreen() {
  const { login } = useAuth();
  const { isLargeFont } = useDeviceFontScale();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleLogin(customEmail?: string, customPassword?: string) {
    const targetEmail = (customEmail ?? email).trim();
    const targetPassword = customPassword ?? password;

    if (!targetEmail || !targetPassword) {
      setErrorMsg('Completá tu email y contraseña para continuar.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const usuario = await login(targetEmail, targetPassword);
      if (usuario.rol === 'ADMINISTRADOR') {
        router.replace('/(admin)/resumen');
      } else {
        router.replace('/(encargado)/(tabs)/inicio');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('No se pudo conectar con el servidor. Intentá nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <Text variant="headlineMedium" style={styles.title}>
                PetShop Gestión
              </Text>
              <Text variant="bodyLarge" style={styles.subtitle}>
                Ingresá con tu cuenta asignada
              </Text>
            </View>

            <Card mode="outlined" style={styles.card}>
              <Card.Content style={styles.cardContent}>
                {errorMsg ? (
                  <View
                    accessibilityRole="alert"
                    style={styles.errorBox}
                  >
                    <MaterialCommunityIcons
                      name="close-circle-outline"
                      size={20}
                      color={COLORS.errText}
                    />
                    <Text variant="bodyMedium" style={styles.errorText}>
                      {errorMsg}
                    </Text>
                  </View>
                ) : null}

                <TextInput
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  mode="outlined"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  style={styles.input}
                />

                <TextInput
                  label="Contraseña"
                  value={password}
                  onChangeText={setPassword}
                  mode="outlined"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  right={
                    <TextInput.Icon
                      icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      onPress={() => setShowPassword((prev) => !prev)}
                      accessibilityLabel={
                        showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                      }
                    />
                  }
                  style={styles.input}
                />

                <Button
                  mode="contained"
                  onPress={() => handleLogin()}
                  loading={submitting}
                  disabled={submitting}
                  contentStyle={styles.primaryBtnContent}
                  labelStyle={styles.primaryBtnLabel}
                  style={styles.primaryBtn}
                >
                  Iniciar sesión
                </Button>

                <Text variant="bodySmall" style={styles.helperText}>
                  Las cuentas de acceso son creadas exclusivamente por el Administrador de tu cadena.
                </Text>
              </Card.Content>
            </Card>

            {USE_MOCKS ? (
              <Card mode="outlined" style={styles.demoCard}>
                <Card.Content style={styles.demoContent}>
                  <Text variant="labelLarge" style={styles.demoTitle}>
                    Acceso rápido de prueba (Mocks activos)
                  </Text>
                  <View style={[styles.demoActions, isLargeFont && styles.demoActionsStacked]}>
                    <Button
                      mode="outlined"
                      onPress={() => handleLogin('encargado@tienda.com', 'password123')}
                      contentStyle={styles.secondaryBtnContent}
                      style={styles.demoBtn}
                    >
                      Encargado
                    </Button>
                    <Button
                      mode="outlined"
                      onPress={() => handleLogin('admin@tienda.com', 'password123')}
                      contentStyle={styles.secondaryBtnContent}
                      style={styles.demoBtn}
                    >
                      Admin
                    </Button>
                  </View>
                </Card.Content>
              </Card>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    gap: 16,
  },
  header: {
    gap: 4,
  },
  title: {
    color: COLORS.surface,
    fontWeight: '700',
  },
  subtitle: {
    color: COLORS.accent,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSubtle,
  },
  cardContent: {
    gap: 14,
    paddingVertical: 18,
  },
  input: {
    backgroundColor: COLORS.surface,
  },
  primaryBtn: {
    marginTop: 4,
    borderRadius: 6,
  },
  primaryBtnContent: {
    minHeight: 54,
  },
  primaryBtnLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtnContent: {
    minHeight: 48,
  },
  helperText: {
    color: COLORS.mutedText,
    textAlign: 'center',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.errBg,
    borderColor: COLORS.errText,
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
  },
  errorText: {
    color: COLORS.errText,
    flex: 1,
    fontWeight: '600',
  },
  demoCard: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSubtle,
  },
  demoContent: {
    gap: 10,
  },
  demoTitle: {
    color: COLORS.mutedText,
  },
  demoActions: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  demoActionsStacked: {
    flexDirection: 'column',
  },
  demoBtn: {
    flex: 1,
    borderColor: COLORS.primary,
  },
});
