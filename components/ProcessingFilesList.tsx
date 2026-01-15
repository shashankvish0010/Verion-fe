'use client';

import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { getDocIdMappings, removeDocIdMapping } from '@/shared/utils/docIdStorage';
import FileProgressPillWithPolling from './FileProgressPillWithPolling';
import { File, ChevronDown, Clock } from 'lucide-react';

interface ProcessingFile {
  objectKey: string;
  docId: string;
  fileName: string;
  progress: number;
  status: 'initializing' | 'processing' | 'completed';
  error?: string;
}

interface ProcessingFilesListProps {
  uploadProgress?: Record<string, {
    docId: string;
    progress: number;
    status: 'initializing' | 'processing' | 'completed';
    error?: string;
  }>;
  onFileClick?: (objectKey: string) => void;
  onComplete?: (objectKey: string) => void;
}

/**
 * Component that displays all files currently being processed
 * Shows files from localStorage that have docIds and are not yet completed
 */
export const ProcessingFilesList: React.FC<ProcessingFilesListProps> = ({
  uploadProgress = {},
  onFileClick,
  onComplete,
}) => {
  const [processingFiles, setProcessingFiles] = useState<Record<string, ProcessingFile>>({});
  const [isExpanded, setIsExpanded] = useState(true);

  // Load processing files from localStorage and sync with uploadProgress
  useEffect(() => {
    const loadProcessingFiles = () => {
      const mappings = getDocIdMappings();
      const files: Record<string, ProcessingFile> = {};

      Object.entries(mappings).forEach(([objectKey, mapping]) => {
        const pathParts = objectKey.split('/');
        const fileName = pathParts[pathParts.length - 1] || objectKey;

        // Use progress from uploadProgress if available, otherwise default
        const progressData = uploadProgress[objectKey];

        files[objectKey] = {
          objectKey,
          docId: mapping.docId,
          fileName,
          progress: progressData?.progress ?? 0,
          status: progressData?.status ?? 'processing',
          error: progressData?.error,
        };
      });

      // Only update if there are actual changes
      setProcessingFiles(prev => {
        const prevKeys = Object.keys(prev).sort();
        const newKeys = Object.keys(files).sort();
        
        // Check if keys changed
        if (prevKeys.length !== newKeys.length || 
            prevKeys.some((key, i) => key !== newKeys[i])) {
          return files;
        }
        
        // Check if any values changed
        const hasChanges = Object.keys(files).some(key => {
          const prevFile = prev[key];
          const newFile = files[key];
          return !prevFile || 
                 prevFile.progress !== newFile.progress ||
                 prevFile.status !== newFile.status ||
                 prevFile.docId !== newFile.docId;
        });
        
        return hasChanges ? files : prev;
      });
    };

    loadProcessingFiles();
    
    // Reload when localStorage changes (from other tabs/windows)
    const handleStorageChange = () => {
      loadProcessingFiles();
    };
    window.addEventListener('storage', handleStorageChange);
    
    // Also check periodically (but less frequently to avoid loops)
    const interval = setInterval(loadProcessingFiles, 3000);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, [uploadProgress]);

  const handleFileComplete = useCallback((objectKey: string) => {
    // Remove from localStorage
    removeDocIdMapping(objectKey);
    
    // Remove from state after a delay
    setTimeout(() => {
      setProcessingFiles(prev => {
        const updated = { ...prev };
        delete updated[objectKey];
        return updated;
      });
      onComplete?.(objectKey);
    }, 2000);
  }, [onComplete]);

  const handleProgressUpdate = useCallback((objectKey: string, progress: number, status: 'initializing' | 'processing' | 'completed') => {
    setProcessingFiles(prev => {
      const current = prev[objectKey];
      
      // Only update if values actually changed
      if (!current || current.progress === progress && current.status === status) {
        return prev;
      }
      
      const updated = { ...prev };
      updated[objectKey] = {
        ...updated[objectKey],
        progress,
        status,
      };
      
      // Auto-remove if completed (but only call once)
      if ((status === 'completed' || progress === 100) && current.status !== 'completed') {
        // Use setTimeout to avoid state update during render
        setTimeout(() => {
          handleFileComplete(objectKey);
        }, 0);
      }
      
      return updated;
    });
  }, [handleFileComplete]);

  // Filter out completed files
  const activeProcessingFiles = useMemo(() => {
    return Object.values(processingFiles).filter(
      file => file.status !== 'completed' && file.progress < 100
    );
  }, [processingFiles]);

  if (activeProcessingFiles.length === 0) {
    return null; // Don't show section if no files are processing
  }

  return (
    <div className="border-t border-border bg-muted/30">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">
            Processing Files ({activeProcessingFiles.length})
          </span>
        </div>
        <ChevronDown 
          className={`w-4 h-4 text-muted-foreground transition-transform ${isExpanded ? '' : '-rotate-90'}`}
        />
      </button>

      {isExpanded && (
        <div className="px-4 pb-3 space-y-2 max-h-64 overflow-y-auto">
          {activeProcessingFiles.map((file) => (
            <div
              key={file.objectKey}
              className="flex items-center justify-between p-2 rounded-md hover:bg-muted/50 transition-colors cursor-pointer"
              onClick={() => onFileClick?.(file.objectKey)}
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <File className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm text-foreground truncate" title={file.fileName}>
                  {file.fileName}
                </span>
              </div>
              <div className="flex-shrink-0 ml-2">
                <FileProgressPillWithPolling
                  docId={file.docId}
                  initialProgress={file.progress}
                  initialStatus={file.status}
                  error={file.error}
                  onProgressUpdate={(progress, status) => 
                    handleProgressUpdate(file.objectKey, progress, status)
                  }
                  onComplete={() => handleFileComplete(file.objectKey)}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ProcessingFilesList;
