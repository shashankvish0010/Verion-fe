import { aiChatClient, apiClient, API_ENDPOINTS } from '@/shared/api/apiClient';

// Types and Interfaces
export interface ChatMessage {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  documentIds?: string[];
}

export interface ChatRequest {
  message: string;
  documentIds?: string[];
  context?: string;
}

export interface ChatResponse {
  success: boolean;
  message: string;
  data: {
    response: string;
    model?: string;
    usage?: {
      inputTokens?: number;
      outputTokens?: number;
      totalTokens?: number;
    };
    sources?: string[];
    confidence?: number;
  };
}

export interface ChatHistoryResponse {
  success: boolean;
  message: string;
  data: ChatMessage[];
}

// API Calls
export const aiChatCalls = {
  // Send chat message
  sendMessage: async (request: ChatRequest): Promise<ChatResponse> => {
    const response = await aiChatClient.post(API_ENDPOINTS.AI_CHAT.SEND_MESSAGE, request);
    return response.data;
  },

  // Get chat history
  getChatHistory: async (): Promise<ChatHistoryResponse> => {
    const response = await apiClient.get(API_ENDPOINTS.AI_CHAT.HISTORY);
    return response.data;
  },

  // Clear chat history
  clearChatHistory: async (): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.delete(API_ENDPOINTS.AI_CHAT.CLEAR_HISTORY);
    return response.data;
  },

  // Get chat suggestions
  getSuggestions: async (): Promise<{ success: boolean; data: string[] }> => {
    const response = await apiClient.get(API_ENDPOINTS.AI_CHAT.SUGGESTIONS);
    return response.data;
  },
}; 