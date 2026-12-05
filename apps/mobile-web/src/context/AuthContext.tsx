import React, { createContext, useContext, useState } from 'react';
import { loginRequest } from '../services/apiClient';
import type { Usuario } from '../types/api';

interface AuthContextValue {
  usuario: Usuario | null;
  token: string | null;
  login: (email: string, password: string) => Promise<Usuario>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [token, setToken] = useState<string | null>(null);

  async function login(email: string, password: string): Promise<Usuario> {
    const res = await loginRequest(email, password);
    setToken(res.token);
    setUsuario(res.usuario);
    return res.usuario;
  }

  function logout() {
    setToken(null);
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  }
  return ctx;
}
