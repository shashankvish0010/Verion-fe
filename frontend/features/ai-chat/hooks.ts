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
    staleTime: 1 * 60 * 1000, // 1 minute
    gcTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
};

// Hook to send chat message
export const useSendMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: aiChatCalls.sendMessage,
    onSuccess: (data, variables) => {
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
      };

      // Update chat history in cache
      queryClient.setQueryData(aiChatKeys.history(), (old: any) => {
        if (old?.data) {
          return {
            ...old,
            data: [...old.data, userMessage, aiMessage]
          };
        }
        return old;
      });

      // Invalidate chat history to ensure consistency
      queryClient.invalidateQueries({ queryKey: aiChatKeys.history() });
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