import { apiClient, API_ENDPOINTS } from '@/shared/api/apiClient';

// Types and Interfaces
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  phone?: string;
  tenantId?: string;
  tenant?: Tenant;
}

export interface AuthResponse {
  message: string;
  data: {
    user: User;
    token: string;
  };
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface SignupCredentials {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  tenantId: string; // REQUIRED - NEW
  phone?: string;
  role: 'client' | 'lawyer' | 'admin';
}

export interface TenantSignupCredentials {
  firmName: string;
  address?: string; // optional
  email: string;
  password: string;
}

export interface Tenant {
  id: string;
  name: string;
  chunksIndex: string;
  documentsIndex: string;
}

export interface TenantSignupResponse {
  success: boolean;
  data: {
    tenant: Tenant;
    token: string;
  };
}

// API Calls
export const authCalls = {
  // Login user
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, credentials);
    return response.data;
  },

  // Register new tenant
  tenantSignup: async (credentials: TenantSignupCredentials): Promise<TenantSignupResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.TENANT_SIGNUP, credentials);
    return response.data;
  },

  // Register new user
  signup: async (credentials: SignupCredentials): Promise<AuthResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.SIGNUP, credentials);
    return response.data;
  },

  // Get current user
  getCurrentUser: async (): Promise<{ user: User }> => {
    const response = await apiClient.get(API_ENDPOINTS.AUTH.ME);
    return response.data;
  },

  // Validate token
  validateToken: async (): Promise<boolean> => {
    try {
      await apiClient.get(API_ENDPOINTS.AUTH.ME);
      return true;
    } catch (error) {
      return false;
    }
  },
}; 