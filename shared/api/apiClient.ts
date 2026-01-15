import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosResponse } from 'axios'

// API Configuration
const API_CONFIG = {
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000',
  timeout: 10000, // Default timeout for regular requests
  headers: {
    'Content-Type': 'application/json',
  },
} as const;

// Upload-specific configuration with longer timeout
const UPLOAD_CONFIG = {
  ...API_CONFIG,
  timeout: 300000, // 5 minutes for file uploads
} as const;

// AI Chat-specific configuration with extended timeout for RAG operations
const AI_CHAT_CONFIG = {
  ...API_CONFIG,
  timeout: 300000, // 300 seconds (5 minutes) for AI chat with RAG (embeddings + search + LLM + master-slave iterations)
} as const;

// Document processing configuration with extended timeout for summarization
const DOCUMENT_PROCESSING_CONFIG = {
  ...API_CONFIG,
  timeout: 300000, // 5 minutes for document processing (text extraction + AI summarization)
} as const;

// Dashboard stats configuration with extended timeout for S3/SQS operations
const DASHBOARD_STATS_CONFIG = {
  ...API_CONFIG,
  timeout: 30000, // 30 seconds for dashboard stats (S3 counting can be slow)
} as const;

// File browser configuration with extended timeout for S3 operations
const FILE_BROWSER_CONFIG = {
  ...API_CONFIG,
  timeout: 120000, // 120 seconds for file browser operations (S3 listing/searching can be slow with large buckets)
} as const;

// Delete operations configuration with no timeout (can take variable time)
const DELETE_CONFIG = {
  ...API_CONFIG,
  timeout: 0, // No timeout - delete operations can take variable time
} as const;

// API endpoints
export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/api/v1/auth/login',
    SIGNUP: '/api/v1/auth/signup',
    TENANT_SIGNUP: '/api/v1/auth/tenant-signup',
    TENANT_SIGNUP_STATUS: (jobId: string) => `/api/v1/auth/tenant-signup/status/${jobId}`,
    ME: '/api/v1/auth/profile',
  },
  USERS: {
    PROFILE: '/api/v1/users/profile',
    CHANGE_PASSWORD: '/api/v1/users/change-password',
  },
  DASHBOARD: {
    DATA: '/api/v1/dashboard/data',
    STATS: '/api/v1/dashboard/stats',
    PROCESSING_STATS: '/api/v1/dashboard/processing-stats',
  },
  DOCUMENTS: {
    UPLOAD: '/api/v1/documents/upload',
    USER_DOCUMENTS: '/api/v1/documents/user',
    DELETE: (id: string) => `/api/v1/documents/${id}`,
    DELETE_DOCUMENT: '/api/v1/documents/delete',
    DOWNLOAD: (id: string) => `/api/v1/documents/${id}/download`,
    ANALYSIS: (id: string) => `/api/v1/documents/${id}/analysis`,
    DRAFT: '/api/v1/documents/draft',
    REDRAFT: '/api/v1/documents/redraft',
    SUMMARIZE: '/api/v1/documents/summarize',
    SUMMARIZE_UPLOAD: '/api/v1/documents/summarize-upload',
    EXTRACT_TEXT: '/api/v1/documents/extract-text',
    SUMMARIZE_TEXT: '/api/v1/documents/summarize-text',
    SEARCH: '/api/v1/documents/search/documents',
    PROGRESS: (docId: string) => `/api/v1/documents/progress/${docId}`,
  },
  UPLOADS: {
    INIT_BATCH: '/api/v1/upload/batch',
    GET_BATCH: (batchId: string) => `/api/v1/upload/batch/${batchId}`,
    REQUEUE_FAILED: (batchId: string) => `/api/v1/upload/batch/${batchId}/requeue-failed`,
    PRESIGN_ITEM: (itemId: string) => `/api/v1/upload/item/${itemId}/presign`,
    VERIFY_ITEM: (itemId: string) => `/api/v1/upload/item/${itemId}/verify`,
  },
  AI_CHAT: {
    SEND_MESSAGE: '/api/v1/ai-chat/send',
    PROCESSING_STATUS: (processingId: string) => `/api/v1/ai-chat/processing/${processingId}`,
    STATUS: (jobId: string) => `/api/v1/ai-chat/status/${jobId}`,
    JOB: (jobId: string) => `/api/v1/ai-chat/job/${jobId}`,
    QUEUE_METRICS: '/api/v1/ai-chat/metrics/queue',
    HISTORY: '/api/v1/ai-chat/history',
    CLEAR_HISTORY: '/api/v1/ai-chat/clear',
    SUGGESTIONS: '/api/v1/ai-chat/suggestions',
  },
  CHAT_SESSIONS: {
    SESSIONS: '/api/v1/chat-sessions/sessions',
    CREATE_SESSION: '/api/v1/chat-sessions/sessions',
    SESSION_MESSAGES: (sessionId: string) => `/api/v1/chat-sessions/sessions/${sessionId}/messages`,
    UPDATE_SESSION: (sessionId: string) => `/api/v1/chat-sessions/sessions/${sessionId}`,
    DELETE_SESSION: (sessionId: string) => `/api/v1/chat-sessions/sessions/${sessionId}`,
    ARCHIVE_SESSION: (sessionId: string) => `/api/v1/chat-sessions/sessions/${sessionId}/archive`,
  },
  TRANSCRIPTION: {
    AUDIO: '/api/v1/transcription/audio',
    VIDEO: '/api/v1/transcription/video',
    STATUS: (jobId: string) => `/api/v1/transcription/status/${jobId}`,
  },
  TRANSLATION: {
    TRANSLATE: '/api/v1/translation/translate',
    LANGUAGES: '/api/v1/translation/languages',
    BATCH: '/api/v1/translation/batch',
    DETECT: '/api/v1/translation/detect',
    TRANSLATE_DOCUMENT: '/api/v1/translation/translate-document',
    TRANSLATE_TEXT: '/api/v1/translation/translate-text',
  },
} as const;

