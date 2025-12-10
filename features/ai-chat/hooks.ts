import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { aiChatCalls, type ChatMessage, type ChatRequest } from './calls';

// Query keys
export const aiChatKeys = {
  all: ['ai-chat'] as const,
  history: () => [...aiChatKeys.all, 'history'] as const,
  suggestions: () => [...aiChatKeys.all, 'suggestions'] as const,
  jobStatus: (jobId: string) => [...aiChatKeys.all, 'job-status', jobId] as const,
  queueMetrics: () => [...aiChatKeys.all, 'queue-metrics'] as const,
};

// Hook to get chat history
export const useChatHistory = () => {
  return useQuery({
    queryKey: aiChatKeys.history(),
    queryFn: aiChatCalls.getChatHistory,
    staleTime: 30 * 60 * 1000, // 30 minutes - only refetch if data is older than 30 minutes
    gcTime: 60 * 60 * 1000, // 1 hour - keep in cache for 1 hour
    retry: 2,
    refetchOnWindowFocus: false, // Don't refetch when window regains focus
    refetchOnMount: false, // Don't refetch on mount if data exists in cache
    refetchOnReconnect: false, // Don't refetch when reconnecting to internet
  });
};

// Hook to send chat message (queue-based - returns jobId)
export const useSendMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: aiChatCalls.sendMessage,
    onSuccess: (data, variables) => {
      console.log('🎉 Chat message queued successfully:', {
        success: data.success,
        message: data.message,
        jobId: data.data?.jobId,
        sessionId: data.data?.sessionId,
        status: data.data?.status,
      });

      // Add user message to chat history immediately
      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        type: 'user',
        content: variables.message,
        timestamp: new Date(),
        documentIds: variables.documentIds,
      };

      // Update chat history in cache with user message
      queryClient.setQueryData(aiChatKeys.history(), (old: any) => {
        if (old?.data) {
          return {
            ...old,
            data: [...old.data, userMessage],
          };
        }
        return {
          success: true,
          message: 'Chat initialized',
          data: [userMessage],
        };
      });

      // Note: AI response will be added when job completes (via useJobStatus hook)
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to send message';
      toast.error(errorMessage);
    },
  });
};

// Hook to clear chat history
export const useClearChatHistory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: aiChatCalls.clearChatHistory,
    onSuccess: () => {
      // Clear chat history from cache
      queryClient.setQueryData(aiChatKeys.history(), {
        success: true,
        message: 'Chat history cleared',
        data: []
      });
      
      toast.success('Chat history cleared successfully');
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to clear chat history';
      toast.error(errorMessage);
    },
  });
};

// Hook to get chat suggestions
export const useChatSuggestions = () => {
  return useQuery({
    queryKey: aiChatKeys.suggestions(),
    queryFn: aiChatCalls.getSuggestions,
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 20 * 60 * 1000, // 20 minutes
    retry: 2,
  });
};

// Hook to download files
export const useDownloadFile = () => {
  return useMutation({
    mutationFn: async ({ s3Key, fileName, docId }: { s3Key: string; fileName?: string; docId?: string }) => {
      const response = await aiChatCalls.getDownloadUrl(s3Key, 3600, fileName, docId);
      return { ...response.data, fileName: fileName || s3Key.split('/').pop() || 'download' };
    },
    onSuccess: (data) => {
      // Create a temporary link and trigger download
      const link = document.createElement('a');
      link.href = data.downloadUrl;
      link.download = data.fileName || 'download';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      toast.success('File download started');
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to download file';
      toast.error(errorMessage);
    },
  });
};

// Hook to summarize documents
export const useSummarizeDocument = () => {
  return useMutation({
    mutationFn: async ({ s3Key, fileName }: { s3Key: string; fileName?: string }) => {
      const response = await aiChatCalls.summarizeDocument(s3Key, fileName);
      return response.data;
    },
    onSuccess: (data) => {
      toast.success(`Document "${data.fileName}" summarized successfully (${data.summaryLength} characters)`);
    },
    onError: (error: any) => {
      let errorMessage = 'Failed to summarize document';
      
      if (error.code === 'ECONNABORTED') {
        errorMessage = 'Summarization timed out. The document might be too large or complex. Please try again.';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast.error(errorMessage);
    },
  });
};

// Hook to poll job status
export const useJobStatus = (jobId: string | null, enabled: boolean = true, pollInterval: number = 1000) => {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: aiChatKeys.jobStatus(jobId || ''),
    queryFn: () => {
      if (!jobId) {
        throw new Error('Job ID is required');
      }
      return aiChatCalls.getJobStatus(jobId);
    },
    enabled: enabled && !!jobId,
    refetchInterval: (query) => {
      const data = query.state.data;
      // Stop polling if completed or failed
      if (data?.data?.status === 'completed' || data?.data?.status === 'failed') {
        // When job completes, add AI response to chat history
        if (data?.data?.status === 'completed' && data?.data?.result?.response) {
          const response = data.data.result.response;
          const aiMessage: ChatMessage = {
            id: Date.now().toString(),
            type: 'assistant',
            content: response.text,
            timestamp: new Date(),
            sources: response.sources,
          };

          queryClient.setQueryData(aiChatKeys.history(), (old: any) => {
            if (old?.data) {
              return {
                ...old,
                data: [...old.data, aiMessage],
              };
            }
            return {
              success: true,
              message: 'Chat response received',
              data: [aiMessage],
            };
          });
        }
        return false;
      }
      // Poll every pollInterval ms (default 1000ms = 1s)
      return pollInterval;
    },
    staleTime: 0, // Always consider data stale to ensure fresh polling
    retry: 2,
  });
};

// Hook to get queue metrics
export const useQueueMetrics = (autoRefresh: boolean = true, refreshInterval: number = 10000) => {
  return useQuery({
    queryKey: aiChatKeys.queueMetrics(),
    queryFn: aiChatCalls.getQueueMetrics,
    enabled: autoRefresh,
    staleTime: 5 * 1000, // 5 seconds
    gcTime: 30 * 1000, // 30 seconds
    retry: 2,
    refetchInterval: autoRefresh ? refreshInterval : false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}; 