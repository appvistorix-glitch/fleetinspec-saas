import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { ApiResponse, AuthTokens } from '@/types';

// Configuração da API
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

// Cria instância do axios
const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// =====================================================
// INTERCEPTORS
// =====================================================

// Request interceptor - Adiciona token de autenticação
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const tokens = getTokens();
    if (tokens?.accessToken) {
      config.headers.Authorization = `Bearer ${tokens.accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - Trata erros e refresh token
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiResponse>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Trata erro 401 (não autorizado) - tenta refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const tokens = getTokens();
        if (!tokens?.refreshToken) {
          throw new Error('No refresh token');
        }

        // Tenta fazer refresh do token
        const response = await axios.post<ApiResponse<AuthTokens>>(
          `${API_URL}/auth/refresh`,
          { refreshToken: tokens.refreshToken }
        );

        if (response.data.success && response.data.data) {
          const newTokens = response.data.data;
          setTokens(newTokens);

          // Refaz a requisição original com o novo token
          originalRequest.headers.Authorization = `Bearer ${newTokens.accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh falhou, limpa tokens e redireciona para login
        clearTokens();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// =====================================================
// FUNÇÕES DE TOKEN
// =====================================================

const TOKEN_KEY = '@fleetinspec:tokens';

export const getTokens = (): AuthTokens | null => {
  try {
    const tokens = localStorage.getItem(TOKEN_KEY);
    return tokens ? JSON.parse(tokens) : null;
  } catch {
    return null;
  }
};

export const setTokens = (tokens: AuthTokens): void => {
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
};

export const clearTokens = (): void => {
  localStorage.removeItem(TOKEN_KEY);
};

export const getAccessToken = (): string | null => {
  return getTokens()?.accessToken || null;
};

// =====================================================
// FUNÇÕES DE API
// =====================================================

export const apiClient = {
  // GET
  get: <T>(url: string, params?: Record<string, unknown>) =>
    api.get<ApiResponse<T>>(url, { params }).then((res) => res.data),

  // POST
  post: <T>(url: string, data?: unknown) =>
    api.post<ApiResponse<T>>(url, data).then((res) => res.data),

  // PUT
  put: <T>(url: string, data?: unknown) =>
    api.put<ApiResponse<T>>(url, data).then((res) => res.data),

  // PATCH
  patch: <T>(url: string, data?: unknown) =>
    api.patch<ApiResponse<T>>(url, data).then((res) => res.data),

  // DELETE
  delete: <T>(url: string) =>
    api.delete<ApiResponse<T>>(url).then((res) => res.data),
};

export default api;
