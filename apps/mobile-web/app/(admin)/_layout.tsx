import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Redirect, Slot, Tabs, router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { useDeviceFontScale } from '../../src/hooks/useDeviceFontScale';
import { COLORS, RADIUS } from '../../src/theme/theme';

const ADMIN_NAV = [
  { href: '/(admin)/resumen', match: '/resumen', label: 'Resumen', icon: 'view-dashboard-outline' },
  { href: '/(admin)/sucursales', match: '/sucursales', label: 'Sucursales', icon: 'storefront-outline' },
  { href: '/(admin)/encargados', match: '/encargados', label: 'Encargados', icon: 'account-group-outline' },
  { href: '/(admin)/reportes', match: '/reportes', label: 'Reportes', icon: 'chart-box-outline' },
] as const;

export default function AdminLayout() {
  const { usuario, logout } = useAuth();
  const { isWideScreen, isLargeFont } = useDeviceFontScale();
  const pathname = usePathname();

  if (!usuario) {
    return <Redirect href="/(auth)/login" />;
  }
  if (usuario.rol !== 'ADMINISTRADOR') {
    return <Redirect href="/(encargado)/vender" />;
  }

  function handleLogout() {
    logout();
    router.replace('/(auth)/login');
  }

  if (isWideScreen) {
    return (
      <View style={styles.webRoot}>
        <View style={styles.sidebar}>
          <View style={styles.brandBox}>
            <Text variant="titleMedium" style={styles.brandTitle}>
              PetShop Admin
            </Text>
            <Text variant="bodySmall" style={styles.brandSub}>
              {usuario.nombre}
            </Text>
          </View>

          <View style={styles.navList}>
            {ADMIN_NAV.map((item) => {
              const active = pathname.includes(item.match);
              return (
                <Pressable
                  key={item.href}
                  onPress={() => router.replace(item.href)}
                  accessibilityRole="button"
                  style={[styles.navItem, active && styles.navItemActive]}
                >
                  <MaterialCommunityIcons
                    name={item.icon}
                    size={20}
                    color={active ? COLORS.surface : COLORS.text}
                  />
                  <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Button
            mode="outlined"
            onPress={handleLogout}
            textColor={COLORS.errText}
            style={styles.logoutBtn}
            contentStyle={styles.logoutContent}
          >
            Cerrar sesión
          </Button>
        </View>

        <View style={styles.webMain}>
          <Slot />
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.mobileSafeArea}>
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
          fontSize: 11.5,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="resumen"
        options={{
          title: 'Resumen',
          headerTitle: 'Resumen Consolidado',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="view-dashboard-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="sucursales"
        options={{
          title: 'Sucursales',
          headerTitle: 'Sucursales',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="storefront-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="encargados"
        options={{
          title: 'Encargados',
          headerTitle: 'Encargados',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="account-group-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="reportes"
        options={{
          title: 'Reportes',
          headerTitle: 'Reportes Consolidados',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="chart-box-outline" size={size} color={color as string} />
          ),
        }}
      />
      </Tabs>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  webRoot: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: COLORS.background,
  },
  sidebar: {
    width: 240,
    backgroundColor: COLORS.surface,
    borderRightWidth: 1,
    borderRightColor: COLORS.borderSubtle,
    padding: 16,
    justifyContent: 'space-between',
  },
  brandBox: {
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    gap: 2,
  },
  brandTitle: {
    color: COLORS.text,
    fontWeight: '700',
  },
  brandSub: {
    color: COLORS.mutedText,
  },
  navList: {
    flex: 1,
    paddingTop: 14,
    gap: 6,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  navItemActive: {
    backgroundColor: COLORS.primary,
  },
  navLabel: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  navLabelActive: {
    color: COLORS.surface,
    fontWeight: '700',
  },
  logoutBtn: {
    borderColor: COLORS.errText,
  },
  logoutContent: {
    minHeight: 48,
  },
  webMain: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  mobileSafeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
