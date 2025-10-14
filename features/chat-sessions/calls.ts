import { apiClient, aiChatClient, API_ENDPOINTS } from '@/shared/api/apiClient';

// Types and Interfaces
export interface ChatSession {
  id: string;
  title: string;
  description?: string;
  status: 'active' | 'archived' | 'deleted';
  messageCount: number;
  lastMessageAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  sources?: Array<{
    chunk_id: string;
    doc_id: string;
    original_file_name?: string;
    text: string;
    score: number;
    page_number?: number;
    section_title?: string;
    clause_number?: string;
    source_context?: string;
  }>;
  metadata?: {
    model?: string;
    usage?: {
      inputTokens?: number;
      outputTokens?: number;
      totalTokens?: number;
    };
    confidence?: number;
    searchOptions?: {
      tenantId?: string;
      docId?: string;
      maxResults?: number;
      minScore?: number;
      searchType?: 'vector' | 'text' | 'hybrid';
    };
  };
  createdAt: string;
}

export interface CreateSessionRequest {
  title?: string;
  description?: string;
}

export interface UpdateSessionRequest {
  title?: string;
  description?: string;
  status?: 'active' | 'archived' | 'deleted';
}

export interface SendMessageRequest {
  message: string;
  sessionId?: string;
  searchOptions?: {
    tenantId?: string;
    docId?: string;
    maxResults?: number;
    minScore?: number;
    searchType?: 'vector' | 'text' | 'hybrid';
  };
}

export interface SendMessageResponse {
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
      text: string;
      score: number;
      page_number?: number;
      section_title?: string;
      clause_number?: string;
      source_context?: string;
    }>;
    sessionId: string;
  };
}

// API Calls
export const chatSessionCalls = {
  // Get all chat sessions
  getSessions: async (): Promise<{ success: boolean; data: ChatSession[] }> => {
    const response = await apiClient.get(API_ENDPOINTS.CHAT_SESSIONS.SESSIONS);
    return response.data;
  },

  // Create a new chat session
  createSession: async (request: CreateSessionRequest): Promise<{ success: boolean; data: ChatSession }> => {
    const response = await apiClient.post(API_ENDPOINTS.CHAT_SESSIONS.CREATE_SESSION, request);
    return response.data;
  },

  // Get messages for a specific session
  getSessionMessages: async (sessionId: string): Promise<{ 
    success: boolean; 
    data: { 
      messages: ChatMessage[]; 
      pagination: {
        total: number;
        limit: number;
        offset: number;
        hasMore: boolean;
      }
    } 
  }> => {
    const response = await apiClient.get(API_ENDPOINTS.CHAT_SESSIONS.SESSION_MESSAGES(sessionId));
    return response.data;
  },

  // Update a chat session
  updateSession: async (sessionId: string, request: UpdateSessionRequest): Promise<{ success: boolean; data: ChatSession }> => {
    const response = await apiClient.put(API_ENDPOINTS.CHAT_SESSIONS.UPDATE_SESSION(sessionId), request);
    return response.data;
  },

  // Delete a chat session
  deleteSession: async (sessionId: string): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.delete(API_ENDPOINTS.CHAT_SESSIONS.DELETE_SESSION(sessionId));
    return response.data;
  },

  // Archive a chat session
  archiveSession: async (sessionId: string): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.post(API_ENDPOINTS.CHAT_SESSIONS.ARCHIVE_SESSION(sessionId));
    return response.data;
  },

  // Send a message (this will use the existing AI chat endpoint but with session support)
  sendMessage: async (request: SendMessageRequest): Promise<SendMessageResponse> => {
    const response = await aiChatClient.post(API_ENDPOINTS.AI_CHAT.SEND_MESSAGE, request);
    return response.data;
  },
};
