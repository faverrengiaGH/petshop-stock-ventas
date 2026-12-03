import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../theme/theme';

/**
 * Fondo con gradiente Deep Teal definido y huellitas en baja-media opacidad
 * que combinan con la paleta manteniendo alto contraste con las tarjetas blancas.
 */
export function ScreenBackground({ children }: { children: React.ReactNode }) {
  return (
    <LinearGradient
      colors={[COLORS.background, '#DDECE9', COLORS.backgroundEnd]}
      locations={[0, 0.55, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      <View pointerEvents="none" style={styles.pawsLayer}>
        <MaterialCommunityIcons
          name="paw"
          size={96}
          color={COLORS.secondary}
          style={styles.pawTopRight}
        />
        <MaterialCommunityIcons
          name="paw"
          size={52}
          color={COLORS.secondary}
          style={styles.pawMidRight}
        />
        <MaterialCommunityIcons
          name="paw"
          size={72}
          color={COLORS.secondary}
          style={styles.pawBottomLeft}
        />
        <MaterialCommunityIcons
          name="paw"
          size={44}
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
    top: 14,
    right: -10,
    opacity: 0.2,
    transform: [{ rotate: '18deg' }],
  },
  pawMidRight: {
    position: 'absolute',
    top: 118,
    right: 54,
    opacity: 0.16,
    transform: [{ rotate: '32deg' }],
  },
  pawBottomLeft: {
    position: 'absolute',
    bottom: 22,
    left: -8,
    opacity: 0.2,
    transform: [{ rotate: '-20deg' }],
  },
  pawBottomCenter: {
    position: 'absolute',
    bottom: 84,
    left: 66,
    opacity: 0.15,
    transform: [{ rotate: '-8deg' }],
  },
  content: {
    flex: 1,
  },
});
