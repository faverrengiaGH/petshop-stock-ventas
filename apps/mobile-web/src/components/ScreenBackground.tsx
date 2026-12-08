import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../theme/theme';

/**
 * Fondo Deep Teal ("camino feliz") o Claro con gradiente y huellitas (gestiones administrativas).
 */
export function ScreenBackground({
  children,
  variant = 'dark',
}: {
  children: React.ReactNode;
  variant?: 'dark' | 'light';
}) {
  const isLight = variant === 'light';
  const pawPrimary = isLight ? COLORS.secondary : COLORS.accent;
  const pawSecondary = isLight ? COLORS.primary : COLORS.secondary;

  return (
    <LinearGradient
      colors={
        isLight
          ? ['#FFFFFF', '#F3F9F8', '#DFEFEC']
          : [COLORS.primary, '#174C48', COLORS.text]
      }
      locations={[0, 0.55, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      <View pointerEvents="none" style={styles.pawsLayer}>
        <MaterialCommunityIcons
          name="paw"
          size={98}
          color={pawPrimary}
          style={[styles.pawTopRight, isLight && styles.pawLight]}
        />
        <MaterialCommunityIcons
          name="paw"
          size={54}
          color={pawSecondary}
          style={[styles.pawMidRight, isLight && styles.pawLight]}
        />
        <MaterialCommunityIcons
          name="paw"
          size={76}
          color={pawPrimary}
          style={[styles.pawBottomLeft, isLight && styles.pawLight]}
        />
        <MaterialCommunityIcons
          name="paw"
          size={46}
          color={pawSecondary}
          style={[styles.pawBottomCenter, isLight && styles.pawLight]}
        />
      </View>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.content}>
        {children}
      </SafeAreaView>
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
  pawLight: {
    opacity: 0.08,
  },
  content: {
    flex: 1,
  },
});
