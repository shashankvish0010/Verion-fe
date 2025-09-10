import { apiClient, uploadClient, API_ENDPOINTS } from '@/shared/api/apiClient';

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
}; 