// Create axios instance with default config
const createApiClient = (): AxiosInstance => {
  const client = axios.create(API_CONFIG)

  // Add auth token to requests
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    },
    (error) => {
      return Promise.reject(error)
    }
  )

  // Handle auth errors and responses
  client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error) => {
      // Handle network errors
      if (!error.response) {
        // Network error - enhance error message
        if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
          const baseURL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
          error.message = `Network Error: Cannot connect to ${baseURL}. Please ensure the API server is running.`;
        }
      }
      
      if (error.response?.status === 401) {
        // Token expired or invalid
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          if (window.location.pathname !== '/') {
            window.location.href = '/'
          }
        }
      }
      return Promise.reject(error)
    }
  )

  return client
}

export const apiClient = createApiClient()

// Create a separate client for uploads with longer timeout
const createUploadClient = (): AxiosInstance => {
  const client = axios.create(UPLOAD_CONFIG)

  // Add auth token to requests
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    },
    (error) => {
      return Promise.reject(error)
    }
  )

  // Handle auth errors and responses
  client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error) => {
      if (error.response?.status === 401) {
        // Token expired or invalid
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          if (window.location.pathname !== '/') {
            window.location.href = '/'
          }
        }
      }
      return Promise.reject(error)
    }
  )

  return client
}

export const uploadClient = createUploadClient()

// Create a separate client for AI chat with extended timeout
const createAiChatClient = (): AxiosInstance => {
  const client = axios.create(AI_CHAT_CONFIG)

  // Add auth token to requests
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    },
    (error) => {
      return Promise.reject(error)
    }
  )

  // Handle auth errors and responses
  client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error) => {
      if (error.response?.status === 401) {
        // Token expired or invalid
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          if (window.location.pathname !== '/') {
            window.location.href = '/'
          }
        }
      }
      return Promise.reject(error)
    }
  )

  return client
}

export const aiChatClient = createAiChatClient()

// Create a separate client for document processing with extended timeout
const createDocumentProcessingClient = (): AxiosInstance => {
  const client = axios.create(DOCUMENT_PROCESSING_CONFIG)

  // Add auth token to requests
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`
      }
      
      // If the data is FormData, remove Content-Type header to let browser set it with boundary
      if (config.data instanceof FormData) {
        delete config.headers['Content-Type']
      }
      
      return config
    },
    (error) => {
      return Promise.reject(error)
    }
  )

  // Handle auth errors and responses
  client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error) => {
      if (error.response?.status === 401) {
        // Token expired or invalid
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          if (window.location.pathname !== '/') {
            window.location.href = '/'
          }
        }
      }
      return Promise.reject(error)
    }
  )

  return client
}

export const documentProcessingClient = createDocumentProcessingClient()

// Create a separate client for dashboard stats with extended timeout
const createDashboardStatsClient = (): AxiosInstance => {
  const client = axios.create(DASHBOARD_STATS_CONFIG)

  // Add auth token to requests
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    },
    (error) => {
      return Promise.reject(error)
    }
  )

  // Handle auth errors and responses
  client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error) => {
      if (error.response?.status === 401) {
        // Token expired or invalid
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          if (window.location.pathname !== '/') {
            window.location.href = '/'
          }
        }
      }
      return Promise.reject(error)
    }
  )

  return client
}

export const dashboardStatsClient = createDashboardStatsClient()

// Create a separate client for file browser operations with extended timeout
const createFileBrowserClient = (): AxiosInstance => {
  const client = axios.create(FILE_BROWSER_CONFIG)

  // Add auth token to requests
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    },
    (error) => {
      return Promise.reject(error)
    }
  )

  // Handle auth errors and responses
  client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error) => {
      if (error.response?.status === 401) {
        // Token expired or invalid
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          if (window.location.pathname !== '/') {
            window.location.href = '/'
          }
        }
      }
      return Promise.reject(error)
    }
  )

  return client
}

export const fileBrowserClient = createFileBrowserClient()

// Create a separate client for delete operations with no timeout
const createDeleteClient = (): AxiosInstance => {
  const client = axios.create(DELETE_CONFIG)

  // Add auth token to requests
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    },
    (error) => {
      return Promise.reject(error)
    }
  )

  // Handle auth errors and responses
  client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error) => {
      if (error.response?.status === 401) {
        // Token expired or invalid
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          if (window.location.pathname !== '/') {
            window.location.href = '/'
          }
        }
      }
      return Promise.reject(error)
    }
  )

  return client
}

export const deleteClient = createDeleteClient()

// Helper functions
export const handleApiError = (error: any): string => {
  if (error.response?.data?.error) {
    return error.response.data.error
  }
  if (error.response?.data?.message) {
    return error.response.data.message
  }
  if (error.message) {
    return error.message
  }
  return 'An unexpected error occurred'
}

export const isNetworkError = (error: any): boolean => {
  return !error.response && error.request
}

export const getErrorMessage = (error: any): string => {
  if (isNetworkError(error)) {
    return 'Network error. Please check your connection.'
  }
  return handleApiError(error)
} 