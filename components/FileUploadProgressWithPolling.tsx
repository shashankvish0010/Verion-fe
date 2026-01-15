'use client';

import React, { useEffect } from 'react';
import FileUploadProgress from './FileUploadProgress';
import { useDocumentProgress } from '@/features/documents/hooks';

interface FileUploadProgressWithPollingProps {
  fileName: string;
  docId: string;
  initialProgress: number;
  initialStatus: 'initializing' | 'processing' | 'completed';
  error?: string;
  onProgressUpdate: (progress: number, status: 'initializing' | 'processing' | 'completed') => void;
  onComplete: () => void;
}

/**
 * Component that polls document progress and updates the parent component
 */
export const FileUploadProgressWithPolling: React.FC<FileUploadProgressWithPollingProps> = ({
  fileName,
  docId,
  initialProgress,
  initialStatus,
  error,
  onProgressUpdate,
  onComplete,
}) => {
  // Only poll if we have a docId and it's not already completed
  const shouldPoll = !!docId && initialStatus !== 'completed' && !error;
  
  const { data: progressData, error: pollError, isLoading } = useDocumentProgress(
    docId,
    shouldPoll
  );

  // Update parent when progress changes
  useEffect(() => {
    if (progressData?.data) {
      const { progress, status } = progressData.data;
      onProgressUpdate(progress, status);
      
      // Notify parent when completed
      if (status === 'completed' || progress === 100) {
        onComplete();
      }
    }
  }, [progressData, onProgressUpdate, onComplete]);

  // Handle polling errors (e.g., 404 means document not found yet, which is normal during initial upload)
  useEffect(() => {
    if (pollError && shouldPoll) {
      // 404 is expected during initial upload, don't show as error
      const isNotFound = (pollError as any)?.response?.status === 404;
      if (!isNotFound) {
        // Only update error if it's not a 404
        const errorMsg = (pollError as any)?.response?.data?.message || (pollError as any)?.message || 'Failed to get progress';
        onProgressUpdate(initialProgress, initialStatus);
      }
    }
  }, [pollError, shouldPoll, initialProgress, initialStatus, onProgressUpdate]);

  // Use API progress if available, otherwise use initial progress
  const currentProgress = progressData?.data?.progress ?? initialProgress;
  const currentStatus = progressData?.data?.status ?? initialStatus;

  return (
    <FileUploadProgress
      fileName={fileName}
      progress={currentProgress}
      status={currentStatus}
      error={error}
    />
  );
};

export default FileUploadProgressWithPolling;
