'use client';

import React from 'react';
import { FileText, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FileUploadProgressProps {
  fileName: string;
  progress: number;
  status: 'initializing' | 'processing' | 'completed';
  error?: string;
}

/**
 * Get progress bar color based on progress percentage
 * - Red (0-20%): Initializing/S3 upload
 * - Blue (20-80%): OCR processing
 * - Yellow (80-99%): OpenSearch indexing
 * - Green (100%): Completed
 */
const getProgressColor = (progress: number): string => {
  if (progress === 100) {
    return 'bg-green-500';
  } else if (progress >= 80) {
    return 'bg-yellow-500';
  } else if (progress >= 20) {
    return 'bg-blue-500';
  } else {
    return 'bg-red-500';
  }
};

/**
 * Get status text based on progress and status
 */
const getStatusText = (progress: number, status: 'initializing' | 'processing' | 'completed'): string => {
  if (status === 'completed' || progress === 100) {
    return 'Completed';
  } else if (progress === 0) {
    return 'Initializing...';
  } else if (progress < 20) {
    return 'Uploading to S3...';
  } else if (progress < 80) {
    return 'Processing with OCR...';
  } else {
    return 'Indexing...';
  }
};

export const FileUploadProgress: React.FC<FileUploadProgressProps> = ({
  fileName,
  progress,
  status,
  error,
}) => {
  const progressColor = getProgressColor(progress);
  const statusText = getStatusText(progress, status);
  const isCompleted = status === 'completed' || progress === 100;
  const hasError = !!error;

  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card/50 backdrop-blur-sm">
      {/* File Icon */}
      <div className="flex-shrink-0">
        {hasError ? (
          <AlertCircle className="w-5 h-5 text-destructive" />
        ) : isCompleted ? (
          <CheckCircle2 className="w-5 h-5 text-green-500" />
        ) : (
          <FileText className="w-5 h-5 text-muted-foreground" />
        )}
      </div>

      {/* File Info and Progress */}
      <div className="flex-1 min-w-0">
        {/* File Name */}
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-sm font-medium text-foreground truncate" title={fileName}>
            {fileName}
          </p>
          <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">
            {progress}%
          </span>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className={cn("relative h-2 w-full overflow-hidden rounded-full bg-secondary")}>
            <div
              className={cn("h-full transition-all duration-300", progressColor)}
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className={cn(
              "text-xs",
              hasError ? "text-destructive" : "text-muted-foreground"
            )}>
              {hasError ? error : statusText}
            </span>
          </div>
        </div>
      </div>

    </div>
  );
};

export default FileUploadProgress;
