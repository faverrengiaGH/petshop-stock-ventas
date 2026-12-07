import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandLogo } from '../../src/components/BrandLogo';
import { useAuth } from '../../src/context/AuthContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { ApiError, USE_MOCKS } from '../../src/services/apiClient';
import { COLORS, NEUMORPHIC, SPACING } from '../../src/theme/theme';

const FABRIC_NOISE_SVG =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='128' height='128' viewBox='0 0 128 128'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='matrix' values='1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -12'/></filter><rect width='128' height='128' filter='url(%23n)' opacity='0.7'/></svg>\")";

const SHIMMER_SPARKLES = [
  { top: 48, right: 32, size: 3, opacity: 0.65 },
  { top: 82, right: 54, size: 2.5, opacity: 0.55 },
  { top: 118, right: 24, size: 3, opacity: 0.6 },
  { top: 152, right: 68, size: 2, opacity: 0.5 },
  { top: 186, right: 38, size: 2.5, opacity: 0.55 },
  { top: 218, right: 82, size: 2, opacity: 0.45 },
] as const;

export default function LoginScreen() {
  const { login } = useAuth();
  const { isLargeFont, isWideScreen } = useDeviceFontScale();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let active = true;
    let loop: Animated.CompositeAnimation | null = null;

    void AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (!active || reduceMotion) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 6500,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0,
            duration: 6500,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
    });

    return () => {
      active = false;
      loop?.stop();
    };
  }, [glowAnim]);

  const glowTranslateX = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-75, 75],
  });
  const glowTranslateY = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-32, 32],
  });
  const glowScale = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.14],
  });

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
    <View style={styles.root}>
      <LinearGradient
        colors={['#041514', '#082523', '#0E3F3B', '#17645E']}
        locations={[0, 0.38, 0.72, 1]}
        start={{ x: 0.1, y: 0.05 }}
        end={{ x: 0.95, y: 0.95 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(38, 152, 138, 0.30)', 'rgba(10, 41, 39, 0)']}
        locations={[0, 0.55]}
        start={{ x: 0, y: 0.9 }}
        end={{ x: 0.55, y: 0.35 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glowLayer,
          {
            transform: [
              { translateX: glowTranslateX },
              { translateY: glowTranslateY },
              { scale: glowScale },
            ],
          },
        ]}
      >
        <LinearGradient
          colors={[
            'rgba(8, 37, 35, 0)',
            'rgba(22, 120, 110, 0.58)',
            'rgba(66, 198, 182, 0.85)',
            'rgba(196, 250, 242, 0.95)',
          ]}
          locations={[0.32, 0.58, 0.80, 1]}
          start={{ x: 0.25, y: 0.15 }}
          end={{ x: 1, y: 0.65 }}
          style={styles.glowGradient}
        />
        {Platform.OS === 'web' ? (
          <View
            style={
              {
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                backgroundImage: FABRIC_NOISE_SVG,
                backgroundSize: '128px 128px',
                mixBlendMode: 'overlay',
                opacity: 0.65,
                maskImage:
                  'radial-gradient(ellipse at 86% 42%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.6) 36%, transparent 72%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse at 86% 42%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.6) 36%, transparent 72%)',
              } as object
            }
          />
        ) : null}
        {SHIMMER_SPARKLES.map((sp, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              top: sp.top + 96,
              right: sp.right + 84,
              width: sp.size,
              height: sp.size,
              borderRadius: sp.size,
              backgroundColor: '#E9FFF9',
              opacity: sp.opacity,
            }}
          />
        ))}
      </Animated.View>

      {/* Huellitas completas sin recortar en los bordes, enmarcando el hero */}
      <View pointerEvents="none" style={styles.pawsLayer}>
        <MaterialCommunityIcons
          name="paw"
          size={44}
          color={COLORS.accent}
          style={styles.pawTopLeft}
        />
        <MaterialCommunityIcons
          name="paw"
          size={30}
          color={COLORS.accent}
          style={styles.pawUpperMidLeft}
        />
        <MaterialCommunityIcons
          name="paw"
          size={52}
          color={COLORS.accent}
          style={styles.pawTopRight}
        />
        <MaterialCommunityIcons
          name="paw"
          size={36}
          color={COLORS.secondary}
          style={styles.pawMidRight}
        />
      </View>

      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              isWideScreen && styles.scrollContentWide,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={[styles.heroArea, isWideScreen && styles.heroAreaWide]}>
              <BrandLogo
                variant="hero"
                tagline="Ventas por kilo y control de stock de tu sucursal."
              />
            </View>

          <View style={[styles.sheetContainer, isWideScreen && styles.sheetContainerWide]}>
            <View style={styles.sheetHeader}>
              <Text variant="titleLarge" style={styles.sheetTitle}>
                Ingresar
              </Text>
              <Text variant="bodyMedium" style={styles.sheetSub}>
                Usá la cuenta asignada por tu administrador
              </Text>
            </View>

            <View style={styles.cardContent}>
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
              </View>

            {__DEV__ || USE_MOCKS ? (
              <View style={styles.demoSection}>
                <Text variant="labelLarge" style={styles.demoTitle}>
                  Acceso rápido de prueba (temporal)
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
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.primary,
    overflow: 'hidden',
  },
  glowLayer: {
    position: 'absolute',
    top: -120,
    left: -100,
    right: -100,
    bottom: -120,
  },
  glowGradient: {
    flex: 1,
  },
  pawsLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  pawTopLeft: {
    position: 'absolute',
    top: 28,
    left: 24,
    opacity: 0.22,
    transform: [{ rotate: '18deg' }],
  },
  pawUpperMidLeft: {
    position: 'absolute',
    top: 96,
    left: 62,
    opacity: 0.18,
    transform: [{ rotate: '30deg' }],
  },
  pawTopRight: {
    position: 'absolute',
    top: 34,
    right: 26,
    opacity: 0.24,
    transform: [{ rotate: '-22deg' }],
  },
  pawMidRight: {
    position: 'absolute',
    top: 120,
    right: 42,
    opacity: 0.20,
    transform: [{ rotate: '-8deg' }],
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  scrollContentWide: {
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl,
    gap: SPACING.xl,
  },
  heroArea: {
    flex: 1,
    minHeight: 196,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
  },
  heroAreaWide: {
    flexGrow: 0,
    flexShrink: 0,
    minHeight: undefined,
    paddingVertical: SPACING.sm,
  },
  sheetContainer: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xxl,
    gap: SPACING.lg,
    ...NEUMORPHIC.card,
  },
  sheetContainerWide: {
    borderRadius: 12,
  },
  sheetHeader: {
    gap: SPACING.xs,
  },
  sheetTitle: {
    color: COLORS.text,
    fontWeight: '700',
  },
  sheetSub: {
    color: COLORS.mutedText,
  },
  cardContent: {
    gap: SPACING.md,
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
  demoSection: {
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    gap: SPACING.sm,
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
