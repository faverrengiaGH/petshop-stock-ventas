import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../theme/theme';

/**
 * Fondo oscuro Deep Teal (#17645E -> #183634) con huellitas claras (#D8EAE7 / #63A49A)
 * para que las tarjetas blancas destaquen con alto contraste.
 */
export function ScreenBackground({ children }: { children: React.ReactNode }) {
  return (
    <LinearGradient
      colors={[COLORS.primary, '#174C48', COLORS.text]}
      locations={[0, 0.55, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      <View pointerEvents="none" style={styles.pawsLayer}>
        <MaterialCommunityIcons
          name="paw"
          size={98}
          color={COLORS.accent}
          style={styles.pawTopRight}
        />
        <MaterialCommunityIcons
          name="paw"
          size={54}
          color={COLORS.secondary}
          style={styles.pawMidRight}
        />
        <MaterialCommunityIcons
          name="paw"
          size={76}
          color={COLORS.accent}
          style={styles.pawBottomLeft}
        />
        <MaterialCommunityIcons
          name="paw"
          size={46}
          color={COLORS.secondary}
          style={styles.pawBottomCenter}
        />
      </View>
      <View style={styles.content}>{children}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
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
  pawTopRight: {
    position: 'absolute',
    top: 16,
    right: -10,
    opacity: 0.22,
    transform: [{ rotate: '18deg' }],
  },
  pawMidRight: {
    position: 'absolute',
    top: 122,
    right: 54,
    opacity: 0.24,
    transform: [{ rotate: '32deg' }],
  },
  pawBottomLeft: {
    position: 'absolute',
    bottom: 24,
    left: -8,
    opacity: 0.22,
    transform: [{ rotate: '-20deg' }],
  },
  pawBottomCenter: {
    position: 'absolute',
    bottom: 86,
    left: 66,
    opacity: 0.2,
    transform: [{ rotate: '-8deg' }],
  },
  content: {
    flex: 1,
  },
});
