import { apiClient } from './api';
import { DashboardData } from '@/types';

export const dashboardService = {
  // Obter dados do dashboard
  getDashboardData: async (): Promise<DashboardData> => {
    const response = await apiClient.get<DashboardData>('/dashboard');
    return response.data!;
  },

  // Obter gráfico de vistorias
  getInspectionsChart: async (months?: number): Promise<Array<{ month: string; count: number }>> => {
    const response = await apiClient.get<Array<{ month: string; count: number }>>('/dashboard/chart/inspections', { months });
    return response.data!;
  },
};

export default dashboardService;
