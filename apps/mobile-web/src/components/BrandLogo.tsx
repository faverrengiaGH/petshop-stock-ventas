import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { COLORS, NEUMORPHIC, RADIUS, SPACING } from '../theme/theme';

interface BrandLogoProps {
  variant?: 'hero' | 'compact';
  tagline?: string;
}

/**
 * Emblema de PetShop Gestión: caja isométrica con huellita impresa en su cara lateral.
 */
export function BrandLogo({ variant = 'compact', tagline }: BrandLogoProps) {
  const isHero = variant === 'hero';
  const hw = isHero ? 25 : 10;
  const fh = isHero ? 29 : 12;
  const topSquare = isHero ? 35 : 14;
  const dy = Math.round(hw * 0.49);

  return (
    <View style={[styles.wrap, isHero ? styles.wrapHero : styles.wrapCompact]}>
      <View style={[styles.badge, isHero ? styles.badgeHero : styles.badgeCompact]}>
        <View style={{ width: hw * 2, height: fh + dy * 2, position: 'relative' }}>
          {/* Cara superior */}
          <View
            style={{
              position: 'absolute',
              top: dy - topSquare / 2,
              left: hw - topSquare / 2,
              width: topSquare,
              height: topSquare,
              backgroundColor: COLORS.secondary,
              borderRadius: isHero ? 3 : 2,
              transform: [{ scaleY: 0.49 }, { rotate: '45deg' }],
            }}
          />
          {/* Cara izquierda */}
          <View
            style={{
              position: 'absolute',
              top: dy * 1.5,
              left: 0,
              width: hw,
              height: fh,
              backgroundColor: '#124D48',
              borderBottomLeftRadius: 2,
              transform: [{ skewY: '26deg' }],
            }}
          />
          {/* Cara derecha con huellita impresa */}
          <View
            style={{
              position: 'absolute',
              top: dy * 1.5,
              left: hw,
              width: hw,
              height: fh,
              backgroundColor: COLORS.primary,
              borderBottomRightRadius: 2,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ skewY: '-26deg' }],
            }}
          >
            <MaterialCommunityIcons
              name="paw"
              size={isHero ? 16 : 7}
              color={COLORS.accent}
            />
          </View>
        </View>
      </View>

      <View style={isHero ? styles.textColHero : styles.textRowCompact}>
        <Text
          variant={isHero ? 'headlineLarge' : 'titleMedium'}
          style={[styles.wordmark, isHero && styles.wordmarkHero]}
        >
          PetShop Gestión
        </Text>
        {tagline ? (
          <Text variant="bodyLarge" style={styles.tagline}>
            {tagline}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  wrapHero: {
    gap: SPACING.lg,
  },
  wrapCompact: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignSelf: 'flex-start',
  },
  badge: {
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  badgeHero: {
    ...NEUMORPHIC.tilePrimary,
    width: 88,
    height: 88,
    borderRadius: 18,
  },
  badgeCompact: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.control,
  },
  textColHero: {
    alignItems: 'center',
    gap: SPACING.sm,
  },
  textRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    color: COLORS.surface,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  wordmarkHero: {
    textAlign: 'center',
    fontSize: 34,
    lineHeight: 40,
  },
  tagline: {
    color: COLORS.accent,
    textAlign: 'center',
    maxWidth: 340,
    fontSize: 16,
    lineHeight: 23,
  },
});
