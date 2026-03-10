import { apiClient } from './api';
import { Vehicle, Inspection, Damage, Document, ApiResponse, PaginationParams } from '@/types';

export interface VehicleListResponse {
  data: Vehicle[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface VehicleHistory {
  vehicle: Vehicle;
  inspections: Inspection[];
  damages: Damage[];
  documents: Document[];
  statusHistory: Array<{
    id: string;
    statusAnterior: string;
    statusNovo: string;
    dataMudanca: string;
  }>;
}

export const vehicleService = {
  // Listar veículos
  list: async (params?: PaginationParams & { status?: string; categoria?: string; branchId?: string }): Promise<VehicleListResponse> => {
    const response = await apiClient.get<VehicleListResponse>('/vehicles', params);
    return response as VehicleListResponse;
  },

  // Obter veículo por ID
  getById: async (id: string): Promise<Vehicle> => {
    const response = await apiClient.get<Vehicle>(`/vehicles/${id}`);
    return response.data!;
  },

  // Criar veículo
  create: async (data: Partial<Vehicle>): Promise<Vehicle> => {
    const response = await apiClient.post<Vehicle>('/vehicles', data);
    return response.data!;
  },

  // Atualizar veículo
  update: async (id: string, data: Partial<Vehicle>): Promise<Vehicle> => {
    const response = await apiClient.put<Vehicle>(`/vehicles/${id}`, data);
    return response.data!;
  },

  // Remover veículo
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/vehicles/${id}`);
  },

  // Obter histórico do veículo
  getHistory: async (id: string): Promise<VehicleHistory> => {
    const response = await apiClient.get<VehicleHistory>(`/vehicles/${id}/history`);
    return response.data!;
  },
};

export default vehicleService;
