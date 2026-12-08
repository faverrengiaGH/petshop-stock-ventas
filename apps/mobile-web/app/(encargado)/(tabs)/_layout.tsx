import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS, RADIUS } from '../../../src/theme/theme';

export default function EncargadoTabsLayout() {
  const { isLargeFont } = useDeviceFontScale();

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
