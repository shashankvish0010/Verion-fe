import { apiClient, uploadClient, documentProcessingClient, deleteClient, API_ENDPOINTS } from '@/shared/api/apiClient';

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

export interface DeleteDocumentRequest {
  docId?: string;
  objectKey?: string;
}

export interface DeleteDocumentResponse {
  success: boolean;
  message: string;
  data?: {
    docId: string;
    objectKey: string;
    tenantId: string;
    deletionResults: {
      s3: boolean;
      openSearch: boolean;
      progress: boolean;
    };
  };
  results?: {
    s3: boolean;
    openSearch: boolean;
    progress: boolean;
  };
  error?: string;
}

// API Calls
export const documentCalls = {
  // Upload document
  uploadDocument: async (file: File, folderPath?: string): Promise<UploadResponse> => {
    const FILE_SIZE_THRESHOLD = 100 * 1024 * 1024; // 100MB
    
    // For large files (> 100MB), use direct S3 upload
    if (file.size > FILE_SIZE_THRESHOLD) {
      console.log(`📊 Large file detected (${Math.round(file.size / (1024 * 1024))}MB), using direct S3 upload...`);
      return await documentCalls.uploadLargeDocument(file, undefined, folderPath);
    }
    
    // For smaller files, use standard upload
    const formData = new FormData();
    formData.append('document', file);
    if (folderPath) {
      formData.append('folderPath', folderPath);
    }
    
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
    onProgress?: (percent: number) => void,
    folderPath?: string,
    isFolderUpload?: boolean
  ): Promise<UploadResponse> => {
    const FILE_SIZE_THRESHOLD = 100 * 1024 * 1024; // 100MB
    
    // For large files (> 100MB), use direct S3 upload
    if (file.size > FILE_SIZE_THRESHOLD) {
      console.log(`📊 Large file detected (${Math.round(file.size / (1024 * 1024))}MB), using direct S3 upload...`);
      return await documentCalls.uploadLargeDocument(file, onProgress, folderPath, isFolderUpload);
    }
    
    // For smaller files, use standard upload
    const formData = new FormData();
    formData.append('document', file);
    if (folderPath) {
      formData.append('folderPath', folderPath);
    }
    if (isFolderUpload) {
      formData.append('isFolderUpload', 'true');
    }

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

  // Upload large files directly to S3
  uploadLargeDocument: async (
    file: File,
    onProgress?: (percent: number) => void,
    folderPath?: string,
    isFolderUpload?: boolean
  ): Promise<UploadResponse> => {
    try {
      // Step 1: Get presigned URL (10% progress)
      onProgress?.(10);
      const presignedResponse = await apiClient.post('/api/v1/upload/presigned-large', {
        fileName: file.name,
        contentType: file.type,
        fileSize: file.size,
        folderPath: folderPath,
        isFolderUpload: isFolderUpload
      });

      const { uploadUrl, objectKey } = presignedResponse.data.data;
      console.log('✅ Got presigned URL:', { objectKey });

      // Step 2: Upload directly to S3 (10-80% progress)
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const uploadProgress = (event.loaded / event.total) * 70; // 70% of total
            onProgress?.(10 + uploadProgress);
          }
        });

        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        });

        xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
        xhr.addEventListener('abort', () => reject(new Error('Upload aborted')));

        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.send(file);
      });

      console.log('✅ File uploaded to S3');
      onProgress?.(85);

      // Step 3: Trigger processing (85% progress)
      const processingResponse = await apiClient.post('/api/v1/upload/trigger-processing', {
        objectKey,
        fileSize: file.size,
        requiresOCR: file.type === 'application/pdf' // Assume PDFs need OCR
      });

      console.log('✅ Processing triggered');
      onProgress?.(100);

      // Return in the same format as standard upload
      return {
        success: true,
        message: processingResponse.data.message,
        data: {
          document: {
            id: objectKey,
            name: file.name,
            type: file.type,
            size: file.size,
            uploadedAt: new Date(),
            status: 'processing',
            url: objectKey
          }
        }
      };

    } catch (error: any) {
      console.error('❌ Large file upload failed:', error);
      throw error;
    }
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

  // Upload and process document for chat attachment (with text extraction and indexing)
  uploadAndProcess: async (file: File): Promise<{
    success: boolean;
    message: string;
    data: {
      docId: string;
      s3Key: string;
      fileName: string;
      chunkId: string;
    };
  }> => {
    const formData = new FormData();
    formData.append('document', file);
    
    const response = await uploadClient.post('/api/v1/documents/upload-and-process', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Get document processing progress
  getDocumentProgress: async (docId: string): Promise<{
    success: boolean;
    data: {
      docId: string;
      progress: number;
      status: 'initializing' | 'processing' | 'completed';
    };
  }> => {
    const response = await apiClient.get(API_ENDPOINTS.DOCUMENTS.PROGRESS(docId));
    return response.data;
  },

  // Delete document from all locations (S3, OpenSearch, Progress tracking)
  deleteDocument: async (request: DeleteDocumentRequest): Promise<DeleteDocumentResponse> => {
    if (!request.docId && !request.objectKey) {
      throw new Error('Either docId or objectKey is required');
    }
    
    // Use deleteClient which has no timeout - delete operations can take variable time
    const response = await deleteClient.delete(API_ENDPOINTS.DOCUMENTS.DELETE_DOCUMENT, {
      data: request,
    });
    return response.data;
  },

}; 