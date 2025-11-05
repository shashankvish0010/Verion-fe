import { aiChatClient, apiClient, documentProcessingClient, API_ENDPOINTS } from '@/shared/api/apiClient';

// Types and Interfaces
export interface ChatMessage {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  documentIds?: string[];
  sources?: Array<{
    chunk_id: string;
    doc_id: string;
    original_file_name?: string;
    s3_url?: string;
    s3_key?: string;
    text: string;
    score: number;
    page_number?: number;
    section_title?: string;
    clause_number?: string;
    source_context?: string;
  }>;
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
    sources?: Array<{
      chunk_id: string;
      doc_id: string;
      original_file_name?: string;
      s3_url?: string;
      s3_key?: string;
      text: string;
      score: number;
      page_number?: number;
      section_title?: string;
      clause_number?: string;
      source_context?: string;
    }>;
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

  // Generate download URL for a file
  getDownloadUrl: async (
    s3Key: string,
    expiresIn = 3600,
    fileName?: string,
    docId?: string
  ): Promise<{ success: boolean; data: { downloadUrl: string; s3Key: string; expiresIn: number } }> => {
    const response = await apiClient.post('/api/v1/documents/download-url', { s3Key, expiresIn, fileName, docId });
    return response.data;
  },

  // Summarize a document
  summarizeDocument: async (s3Key: string, fileName?: string): Promise<{ success: boolean; data: { summary: string; fileName: string; originalLength: number; summaryLength: number; model: string; usage: any } }> => {
    const response = await documentProcessingClient.post('/api/v1/documents/summarize', { s3Key, fileName });
    return response.data;
  },
}; 