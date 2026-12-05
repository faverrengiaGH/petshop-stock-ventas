import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS } from '../../src/theme/theme';

export default function EncargadoStackLayout() {
  const { usuario } = useAuth();

  if (!usuario) {
    return <Redirect href="/(auth)/login" />;
  }
  if (usuario.rol !== 'ENCARGADO') {
    return <Redirect href="/(admin)/resumen" />;
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.primary },
        headerTintColor: COLORS.surface,
        headerTitleStyle: { fontFamily: 'SourceSans3_700Bold' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="ventas" options={{ title: 'Ventas' }} />
      <Stack.Screen name="producto/[id]" options={{ title: 'Detalle de Producto' }} />
      <Stack.Screen name="ingresar-lote" options={{ title: 'Ingresar Mercadería' }} />
      <Stack.Screen name="valorizacion" options={{ title: 'Valorización FIFO' }} />
      <Stack.Screen name="reporte" options={{ title: 'Reporte Mensual' }} />
      <Stack.Screen name="gastos" options={{ title: 'Gastos Fijos' }} />
      <Stack.Screen name="anotaciones" options={{ title: 'Anotaciones' }} />
    </Stack>
  );
}
