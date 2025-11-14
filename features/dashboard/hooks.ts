import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { dashboardCalls, type DashboardData, type DashboardUserData } from './calls';

// Query keys
export const dashboardKeys = {
  all: ['dashboard'] as const,
  data: () => [...dashboardKeys.all, 'data'] as const,
  stats: () => [...dashboardKeys.all, 'stats'] as const,
  user: () => [...dashboardKeys.all, 'user'] as const,
  processingStats: () => [...dashboardKeys.all, 'processing-stats'] as const,
};

// Hook to fetch dashboard data
export const useDashboardData = () => {
  return useQuery({
    queryKey: dashboardKeys.data(),
    queryFn: async (): Promise<DashboardData> => {
      const response = await dashboardCalls.getDashboardData();
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retry: 2,
  });
};

// Hook to get dashboard stats
export const useDashboardStats = () => {
  return useQuery({
    queryKey: dashboardKeys.stats(),
    queryFn: dashboardCalls.getDashboardStats,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retry: 2,
  });
};

// Hook to get user data from dashboard
export const useDashboardUser = () => {
  const { data: dashboardData, ...rest } = useDashboardData();
  
  return {
    data: dashboardData?.user || null,
    ...rest,
  };
};

// Hook to get user profile
export const useUserProfile = () => {
  return useQuery({
    queryKey: dashboardKeys.user(),
    queryFn: dashboardCalls.getUserProfile,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retry: 2,
  });
};

// Hook to update user profile
export const useUpdateProfile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: dashboardCalls.updateUserProfile,
    onSuccess: (data) => {
      // Update dashboard user data
      queryClient.setQueryData(dashboardKeys.user(), data);
      
      // Invalidate dashboard data to refresh
      queryClient.invalidateQueries({ queryKey: dashboardKeys.data() });
      
      toast.success('Profile updated successfully!');
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to update profile';
      toast.error(errorMessage);
    },
  });
};

// Hook to change password
export const useChangePassword = () => {
  return useMutation({
    mutationFn: ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) =>
      dashboardCalls.changePassword(currentPassword, newPassword),
    onSuccess: () => {
      toast.success('Password changed successfully!');
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to change password';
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

// Hook to get processing statistics
export const useProcessingStats = () => {
  return useQuery({
    queryKey: dashboardKeys.processingStats(),
    queryFn: async () => {
      const response = await dashboardCalls.getProcessingStats();
      return response.data;
    },
    staleTime: 30 * 1000, // 30 seconds - refresh frequently for real-time updates
    gcTime: 2 * 60 * 1000, // 2 minutes
    retry: 3, // Retry up to 3 times
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff
    refetchInterval: 15 * 1000, // Auto-refresh every 15 seconds (increased from 10s)
    refetchOnWindowFocus: true, // Refetch when window regains focus
    refetchOnReconnect: true, // Refetch when network reconnects
    // Don't cancel on unmount - keep the query active
    refetchIntervalInBackground: false, // Don't refetch in background to save resources
  });
}; 