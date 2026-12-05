import type { LoginResponse } from '../types/api';
import { MOCK_USERS } from './mockData';

/** Cambiar a false y configurar EXPO_PUBLIC_API_URL cuando el backend esté activo */
export const USE_MOCKS = true;
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  const normalizedEmail = email.trim().toLowerCase();

  if (USE_MOCKS) {
    const entry = MOCK_USERS[normalizedEmail];
    if (!entry || entry.password !== password) {
      throw new ApiError('CREDENCIALES_INVALIDAS', 'Email o contraseña incorrectos.', 401);
    }
    return {
      token: `mock-jwt-${entry.usuario.rol.toLowerCase()}`,
      usuario: entry.usuario,
    };
  }

  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: normalizedEmail, password }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new ApiError(
      data?.error?.code ?? 'ERROR_AUTENTICACION',
      data?.error?.message ?? 'No se pudo iniciar sesión.',
      res.status,
    );
  }
  return data as LoginResponse;
}
