import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useAuth } from '../../../src/context/AuthContext';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS } from '../../../src/theme/theme';

export default function EncargadoTabsLayout() {
  const { usuario } = useAuth();
  const { isLargeFont } = useDeviceFontScale();
  const sucursal = usuario?.sucursalNombre ?? 'Sucursal';

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.surface },
        headerTintColor: COLORS.text,
        headerShadowVisible: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.mutedText,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.borderSubtle,
          height: isLargeFont ? 78 : 68,
          paddingBottom: 10,
          paddingTop: 6,
        },
        tabBarItemStyle: {
          minHeight: 52,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="vender"
        options={{
          title: 'Vender',
          headerTitle: `${sucursal} · Nueva Venta`,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cart-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          title: 'Stock',
          headerTitle: `${sucursal} · Stock`,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="package-variant-closed" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="mas"
        options={{
          title: 'Más',
          headerTitle: 'Operación y Cuenta',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="menu" size={size} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
