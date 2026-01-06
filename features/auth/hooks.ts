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
      const errorMessage = error?.response?.data?.message || error?.message || 'Login failed. Please try again.';
      console.error('Login error:', error);
      
      // Show error toast
      toast.error(errorMessage);
    },
  });
};

// Tenant signup mutation
export const useTenantSignup = () => {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: authCalls.tenantSignup,
    onSuccess: (data) => {
      // Store token and tenant data
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', data.data.token);
        localStorage.setItem('tenant', JSON.stringify(data.data.tenant));
      }
      
      // Update auth state
      queryClient.invalidateQueries({ queryKey: authKeys.user() });
      
      // Show success message
      toast.success('Tenant registered successfully!');
      
      // Redirect to dashboard
      router.push('/dashboard');
    },
    onError: (error: any) => {
      const errorMessage = error?.response?.data?.message || error?.message || 'Failed to register tenant. Please try again.';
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
      }
      
      // Update auth state
      queryClient.invalidateQueries({ queryKey: authKeys.user() });
      
      // Show success message
      toast.success('Account created successfully!');
      
      // Redirect to dashboard
      router.push('/dashboard');
    },
    onError: (error: any) => {
      const errorMessage = error?.response?.data?.message || error?.message || 'Failed to create account. Please try again.';
      console.error('Signup error:', error);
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