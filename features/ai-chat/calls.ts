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
  sessionId?: string;
  searchMode?: 'all' | 'document' | 'web';
  priority?: boolean;
  searchOptions?: {
    maxResults?: number;
    minScore?: number;
    searchType?: string;
    model?: string;
  };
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

// Queue-based API Types
export interface SendMessageJobResponse {
  success: boolean;
  message: string;
  data: {
    jobId: string;
    sessionId?: string;
    status: 'queued';
    estimatedWaitTime?: string;
  };
}

/**
 * Master analysis summary for progress updates
 */
export interface MasterAnalysisSummary {
  confidence: number;
  completeness: boolean;
  gaps?: string[];
  issues?: string[];
  needsMoreData?: boolean;
  reasoning?: string;
}

/**
 * Progress metadata for additional context
 */
export interface ProgressMetadata {
  documentsRetrieved?: number;
  chunksProcessed?: number;
  totalChunks?: number;
  iteration?: number;
  masterAnalysis?: MasterAnalysisSummary;
}

/**
 * Chain of thoughts progress structure
 */
export interface ChainOfThoughtProgress {
  percentage: number;
  step: string;
  message: string;
  details?: string;
  metadata?: ProgressMetadata;
}

export interface JobStatusData {
  id: string;
  status: 'waiting' | 'active' | 'completed' | 'failed';
  progress?: number | ChainOfThoughtProgress; // Support both legacy (number) and new (object) formats
  createdAt: string;
  processedAt?: string | null;
  finishedAt?: string | null;
  result?: {
    success: boolean;
    response: {
      text: string;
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
      documentMatches?: any[];
      llmContextChunkIds?: string[];
      similarFiles?: any[];
      processingInfo?: any;
      multiLoopResults?: any;
    };
    routingDecision?: string;
  };
  error?: string;
}

export interface JobStatusResponse {
  success: boolean;
  data: JobStatusData;
}

export interface QueueMetricsData {
  queue: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  };
  timestamp: string;
}

export interface QueueMetricsResponse {
  success: boolean;
  data: QueueMetricsData;
}

// API Calls
export const aiChatCalls = {
  // Send chat message (queue-based - returns jobId immediately)
  sendMessage: async (request: ChatRequest): Promise<SendMessageJobResponse> => {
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

  // Get job status by jobId
  getJobStatus: async (jobId: string): Promise<JobStatusResponse> => {
    const response = await aiChatClient.get(API_ENDPOINTS.AI_CHAT.STATUS(jobId));
    return response.data;
  },

  // Get job status by jobId (alternative endpoint)
  getJobStatusByJobId: async (jobId: string): Promise<JobStatusResponse> => {
    const response = await aiChatClient.get(API_ENDPOINTS.AI_CHAT.JOB(jobId));
    return response.data;
  },

  // Get queue metrics
  getQueueMetrics: async (): Promise<QueueMetricsResponse> => {
    const response = await apiClient.get(API_ENDPOINTS.AI_CHAT.QUEUE_METRICS);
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