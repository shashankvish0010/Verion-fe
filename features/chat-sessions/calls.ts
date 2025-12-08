import { apiClient, aiChatClient, API_ENDPOINTS } from '@/shared/api/apiClient';

export type { ProcessingStatusResponse };

// Types and Interfaces
export interface DocumentSnippet {
  chunk_id: string;
  text: string;
  score?: number;
  page_number?: number;
  section_title?: string;
  clause_number?: string;
}

export interface DocumentMatch {
  doc_id?: string;
  original_file_name?: string;
  s3_url?: string;
  s3_key?: string;
  bestScore: number;
  totalMatches: number;
  pageNumbers: number[];
  topSnippets: DocumentSnippet[];
}

export interface AttachedDocument {
  docId: string;
  docName: string;
  s3Key: string;
  uploadedAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  description?: string;
  status: 'active' | 'archived' | 'deleted';
  messageCount: number;
  lastMessageAt?: string;
  attachedDocuments?: AttachedDocument[];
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
      displayLimit?: number;
      llmLimit?: number;
    };
    documentMatches?: DocumentMatch[];
    llmContextChunkIds?: string[];
  };
  activeDocuments?: AttachedDocument[];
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
  searchMode?: 'all' | 'document' | 'web'; // Toggle between all documents, chat-specific document, or web search
  searchOptions?: {
    tenantId?: string;
    docId?: string;
    maxResults?: number;
    minScore?: number;
    searchType?: 'vector' | 'text' | 'hybrid';
    displayLimit?: number;
    llmLimit?: number;
  };
}

export interface AttachDocumentRequest {
  docId: string;
  docName?: string;
  s3Key: string;
}

export interface AttachDocumentsRequest {
  documents: AttachDocumentRequest[];
}

export interface ProcessingStatusResponse {
  success: boolean;
  data: {
    id: string;
    status: 'pending' | 'analyzing' | 'searching' | 'processing' | 'generating' | 'completed' | 'failed';
    currentStep?: string;
    progressPercentage?: number;
    rawQuery?: string;
    querySpec?: any;
    response?: {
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
      documentMatches?: DocumentMatch[];
      llmContextChunkIds?: string[];
      similarFiles?: any[];
      processingInfo?: any;
      multiLoopResults?: any;
    };
    errorMessage?: string;
    metadata?: any;
    createdAt: string;
    startedAt?: string;
    completedAt?: string;
    sessionId?: string;
  };
}

export interface SendMessageResponse {
  success: boolean;
  message: string;
  data: {
    processingId: string;
    status: 'pending' | 'analyzing' | 'searching' | 'processing' | 'generating';
    currentStep?: string;
    sessionId: string;
    createdAt: string;
  };
}

// API Calls
export const chatSessionCalls = {
  // Get all chat sessions with pagination
  getSessions: async (page: number = 1, limit: number = 10): Promise<{ 
    success: boolean; 
    data: ChatSession[];
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasMore: boolean;
      hasPrevious: boolean;
    };
  }> => {
    const response = await apiClient.get(API_ENDPOINTS.CHAT_SESSIONS.SESSIONS, {
      params: { page, limit }
    });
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

  // Get processing status for an async message
  getProcessingStatus: async (processingId: string): Promise<ProcessingStatusResponse> => {
    const response = await aiChatClient.get(API_ENDPOINTS.AI_CHAT.PROCESSING_STATUS(processingId));
    return response.data;
  },

  // Attach a document to a chat session
  attachDocument: async (sessionId: string, request: AttachDocumentRequest): Promise<{ success: boolean; message: string; data: ChatSession }> => {
    const response = await apiClient.post(`/api/v1/chat-sessions/sessions/${sessionId}/attach-document`, request);
    return response.data;
  },

  // Detach a specific document from a chat session
  detachDocument: async (sessionId: string, docId: string): Promise<{ success: boolean; message: string; data: ChatSession }> => {
    const response = await apiClient.delete(`/api/v1/chat-sessions/sessions/${sessionId}/detach-document/${docId}`);
    return response.data;
  },

  // Detach all documents from a chat session
  detachAllDocuments: async (sessionId: string): Promise<{ success: boolean; message: string; data: ChatSession }> => {
    const response = await apiClient.delete(`/api/v1/chat-sessions/sessions/${sessionId}/detach-all-documents`);
    return response.data;
  },

  // Attach multiple documents to a chat session
  attachDocuments: async (sessionId: string, request: AttachDocumentsRequest): Promise<{ success: boolean; message: string; data: { session: ChatSession; addedCount: number; errors?: string[] } }> => {
    const response = await apiClient.post(`/api/v1/chat-sessions/sessions/${sessionId}/attach-documents`, request);
    return response.data;
  },
};
