import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { aiChatCalls, type ChatMessage, type ChatRequest } from './calls';

// Query keys
export const aiChatKeys = {
  all: ['ai-chat'] as const,
  history: () => [...aiChatKeys.all, 'history'] as const,
  suggestions: () => [...aiChatKeys.all, 'suggestions'] as const,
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

// Hook to send chat message
export const useSendMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: aiChatCalls.sendMessage,
    onSuccess: (data, variables) => {
      console.log('🎉 Chat message sent successfully:', {
        success: data.success,
        message: data.message,
        responseLength: data.data?.response?.length || 0,
        responsePreview: data.data?.response?.substring(0, 100) + '...',
        model: data.data?.model
      });

      // Add user message to chat history
      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        type: 'user',
        content: variables.message,
        timestamp: new Date(),
        documentIds: variables.documentIds,
      };

      // Add AI response to chat history
      const aiMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: data.data.response,
        timestamp: new Date(),
        sources: data.data.sources,
      };

      console.log('💬 Adding messages to chat history:', {
        userMessage: userMessage.content,
        aiMessage: aiMessage.content,
        aiMessageLength: aiMessage.content.length
      });

      // Update chat history in cache (works even if none exists yet)
      queryClient.setQueryData(aiChatKeys.history(), (old: any) => {
        if (old?.data) {
          const newData = {
            ...old,
            data: [...old.data, userMessage, aiMessage],
          };
          console.log('📝 Updated chat history cache:', {
            totalMessages: newData.data.length,
            lastMessage: newData.data[newData.data.length - 1]?.content?.substring(0, 50) + '...'
          });
          return newData;
        }
        console.log('ℹ️ Initializing chat history cache with first messages');
        return {
          success: true,
          message: 'Chat initialized',
          data: [userMessage, aiMessage],
        };
      });

      // No need to invalidate since we're updating the cache directly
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