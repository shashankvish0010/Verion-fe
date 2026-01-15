'use client';

import React, { useEffect, useRef } from 'react';
import FileProgressPill from './FileProgressPill';
import { useDocumentProgress } from '@/features/documents/hooks';

interface FileProgressPillWithPollingProps {
  docId: string;
  initialProgress: number;
  initialStatus: 'initializing' | 'processing' | 'completed';
  error?: string;
  onProgressUpdate?: (progress: number, status: 'initializing' | 'processing' | 'completed') => void;
  onComplete?: () => void;
}

/**
 * Component that polls document progress and updates the parent component
 */
export const FileProgressPillWithPolling: React.FC<FileProgressPillWithPollingProps> = ({
  docId,
  initialProgress,
  initialStatus,
  error,
  onProgressUpdate,
  onComplete,
}) => {
  // Only poll if we have a docId and it's not already completed
  const shouldPoll = !!docId && initialStatus !== 'completed' && !error;
  
  const { data: progressData, error: queryError } = useDocumentProgress(
    docId,
    shouldPoll
  );

  // Track previous values to avoid unnecessary callbacks
  const prevProgressRef = useRef<{ progress: number; status: string } | null>(null);
  
  // Update parent when progress changes
  useEffect(() => {
    if (progressData?.data) {
      const { progress, status } = progressData.data;
      
      // Only call callbacks if values actually changed
      const prev = prevProgressRef.current;
      if (!prev || prev.progress !== progress || prev.status !== status) {
        prevProgressRef.current = { progress, status };
        onProgressUpdate?.(progress, status);
        
        // Notify parent when completed (only once)
        if ((status === 'completed' || progress === 100) && prev?.status !== 'completed') {
          onComplete?.();
        }
      }
    }
  }, [progressData, onProgressUpdate, onComplete]);

  // Use API progress if available, otherwise use initial progress
  const currentProgress = progressData?.data?.progress ?? initialProgress;
  const currentStatus = progressData?.data?.status ?? initialStatus;

  return (
    <FileProgressPill
      progress={currentProgress}
      status={currentStatus}
      error={error || (queryError ? 'Polling error' : undefined)}
    />
  );
};

export default FileProgressPillWithPolling;
