import { apiClient, dashboardStatsClient, API_ENDPOINTS } from '@/shared/api/apiClient';

// Types and Interfaces
export interface DashboardUserData {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  lastLogin?: string;
}

export interface DashboardStatsData {
  activeCases: number;
  upcoming: number;
  messages: number;
  role: string;
}

export interface DashboardData {
  user: DashboardUserData;
  stats: DashboardStatsData;
}

export interface DashboardResponse {
  success: boolean;
  message: string;
  data: DashboardData;
}

// API Calls
export const dashboardCalls = {
  // Get dashboard data for authenticated user
  getDashboardData: async (): Promise<DashboardResponse> => {
    const response = await apiClient.get(API_ENDPOINTS.DASHBOARD.DATA);
    return response.data;
  },

  // Get dashboard stats
  getDashboardStats: async (): Promise<DashboardStatsData> => {
    const response = await apiClient.get(API_ENDPOINTS.DASHBOARD.STATS);
    return response.data;
  },

  // Get user profile
  getUserProfile: async (): Promise<DashboardUserData> => {
    const response = await apiClient.get(API_ENDPOINTS.USERS.PROFILE);
    return response.data;
  },

  // Update user profile
  updateUserProfile: async (data: Partial<DashboardUserData>): Promise<DashboardUserData> => {
    const response = await apiClient.put(API_ENDPOINTS.USERS.PROFILE, data);
    return response.data;
  },

  // Change password
  changePassword: async (currentPassword: string, newPassword: string): Promise<{ message: string }> => {
    const response = await apiClient.put(API_ENDPOINTS.USERS.CHANGE_PASSWORD, {
      currentPassword,
      newPassword,
    });
    return response.data;
  },

  // Get processing statistics (uses extended timeout client)
  getProcessingStats: async (): Promise<{
    success: boolean;
    data: {
      totalDocuments: number;
      processedDocuments: number;
      pendingDocuments: number;
      progressPercentage: number;
    };
  }> => {
    const response = await dashboardStatsClient.get(API_ENDPOINTS.DASHBOARD.PROCESSING_STATS);
    return response.data;
  },
}; 