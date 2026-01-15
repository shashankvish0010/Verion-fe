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
  role: 'employee' | 'admin' | 'tenant';
}

export interface TenantSignupCredentials {
  firmName: string;
  address?: string; // optional
  email: string;
  password: string;
  size?: 'small' | 'medium' | 'large'; // optional size field
}

export interface Tenant {
  id: string;
  name: string;
  chunksIndex: string;
  documentsIndex: string;
}

// Tenant signup response (202 Accepted with jobId)
export interface TenantSignupResponse {
  success: boolean;
  message: string;
  data: {
    jobId: string;
    status: 'queued';
  };
}

// Tenant signup status response
export type TenantSignupStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface TenantSignupStatusResponse {
  success: boolean;
  data: {
    jobId: string;
    status: TenantSignupStatus;
    progress: number; // 0-100
    message: string;
    result?: {
      success: boolean;
      tenant: Tenant;
      user: User;
      token: string;
    };
    error?: string;
  };
}

// API Calls
export const authCalls = {
  // Login user
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    try {
      const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, credentials);
      return response.data;
    } catch (error: any) {
      // Handle network errors specifically
      if (!error.response) {
        // Network error - server not reachable
        const baseURL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
        throw new Error(
          `Unable to connect to the server. Please ensure the API is running at ${baseURL}`
        );
      }
      throw error;
    }
  },

  // Register new tenant (returns 202 with jobId)
  tenantSignup: async (credentials: TenantSignupCredentials): Promise<TenantSignupResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.TENANT_SIGNUP, credentials);
    return response.data;
  },

  // Get tenant signup status
  getTenantSignupStatus: async (jobId: string): Promise<TenantSignupStatusResponse> => {
    const response = await apiClient.get(API_ENDPOINTS.AUTH.TENANT_SIGNUP_STATUS(jobId));
    return response.data;
  },

  // Register new user
  signup: async (credentials: SignupCredentials): Promise<AuthResponse> => {
    try {
      console.log('Signup request:', { endpoint: API_ENDPOINTS.AUTH.SIGNUP, credentials: { ...credentials, password: '***' } });
      const response = await apiClient.post(API_ENDPOINTS.AUTH.SIGNUP, credentials);
      return response.data;
    } catch (error: any) {
      console.error('Signup API error:', {
        status: error?.response?.status,
        statusText: error?.response?.statusText,
        data: error?.response?.data,
        message: error?.message,
      });
      throw error;
    }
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