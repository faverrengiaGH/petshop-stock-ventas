import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Slot, Tabs, router, usePathname } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { BrandLogo } from '../../../src/components/BrandLogo';
import { useAuth } from '../../../src/context/AuthContext';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS, RADIUS, SPACING } from '../../../src/theme/theme';

const ENCARGADO_NAV = [
  { href: '/(encargado)/(tabs)/inicio', match: '/inicio', label: 'Inicio', icon: 'home-outline' },
  { href: '/(encargado)/(tabs)/vender', match: '/vender', label: 'Vender', icon: 'cart-outline' },
  {
    href: '/(encargado)/(tabs)/stock',
    match: '/stock',
    label: 'Stock',
    icon: 'package-variant-closed',
  },
  { href: '/(encargado)/(tabs)/mas', match: '/mas', label: 'Más', icon: 'menu' },
] as const;

export default function EncargadoTabsLayout() {
  const { usuario, logout } = useAuth();
  const { isLargeFont, isWideScreen } = useDeviceFontScale();
  const pathname = usePathname();

  function handleLogout() {
    logout();
    router.replace('/(auth)/login');
  }

  if (Platform.OS === 'web' && isWideScreen) {
    return (
      <View style={styles.webRoot}>
        <View style={styles.topHeader}>
          <View style={styles.topHeaderLeft}>
            <BrandLogo variant="compact" />
            {usuario ? (
              <Text variant="bodyMedium" style={styles.topHeaderSub}>
                {usuario.nombre}
                {usuario.sucursalNombre ? ` · ${usuario.sucursalNombre}` : ''}
              </Text>
            ) : null}
          </View>
          <Button
            mode="outlined"
            icon="logout"
            onPress={handleLogout}
            textColor="#FFFFFF"
            style={styles.topLogoutBtn}
            contentStyle={styles.logoutContent}
          >
            Cerrar sesión
          </Button>
        </View>

        <View style={styles.webBody}>
          <View style={[styles.sidebar, isLargeFont && styles.sidebarWide]}>
            <View style={styles.navList}>
              {ENCARGADO_NAV.map((item) => {
                const active = pathname.includes(item.match);
                return (
                  <Pressable
                    key={item.href}
                    onPress={() => router.replace(item.href)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.navItem,
                      active && styles.navItemActive,
                      pressed && styles.navItemPressed,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={20}
                      color={active ? COLORS.primary : COLORS.text}
                    />
                    <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.webMain}>
            <Slot />
          </View>
        </View>
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.mutedText,
        tabBarActiveBackgroundColor: COLORS.accent,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.borderSubtle,
          height: isLargeFont ? 78 : 68,
          paddingBottom: 6,
          paddingTop: 6,
          paddingHorizontal: 6,
        },
        tabBarItemStyle: {
          minHeight: 48,
          borderRadius: RADIUS.control,
          marginHorizontal: 3,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="inicio"
        options={{
          title: 'Inicio',
          headerTitle: 'Inicio',
          tabBarStyle: { display: 'none' },
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="vender"
        options={{
          title: 'Vender',
          headerTitle: 'Nueva Venta',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cart-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          title: 'Stock',
          headerTitle: 'Stock',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="package-variant-closed" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="mas"
        options={{
          title: 'Más',
          headerTitle: 'Cuenta y Operaciones',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="menu" size={size} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  webRoot: {
    flex: 1,
    flexDirection: 'column',
    backgroundColor: COLORS.background,
  },
  topHeader: {
    width: '100%',
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#134A45',
  },
  topHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    flexWrap: 'wrap',
  },
  topHeaderSub: {
    color: '#E5F3F1',
    fontWeight: '600',
  },
  topLogoutBtn: {
    borderColor: 'rgba(255, 255, 255, 0.55)',
    borderRadius: RADIUS.control,
  },
  webBody: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 230,
    backgroundColor: COLORS.surface,
    borderRightWidth: 1,
    borderRightColor: COLORS.borderSubtle,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '2px 0 12px rgba(16, 48, 45, 0.06)',
        }
      : null),
  },
  sidebarWide: {
    width: 260,
  },
  navList: {
    flex: 1,
    gap: SPACING.sm,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 48,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  navItemActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.secondary,
  },
  navItemPressed: {
    opacity: 0.85,
  },
  navLabel: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  navLabelActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  logoutBtn: {
    borderColor: COLORS.errText,
    borderRadius: RADIUS.control,
  },
  logoutContent: {
    minHeight: 44,
  },
  webMain: {
    flex: 1,
  },
});
