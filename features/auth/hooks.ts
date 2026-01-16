import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { authCalls, type LoginCredentials, type SignupCredentials, type TenantSignupCredentials, type User } from './calls';

// Query keys
export const authKeys = {
  all: ['auth'] as const,
  user: () => [...authKeys.all, 'user'] as const,
};

// Custom hook to safely access localStorage
const useLocalStorage = (key: string): string | null => {
  const [value, setValue] = useState<string | null>(null);
  
  useEffect(() => {
    setValue(localStorage.getItem(key));
  }, [key]);
  
  return value;
};

// Login mutation
export const useLogin = () => {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: authCalls.login,
    onSuccess: (data) => {
      // Store token and user data
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', data.data.token);
        localStorage.setItem('user', JSON.stringify(data.data.user));
        
        // If user has tenant data, store it separately for easier access
        if (data.data.user.tenant) {
          localStorage.setItem('tenant', JSON.stringify(data.data.user.tenant));
        }
      }
      
      // Update auth state
      queryClient.invalidateQueries({ queryKey: authKeys.user() });
      
      // Show success message
      toast.success('Login successful!');
      
      // Redirect to dashboard
      router.push('/dashboard');
    },
    onError: (error: any) => {
      // Extract error message from response
      let errorMessage = 'Login failed. Please try again.';
      
      if (error?.response) {
        // Server responded with error
        errorMessage = error.response.data?.message || error.message || errorMessage;
      } else if (error?.message) {
        // Network error or custom error message
        errorMessage = error.message;
      } else if (error?.code === 'ECONNABORTED') {
        // Timeout error
        errorMessage = 'Request timed out. Please check your connection and try again.';
      } else if (error?.code === 'ERR_NETWORK' || error?.message?.includes('Network Error')) {
        // Network error
        const baseURL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
        errorMessage = `Cannot connect to server at ${baseURL}. Please ensure the API server is running.`;
      }
      
      // Better error logging - extract serializable information
      const errorInfo = {
        message: errorMessage,
        errorMessage: error?.message,
        errorCode: error?.code,
        status: error?.response?.status,
        statusText: error?.response?.statusText,
        responseData: error?.response?.data,
        requestUrl: error?.config?.url,
        requestMethod: error?.config?.method,
        baseURL: error?.config?.baseURL,
      };
      
      console.error('Login error:', errorInfo);
      
      // Show error toast
      toast.error(errorMessage);
    },
  });
};

// Hook to poll tenant signup status
export const useTenantSignupStatus = (jobId: string | null, enabled: boolean = true) => {
  return useQuery({
    queryKey: [...authKeys.all, 'tenant-signup-status', jobId || ''],
    queryFn: () => authCalls.getTenantSignupStatus(jobId!),
    enabled: enabled && !!jobId,
    refetchInterval: (query) => {
      const data = query.state.data as any;
      const status = data?.data?.status;
      // Stop polling if completed or failed
      return status === 'completed' || status === 'failed' ? false : 2000; // Poll every 2 seconds
    },
    staleTime: 0,
    retry: 2,
  });
};

// Tenant signup mutation (returns jobId)
export const useTenantSignup = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authCalls.tenantSignup,
    onError: (error: any) => {
      const errorMessage = error?.response?.data?.message || error?.message || 'Failed to start tenant registration. Please try again.';
      console.error('Tenant signup error:', error);
      toast.error(errorMessage);
    },
  });
};

// Signup mutation
export const useSignup = () => {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: authCalls.signup,
    onSuccess: (data) => {
      // Store token and user data
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', data.data.token);
        localStorage.setItem('user', JSON.stringify(data.data.user));
        
        // If user has tenant data, store it separately for easier access
        if (data.data.user.tenant) {
          localStorage.setItem('tenant', JSON.stringify(data.data.user.tenant));
        }
      }
      
      // Update auth state
      queryClient.invalidateQueries({ queryKey: authKeys.user() });
      
      // Show success message
      toast.success('Account created successfully!');
      
      // Redirect to dashboard
      router.push('/dashboard');
    },
    onError: (error: any) => {
      console.error('Signup error details:', {
        status: error?.response?.status,
        statusText: error?.response?.statusText,
        data: error?.response?.data,
        message: error?.message,
      });
      
      // Extract error message from various possible locations
      const errorMessage = 
        error?.response?.data?.message || 
        error?.response?.data?.error || 
        error?.response?.data?.detail ||
        (error?.response?.status === 500 ? 'Server error. Please check if the tenant ID is valid and try again.' : null) ||
        error?.message || 
        'Failed to create account. Please try again.';
      
      toast.error(errorMessage);
    },
  });
};

// Logout function
export const useLogout = () => {
  const queryClient = useQueryClient();
  const router = useRouter();

  const logout = () => {
    // Clear auth data
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('tenant');
    }
    
    // Clear cached queries
    queryClient.clear();
    
    // Show success message
    toast.success('Logged out successfully!');
    
    // Redirect to home
    router.push('/');
  };

  return { logout };
};

// Check if user is authenticated
export const useIsAuthenticated = () => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');
      setToken(storedToken);
      setUser(storedUser ? JSON.parse(storedUser) : null);
      setIsLoading(false);
    }
  }, []);

  // In demo mode, always return authenticated state but allow access
  return {
    isAuthenticated: !!token && !!user,
    isLoading,
    user,
    isDemoMode: !token && !user, // Add demo mode indicator
  };
};

// Get current user query
export const useCurrentUser = () => {
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setHasToken(!!localStorage.getItem('token'));
    }
  }, []);

  return useQuery({
    queryKey: authKeys.user(),
    queryFn: authCalls.getCurrentUser,
    enabled: hasToken,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retry: 2,
  });
};

// Helper function to get stored user data
export const getStoredUser = (): User | null => {
  if (typeof window === 'undefined') return null;
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
};

// Helper function to get stored token
export const getStoredToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}; 