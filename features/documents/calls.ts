import { apiClient, uploadClient, documentProcessingClient, API_ENDPOINTS } from '@/shared/api/apiClient';

// Types and Interfaces
export interface DocumentFile {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedAt: Date;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  url?: string;
}

export interface UploadResponse {
  success: boolean;
  message: string;
  data: {
    document: DocumentFile;
    uploadUrl?: string;
  };
}

export interface DocumentListResponse {
  success: boolean;
  message: string;
  data: DocumentFile[];
}

export interface DeleteResponse {
  success: boolean;
  message: string;
}

// API Calls
export const documentCalls = {
  // Upload document
  uploadDocument: async (file: File): Promise<UploadResponse> => {
    const formData = new FormData();
    formData.append('document', file);
    
    const response = await uploadClient.post(API_ENDPOINTS.DOCUMENTS.UPLOAD, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Upload with progress callback for UI updates
  uploadDocumentWithProgress: async (
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<UploadResponse> => {
    const formData = new FormData();
    formData.append('document', file);

    const response = await uploadClient.post(API_ENDPOINTS.DOCUMENTS.UPLOAD, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (evt) => {
        if (!evt.total) return;
        const percent = Math.round((evt.loaded * 100) / evt.total);
        onProgress?.(percent);
      },
    });
    return response.data;
  },

  // Get user documents
  getUserDocuments: async (): Promise<DocumentListResponse> => {
    const response = await apiClient.get(API_ENDPOINTS.DOCUMENTS.USER_DOCUMENTS);
    return response.data;
  },

  // Delete document
  deleteDocument: async (documentId: string): Promise<DeleteResponse> => {
    const response = await apiClient.delete(API_ENDPOINTS.DOCUMENTS.DELETE(documentId));
    return response.data;
  },

  // Download document
  downloadDocument: async (documentId: string): Promise<Blob> => {
    const response = await apiClient.get(API_ENDPOINTS.DOCUMENTS.DOWNLOAD(documentId), {
      responseType: 'blob',
    });
    return response.data;
  },

  // Get document analysis
  getDocumentAnalysis: async (documentId: string): Promise<any> => {
    const response = await apiClient.get(API_ENDPOINTS.DOCUMENTS.ANALYSIS(documentId));
    return response.data;
  },

  // Draft a new document
  draftDocument: async (draftRequest: {
    s3Urls: string[];
    context: string;
    instructions: string;
    documentType?: string;
    outputFormat?: 'markdown' | 'html' | 'text';
    includeReferences?: boolean;
  }): Promise<any> => {
    const response = await documentProcessingClient.post(API_ENDPOINTS.DOCUMENTS.DRAFT, draftRequest);
    return response.data;
  },

  // Redraft an existing document
  redraftDocument: async (redraftRequest: {
    originalDocumentS3Key: string;
    referenceS3Urls?: string[];
    context: string;
    instructions: string;
    documentType?: string;
    outputFormat?: 'markdown' | 'html' | 'text';
    includeReferences?: boolean;
    preserveStructure?: boolean;
  }): Promise<any> => {
    const response = await documentProcessingClient.post(API_ENDPOINTS.DOCUMENTS.REDRAFT, redraftRequest);
    return response.data;
  },

  // Upload file and start document summarization
  summarizeFile: async (file: File): Promise<any> => {
    const formData = new FormData();
    formData.append('document', file);
    
    const response = await documentProcessingClient.post('/api/v1/documents/summarize-file', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Get summary status for a specific upload item
  getSummaryStatus: async (uploadItemId: string): Promise<any> => {
    const response = await apiClient.get(`/api/v1/documents/summary/${uploadItemId}`);
    return response.data;
  },

  // Get all summaries for the current user
  getUserSummaries: async (): Promise<any> => {
    const response = await apiClient.get('/api/v1/documents/summaries');
    return response.data;
  },

  // Extract text from uploaded document (Step 1)
  extractTextFromDocument: async (file: File): Promise<any> => {
    console.log('📤 Preparing to extract text from file:', {
      name: file.name,
      type: file.type,
      size: file.size
    });
    
    const formData = new FormData();
    formData.append('document', file);
    
    console.log('📦 FormData created, sending text extraction request...');
    const response = await documentProcessingClient.post(API_ENDPOINTS.DOCUMENTS.EXTRACT_TEXT, formData);
    console.log('✅ Text extraction response received:', response.data);
    return response.data;
  },

  // Summarize extracted text (Step 2)
  summarizeText: async (text: string, fileName: string): Promise<any> => {
    console.log('📝 Preparing to summarize text:', {
      textLength: text.length,
      fileName
    });
    
    const requestBody = {
      text,
      fileName
    };
    
    console.log('📦 Request body created, sending summarization request...');
    const response = await documentProcessingClient.post(API_ENDPOINTS.DOCUMENTS.SUMMARIZE_TEXT, requestBody);
    console.log('✅ Summarization response received:', response.data);
    return response.data;
  },

  // Summarize uploaded document directly (DEPRECATED: Use two-step process instead)
  summarizeUploadedDocument: async (file: File): Promise<any> => {
    console.log('📤 Preparing to upload file:', {
      name: file.name,
      type: file.type,
      size: file.size
    });
    
    const formData = new FormData();
    formData.append('document', file);
    
    console.log('📦 FormData created, sending request...');
    const response = await documentProcessingClient.post(API_ENDPOINTS.DOCUMENTS.SUMMARIZE_UPLOAD, formData);
    console.log('✅ Response received:', response.data);
    return response.data;
  },

  // Search documents by title/metadata
  searchDocuments: async (searchRequest: {
    query: string;
    options?: {
      size?: number;
      minScore?: number;
    };
  }): Promise<any> => {
    const response = await apiClient.post(API_ENDPOINTS.DOCUMENTS.SEARCH, searchRequest);
    return response.data;
  },

}; 