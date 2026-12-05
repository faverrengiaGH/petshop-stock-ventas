import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';

export default function Index() {
  const { usuario } = useAuth();

  if (!usuario) {
    return <Redirect href="/(auth)/login" />;
  }
  if (usuario.rol === 'ADMINISTRADOR') {
    return <Redirect href="/(admin)/resumen" />;
  }
  return <Redirect href="/(encargado)/(tabs)/inicio" />;
}
