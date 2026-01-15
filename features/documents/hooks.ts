import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { documentCalls, type DocumentFile } from './calls';
import { useCallback, useRef } from 'react';

// Query keys
export const documentKeys = {
  all: ['documents'] as const,
  userDocuments: () => [...documentKeys.all, 'user'] as const,
  document: (id: string) => [...documentKeys.all, 'document', id] as const,
  progress: (docId: string) => [...documentKeys.all, 'progress', docId] as const,
};

// Hook to get user documents
export const useUserDocuments = () => {
  return useQuery({
    queryKey: documentKeys.userDocuments(),
    queryFn: documentCalls.getUserDocuments,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retry: 2,
  });
};

// Hook to upload document
export const useUploadDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: documentCalls.uploadDocument,
    onSuccess: (data) => {
      // Invalidate and refetch user documents
      queryClient.invalidateQueries({ queryKey: documentKeys.userDocuments() });
      
      toast.success(`Successfully uploaded ${data.data.document.name}`);
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to upload document';
      toast.error(errorMessage);
    },
  });
};

// Hook to delete document
export const useDeleteDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: documentCalls.deleteDocument,
    onSuccess: (data, documentId) => {
      // Remove document from cache
      queryClient.setQueryData(documentKeys.userDocuments(), (old: any) => {
        if (old?.data) {
          return {
            ...old,
            data: old.data.filter((doc: DocumentFile) => doc.id !== documentId)
          };
        }
        return old;
      });
      
      toast.success('Document deleted successfully');
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to delete document';
      toast.error(errorMessage);
    },
  });
};

