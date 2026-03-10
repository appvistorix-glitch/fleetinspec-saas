import api, { apiClient, setTokens, clearTokens } from './api';
import { LoginCredentials, AuthResponse, User, ApiResponse } from '@/types';

export const authService = {
  // Login
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>('/auth/login', credentials);
    if (response.success && response.data) {
      setTokens(response.data.tokens);
    }
    return response.data!;
  },

  // Logout
  logout: async (): Promise<void> => {
    const tokens = JSON.parse(localStorage.getItem('@fleetinspec:tokens') || '{}');
    if (tokens.refreshToken) {
      await apiClient.post('/auth/logout', { refreshToken: tokens.refreshToken });
    }
    clearTokens();
  },

  // Obter dados do usuário logado
  getMe: async (): Promise<User> => {
    const response = await apiClient.get<User>('/auth/me');
    return response.data!;
  },

  // Alterar senha
  changePassword: async (senhaAtual: string, novaSenha: string): Promise<void> => {
    await apiClient.post('/auth/change-password', { senhaAtual, novaSenha });
  },

  // Verificar se está autenticado
  isAuthenticated: (): boolean => {
    return !!localStorage.getItem('@fleetinspec:tokens');
  },
};

export default authService;
