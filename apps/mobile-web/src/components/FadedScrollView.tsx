import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  Platform,
  ScrollView,
  type ScrollViewProps,
  StyleSheet,
  View,
} from 'react-native';

interface FadedScrollViewProps extends ScrollViewProps {
  variant?: 'dark' | 'light';
  fadeHeight?: number;
  hideFade?: boolean;
}

/**
 * ScrollView con difuminación sutil en el borde inferior y rebote natural
 * al llegar al límite de la lista.
 */
export function FadedScrollView({
  variant = 'dark',
  fadeHeight = 28,
  hideFade = false,
  style,
  children,
  ...rest
}: FadedScrollViewProps) {
  const isWeb = Platform.OS === 'web';
  const fadeColors: [string, string] =
    variant === 'light'
      ? ['rgba(223, 239, 236, 0)', 'rgba(223, 239, 236, 0.94)']
      : ['rgba(24, 54, 52, 0)', 'rgba(24, 54, 52, 0.94)'];

  return (
    <View style={[styles.wrap, style]}>
      <ScrollView
        bounces
        alwaysBounceVertical
        overScrollMode="always"
        showsVerticalScrollIndicator={false}
        style={[
          styles.scroll,
          isWeb && !hideFade
            ? ({
                maskImage: `linear-gradient(to bottom, black 0%, black calc(100% - ${fadeHeight}px), transparent 100%)`,
                WebkitMaskImage: `linear-gradient(to bottom, black 0%, black calc(100% - ${fadeHeight}px), transparent 100%)`,
              } as object)
            : null,
        ]}
        {...rest}
      >
        {children}
      </ScrollView>

      {!isWeb && !hideFade ? (
        <LinearGradient
          pointerEvents="none"
          colors={fadeColors}
          style={[styles.fadeOverlay, { height: fadeHeight }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    position: 'relative',
  },
  scroll: {
    flex: 1,
  },
  fadeOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