// Hook to download document
export const useDownloadDocument = () => {
  return useMutation({
    mutationFn: documentCalls.downloadDocument,
    onSuccess: (blob, documentId) => {
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `document-${documentId}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast.success('Document downloaded successfully');
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to download document';
      toast.error(errorMessage);
    },
  });
};

// Hook to get document analysis
export const useDocumentAnalysis = (documentId: string) => {
  return useQuery({
    queryKey: documentKeys.document(documentId),
    queryFn: () => documentCalls.getDocumentAnalysis(documentId),
    enabled: !!documentId,
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 20 * 60 * 1000, // 20 minutes
    retry: 2,
  });
};

// Hook to draft a document
export const useDraftDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: documentCalls.draftDocument,
    onSuccess: (data) => {
      toast.success('Document drafted successfully');
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to draft document';
      toast.error(errorMessage);
    },
  });
};

// Hook to redraft a document
export const useRedraftDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: documentCalls.redraftDocument,
    onSuccess: (data) => {
      toast.success('Document redrafted successfully');
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to redraft document';
      toast.error(errorMessage);
    },
  });
};

// Hook to upload file and start document summarization
export const useSummarizeFile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: documentCalls.summarizeFile,
    onSuccess: (data) => {
      toast.success('Document received. Summarization started...');
      // Invalidate summaries to refetch the list
      queryClient.invalidateQueries({ queryKey: ['user-summaries'] });
    },
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to start document summarization';
      toast.error(errorMessage);
    },
  });
};

// Hook to get summary status for a specific upload item
export const useSummaryStatus = (uploadItemId: string) => {
  return useQuery({
    queryKey: ['summary-status', uploadItemId],
    queryFn: () => documentCalls.getSummaryStatus(uploadItemId),
    enabled: !!uploadItemId,
    refetchInterval: (query: any) => {
      // Poll every 5 seconds if processing, stop if completed or failed
      const status = query?.data?.data?.status;
      return status === 'processing' ? 5000 : false; // 5 seconds
    },
    staleTime: 0, // Always refetch
  });
};

// Hook to get all user summaries
export const useUserSummaries = () => {
  return useQuery({
    queryKey: ['user-summaries'],
    queryFn: documentCalls.getUserSummaries,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error: any) => {
      // Don't retry on 401 (unauthorized) errors
      if (error?.response?.status === 401) {
        return false;
      }
      return failureCount < 2;
    }
  });
};

// Hook to search documents
export const useSearchDocuments = () => {
  return useMutation({
    mutationFn: documentCalls.searchDocuments,
    onError: (error: any) => {
      const errorMessage = error?.message || 'Failed to search documents';
      toast.error(errorMessage);
    },
  });
};

// Hook to extract text from documents (Step 1)
export const useTextExtractor = () => {
  return useMutation({
    mutationFn: documentCalls.extractTextFromDocument,
    onSuccess: (data) => {
      toast.success(`Text extracted successfully! (${data.data?.textLength || 0} characters)`);
    },
    onError: (error: any) => {
      // Check if it's a timeout error
      const isTimeout = error?.code === 'ECONNABORTED' || 
                       error?.message?.includes('timeout') || 
                       error?.message?.includes('socket hang up') ||
                       error?.message?.includes('Network Error');
      
      if (isTimeout) {
        toast.error('Text extraction is taking longer than expected. Please wait...');
      } else {
        const errorMessage = error?.message || 'Failed to extract text from document';
        toast.error(errorMessage);
      }
    },
  });
};

// Hook to summarize extracted text (Step 2)
export const useTextSummarizer = () => {
  return useMutation({
    mutationFn: ({ text, fileName }: { text: string; fileName: string }) => 
      documentCalls.summarizeText(text, fileName),
    onSuccess: (data) => {
      toast.success(`Text summarized successfully! (${data.data?.summaryLength || 0} characters)`);
    },
    onError: (error: any) => {
      // Check if it's a timeout error
      const isTimeout = error?.code === 'ECONNABORTED' || 
                       error?.message?.includes('timeout') || 
                       error?.message?.includes('socket hang up') ||
                       error?.message?.includes('Network Error');
      
      if (isTimeout) {
        toast.error('Text summarization is taking longer than expected. Please wait...');
      } else {
        const errorMessage = error?.message || 'Failed to summarize text';
        toast.error(errorMessage);
      }
    },
  });
};

// Hook to summarize uploaded document directly (DEPRECATED: Use two-step process instead)
export const useDocumentSummarizer = () => {
  return useMutation({
    mutationFn: documentCalls.summarizeUploadedDocument,
    onSuccess: (data) => {
      toast.success('Document summarized successfully');
    },
    onError: (error: any) => {
      // Check if it's a timeout error
      const isTimeout = error?.code === 'ECONNABORTED' || 
                       error?.message?.includes('timeout') || 
                       error?.message?.includes('socket hang up') ||
                       error?.message?.includes('Network Error');
      
      if (isTimeout) {
        toast.error('Document summarization is taking longer than expected. Please wait...');
      } else {
        const errorMessage = error?.message || 'Failed to summarize document';
        toast.error(errorMessage);
      }
    },
  });
};


// Adaptive parallel uploads with bounded concurrency and throttling
export type UploadStatus = 'idle' | 'uploading' | 'uploaded' | 'failed';

type ParallelUploadsOptions = {
  initialConcurrency?: number;
  onProgress?: (index: number, percent: number) => void;
  onStatusChange?: (index: number, status: UploadStatus) => void;
  extractFolderPath?: (file: File, index: number) => string | undefined;
};

export const useParallelUploads = (options: ParallelUploadsOptions = {}) => {
  const initialConcurrency = options.initialConcurrency ?? 10;
  const allowedWorkersRef = useRef<number>(initialConcurrency);
  const maxWorkersRef = useRef<number>(initialConcurrency);

  const start = useCallback(async (files: File[], dynamicExtractFolderPath?: (file: File, index: number) => string | undefined, isFolderUpload?: boolean) => {
    if (!files.length) return;

    type Job = { fn: () => Promise<void>; index: number; attempts: number };
    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const isRetryableError = (e: any) => {
      const status = e?.response?.status;
      const isTimeout = e?.code === 'ECONNABORTED' || e?.message?.includes('timeout') || e?.message?.includes('socket hang up');
      const isThrottle = status === 429 || (typeof status === 'number' && status >= 500);
      const isNetworkError = !e?.response && e?.request;
      
      return isTimeout || isThrottle || isNetworkError;
    };

    const jobs: Job[] = files.map((file, index) => ({
      index,
      attempts: 0,
      fn: async () => {
        options.onStatusChange?.(index, 'uploading');
        try {
          // Extract folder path if available - use dynamic function first, then fallback to options
          const folderPath = dynamicExtractFolderPath?.(file, index) || options.extractFolderPath?.(file, index);
          const uploadResponse = await documentCalls.uploadDocumentWithProgress(
            file, 
            (p) => options.onProgress?.(index, p),
            folderPath,
            isFolderUpload
          );
          
          // Store docId mapping if available in response
          if (uploadResponse?.success && uploadResponse?.data) {
            const uploadData = uploadResponse.data as any;
            // Try multiple possible locations for docId and objectKey
            const docId = uploadData.docId || uploadData.documentId || uploadData.document?.docId || (uploadData as any).docId;
            const objectKey = uploadData.objectKey || uploadData.s3Key || uploadData.document?.url || uploadData.document?.id;
            
            console.log('📤 Upload response structure:', {
              uploadResponse,
              uploadData,
              docId,
              objectKey,
              fullData: JSON.stringify(uploadResponse, null, 2)
            });
            
            if (docId && objectKey) {
              const { storeDocIdMapping } = require('@/shared/utils/docIdStorage');
              storeDocIdMapping(objectKey, docId);
              console.log('✅ Stored docId mapping:', { objectKey, docId });
            } else {
              console.warn('⚠️ Missing docId or objectKey in upload response:', { docId, objectKey, uploadData });
            }
          }
          
          options.onStatusChange?.(index, 'uploaded');
        } catch (e: any) {
          options.onStatusChange?.(index, 'failed');
          throw e;
        }
      },
    }));

    const queue: Job[] = [...jobs];

    async function worker(workerId: number) {
      while (true) {
        if (workerId > allowedWorkersRef.current) return; // stop this worker after current cycle
        const job = queue.shift();
        if (!job) return;
        try {
          await job.fn();
          // optional gentle recovery: slowly increase allowed workers back towards max
          if (allowedWorkersRef.current < maxWorkersRef.current) {
            allowedWorkersRef.current = Math.min(maxWorkersRef.current, allowedWorkersRef.current + 1);
          }
        } catch (e: any) {
          if (isRetryableError(e) && job.attempts < 3) {
            job.attempts += 1;
            // Exponential backoff with jitter - longer delays for timeout errors
            const baseDelay = e?.code === 'ECONNABORTED' || e?.message?.includes('timeout') ? 2000 : 300;
            const backoffMs = Math.min(10000, baseDelay * Math.pow(2, job.attempts)) + Math.floor(Math.random() * 500);
            
            // Reduce concurrency more aggressively for timeout errors
            if (e?.code === 'ECONNABORTED' || e?.message?.includes('timeout')) {
              allowedWorkersRef.current = Math.max(1, Math.floor(allowedWorkersRef.current / 3));
            } else {
              allowedWorkersRef.current = Math.max(1, Math.floor(allowedWorkersRef.current / 2));
            }
            
            console.log(`Retrying upload attempt ${job.attempts} after ${backoffMs}ms delay`);
            await delay(backoffMs);
            queue.push(job);
          } else {
            // Non-retryable or too many attempts: drop (status already set to failed)
            console.error(`Upload failed permanently for file ${files[job.index]?.name}:`, e);
          }
        }
      }
    }

    const workers = Array.from({ length: maxWorkersRef.current }, (_, i) => worker(i + 1));
    await Promise.all(workers);
  }, [options]);

  return { start };
};

// Hook to poll document processing progress
export const useDocumentProgress = (docId: string | null, enabled: boolean = true) => {
  const query = useQuery({
    queryKey: documentKeys.progress(docId || ''),
    queryFn: () => documentCalls.getDocumentProgress(docId!),
    enabled: enabled && !!docId,
    refetchInterval: (query) => {
      // Poll every 2 seconds if processing, stop if completed
      const responseData = (query.state as any)?.data;
      const status = responseData?.data?.status;
      return status === 'completed' || status === undefined ? false : 2000;
    },
    staleTime: 0, // Always refetch
    retry: 2,
  });
  
  return query;
};