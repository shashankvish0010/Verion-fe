'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface FileProgressPillProps {
  progress: number;
  status: 'initializing' | 'processing' | 'completed';
  error?: string;
}

/**
 * Get progress pill color based on progress percentage
 * - Red (0-20%): Initializing/S3 upload
 * - Blue (20-80%): OCR processing
 * - Yellow (80-99%): OpenSearch indexing
 * - Green (100%): Completed
 */
const getProgressColor = (progress: number, status: 'initializing' | 'processing' | 'completed'): string => {
  if (status === 'completed' || progress === 100) {
    return 'bg-green-500 text-white';
  } else if (progress >= 80) {
    return 'bg-yellow-500 text-white';
  } else if (progress >= 20) {
    return 'bg-blue-500 text-white';
  } else {
    return 'bg-red-500 text-white';
  }
};

/**
 * Get status text based on progress and status
 */
const getStatusText = (progress: number, status: 'initializing' | 'processing' | 'completed'): string => {
  if (status === 'completed' || progress === 100) {
    return 'Done';
  } else if (progress === 0) {
    return 'Init';
  } else if (progress < 20) {
    return 'Upload';
  } else if (progress < 80) {
    return 'OCR';
  } else {
    return 'Index';
  }
};

export const FileProgressPill: React.FC<FileProgressPillProps> = ({
  progress,
  status,
  error,
}) => {
  const isCompleted = status === 'completed' || progress === 100;
  const hasError = !!error;
  const colorClass = getProgressColor(progress, status);
  const statusText = getStatusText(progress, status);

  if (hasError) {
    return (
      <span className="px-2 py-1 text-xs font-medium rounded-full bg-destructive text-destructive-foreground">
        Error
      </span>
    );
  }

  if (isCompleted) {
    return (
      <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-500 text-white">
        ✓ {progress}%
      </span>
    );
  }

  return (
    <span className={cn("px-2 py-1 text-xs font-medium rounded-full", colorClass)}>
      {statusText} {progress}%
    </span>
  );
};

export default FileProgressPill;
