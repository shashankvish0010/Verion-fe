'use client';

import React, { useMemo, useCallback, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { 
  File, 
  Folder, 
  Download, 
  Trash2, 
  Move, 
  Edit, 
  MoreVertical,
  CheckSquare,
  Square,
  Loader2,
  Eye,
} from 'lucide-react';
import { FileItem } from '@/features/file-browser/types';
import { fileBrowserApi } from '@/features/file-browser/fileBrowserApi';
import FileProgressPill from '@/components/FileProgressPill';
import FileProgressPillWithPolling from '@/components/FileProgressPillWithPolling';

interface FileListProps {
  items: FileItem[];
  loading: boolean;
  deletingFiles?: Set<string>;
  movingFiles?: Set<string>;
  viewMode?: 'list' | 'grid';
  uploadProgress?: Record<string, {
    docId: string;
    progress: number;
    status: 'initializing' | 'processing' | 'completed';
    error?: string;
  }>;
  onUploadProgressUpdate?: (objectKey: string, progress: number, status: 'initializing' | 'processing' | 'completed') => void;
  onUploadComplete?: (objectKey: string) => void;
  onItemClick: (item: FileItem) => void;
  onItemSelect: (item: FileItem, selected: boolean) => void;
  onItemDoubleClick: (item: FileItem) => void;
  selectedItems: Set<string>;
  sortBy: 'name' | 'size' | 'date' | 'type';
  sortOrder: 'asc' | 'desc';
  onSort: (field: 'name' | 'size' | 'date' | 'type', order: 'asc' | 'desc') => void;
  onDelete: (item: FileItem) => void;
  onMove: (item: FileItem) => void;
  onRename: (item: FileItem) => void;
  onDownload: (item: FileItem) => void;
  onPreview: (item: FileItem) => void;
  onDragStart?: (item: FileItem) => void;
  onDragEnd?: () => void;
  onDrop?: (targetItem: FileItem, draggedItem?: FileItem) => void;
}

interface FileItemRowProps {
  item: FileItem;
  selectedItems: Set<string>;
  isDeleting?: boolean;
  isMoving?: boolean;
  uploadProgress?: {
    docId: string;
    progress: number;
    status: 'initializing' | 'processing' | 'completed';
    error?: string;
  };
  onUploadProgressUpdate?: (progress: number, status: 'initializing' | 'processing' | 'completed') => void;
  onUploadComplete?: () => void;
  onItemClick: (item: FileItem) => void;
  onItemSelect: (item: FileItem, selected: boolean) => void;
  onItemDoubleClick: (item: FileItem) => void;
  onDelete: (item: FileItem) => void;
  onMove: (item: FileItem) => void;
  onRename: (item: FileItem) => void;
  onDownload: (item: FileItem) => void;
  onPreview: (item: FileItem) => void;
  onDragStart?: (item: FileItem) => void;
  onDragEnd?: () => void;
  onDrop?: (targetItem: FileItem, draggedItem?: FileItem) => void;
}

const FileItemRow: React.FC<FileItemRowProps> = ({
  item,
  selectedItems,
  isDeleting = false,
  isMoving = false,
  uploadProgress,
  onUploadProgressUpdate,
  onUploadComplete,
  onItemClick,
  onItemSelect,
  onItemDoubleClick,
  onDelete,
  onMove,
  onRename,
  onDownload,
  onPreview,
  onDragStart,
  onDragEnd,
  onDrop,
}) => {
  const isSelected = selectedItems.has(item.id);
  const [showActions, setShowActions] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleClick = useCallback(() => {
    onItemClick(item);
  }, [item, onItemClick]);

  const handleDoubleClick = useCallback(() => {
    onItemDoubleClick(item);
  }, [item, onItemDoubleClick]);

  const handleSelect = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onItemSelect(item, !isSelected);
  }, [item, isSelected, onItemSelect]);

  const handleAction = useCallback((action: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setShowActions(false);

    switch (action) {
      case 'preview':
        onPreview(item);
        break;
      case 'download':
        onDownload(item);
        break;
      case 'move':
        onMove(item);
        break;
      case 'rename':
        onRename(item);
        break;
      case 'delete':
        onDelete(item);
        break;
    }
  }, [item, onDownload, onMove, onRename, onDelete, onPreview]);

  const handleDragStart = useCallback((e: React.DragEvent) => {
    if (item.isFolder) return; // Don't allow dragging folders
    e.dataTransfer.setData('text/plain', item.objectKey);
    e.dataTransfer.effectAllowed = 'move';
    onDragStart?.(item);
  }, [item, onDragStart]);

  const handleDragEnd = useCallback(() => {
    onDragEnd?.();
  }, [onDragEnd]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (item.isFolder) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setIsDragOver(true);
    }
  }, [item.isFolder]);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    if (item.isFolder) {
      onDrop?.(item);
    }
  }, [item.isFolder, onDrop]);

  const getFileIcon = (item: FileItem) => {
    if (item.isFolder) {
      return <Folder className="w-5 h-5 text-primary" />;
    }

    const iconType = fileBrowserApi.getFileIconType(item);
    
    switch (iconType) {
      case 'pdf':
        return <File className="w-5 h-5 text-red-500" />;
      case 'doc':
      case 'docx':
        return <File className="w-5 h-5 text-blue-600" />;
      case 'xls':
      case 'xlsx':
        return <File className="w-5 h-5 text-green-600" />;
      case 'ppt':
      case 'pptx':
        return <File className="w-5 h-5 text-orange-600" />;
      case 'image':
        return <File className="w-5 h-5 text-purple-500" />;
      case 'video':
        return <File className="w-5 h-5 text-pink-500" />;
      case 'audio':
        return <File className="w-5 h-5 text-indigo-500" />;
      case 'archive':
        return <File className="w-5 h-5 text-yellow-600" />;
      default:
        return <File className="w-5 h-5 text-gray-500" />;
    }
  };

  return (
    <div
      className={`
        flex items-center px-6 py-3 border-b border-border
        hover:bg-muted cursor-pointer transition-colors
        ${isSelected ? 'bg-primary/10' : ''}
        ${isDragOver ? 'bg-primary/20 border-primary/50' : ''}
        ${!item.isFolder ? 'cursor-grab' : ''}
      `}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
      draggable={!item.isFolder}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Selection Checkbox */}
      <div className="flex items-center mr-4">
        <button
          onClick={handleSelect}
          className="flex items-center justify-center w-4 h-4 text-muted-foreground hover:text-foreground"
        >
          {isSelected ? (
            <CheckSquare className="w-4 h-4 text-primary" />
          ) : (
            <Square className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* File Icon */}
      <div className="flex items-center mr-4">
        {getFileIcon(item)}
      </div>

      {/* File Name */}
      <div className="flex-1 min-w-0 mr-6">
        <div className="text-sm font-medium text-foreground truncate">
          {item.name}
        </div>
        {!item.isFolder && (
          <div className="text-xs text-muted-foreground">
            {fileBrowserApi.formatFileSize(item.size)}
          </div>
        )}
      </div>

      {/* File Size */}
      {!item.isFolder && (
        <div className="w-24 text-sm text-muted-foreground text-right mr-6">
          {fileBrowserApi.formatFileSize(item.size)}
        </div>
      )}

      {/* Last Modified */}
      <div className="w-36 text-sm text-muted-foreground text-right mr-6">
        {fileBrowserApi.formatDate(new Date(item.lastModified))}
      </div>

      {/* File Type */}
      <div className="w-24 text-sm text-muted-foreground text-right mr-6">
        {item.isFolder ? 'Folder' : item.contentType.split('/')[1]?.toUpperCase() || 'FILE'}
      </div>

      {/* Progress Pill - Show automatically if file has docId or is being tracked */}
      {!item.isFolder && (item.docId || uploadProgress) && (
        <div className="mr-4">
          {(() => {
            // Use uploadProgress if available, otherwise create from item.docId
            const progress = uploadProgress || (item.docId ? {
              docId: item.docId,
              progress: 0,
              status: 'processing' as const
            } : null);
            
            if (!progress || !progress.docId) return null;
            
            return (
              <FileProgressPillWithPolling
                docId={progress.docId}
                initialProgress={progress.progress}
                initialStatus={progress.status}
                error={progress.error}
                onProgressUpdate={onUploadProgressUpdate || undefined}
                onComplete={onUploadComplete || undefined}
              />
            );
          })()}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center">
        {showActions && !item.isFolder && (
          <div className="flex items-center space-x-1">
            <button
              onClick={(e) => handleAction('preview', e)}
              className="p-1 text-muted-foreground hover:text-blue-600"
              title="Preview"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => handleAction('download', e)}
              className="p-1 text-muted-foreground hover:text-primary"
              title="Download"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => handleAction('move', e)}
              disabled={isMoving}
              className="p-1 text-muted-foreground hover:text-green-600 disabled:opacity-50 disabled:cursor-not-allowed"
              title={isMoving ? "Moving..." : "Move"}
            >
              {isMoving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Move className="w-4 h-4" />}
            </button>
            <button
              onClick={(e) => handleAction('rename', e)}
              className="p-1 text-muted-foreground hover:text-yellow-600"
              title="Rename"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => handleAction('delete', e)}
              disabled={isDeleting}
              className="p-1 text-muted-foreground hover:text-destructive disabled:opacity-50 disabled:cursor-not-allowed"
              title={isDeleting ? "Deleting..." : "Delete"}
            >
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// Grid View Card Component
interface FileItemCardProps {
  item: FileItem;
  selectedItems: Set<string>;
  isDeleting?: boolean;
  isMoving?: boolean;
  uploadProgress?: {
    docId: string;
    progress: number;
    status: 'initializing' | 'processing' | 'completed';
    error?: string;
  };
  onUploadProgressUpdate?: (progress: number, status: 'initializing' | 'processing' | 'completed') => void;
  onUploadComplete?: () => void;
  onItemClick: (item: FileItem) => void;
  onItemSelect: (item: FileItem, selected: boolean) => void;
  onItemDoubleClick: (item: FileItem) => void;
  onDelete: (item: FileItem) => void;
  onMove: (item: FileItem) => void;
  onRename: (item: FileItem) => void;
  onDownload: (item: FileItem) => void;
  onPreview: (item: FileItem) => void;
  onDragStart?: (item: FileItem) => void;
  onDragEnd?: () => void;
  onDrop?: (targetItem: FileItem, draggedItem?: FileItem) => void;
}

const FileItemCard: React.FC<FileItemCardProps> = ({
  item,
  selectedItems,
  isDeleting = false,
  isMoving = false,
  uploadProgress,
  onUploadProgressUpdate,
  onUploadComplete,
  onItemClick,
  onItemSelect,
  onItemDoubleClick,
  onDelete,
  onMove,
  onRename,
  onDownload,
  onPreview,
  onDragStart,
  onDragEnd,
  onDrop,
}) => {
  const [showActions, setShowActions] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const isSelected = selectedItems.has(item.id);

  const handleAction = (action: 'preview' | 'download' | 'move' | 'rename' | 'delete', e: React.MouseEvent) => {
    e.stopPropagation();
    switch (action) {
      case 'preview':
        onPreview(item);
        break;
      case 'download':
        onDownload(item);
        break;
      case 'move':
        onMove(item);
        break;
      case 'rename':
        onRename(item);
        break;
      case 'delete':
        onDelete(item);
        break;
    }
  };

  const handleDragStart = useCallback((e: React.DragEvent) => {
    if (item.isFolder) return; // Don't allow dragging folders
    e.dataTransfer.setData('text/plain', item.objectKey);
    e.dataTransfer.effectAllowed = 'move';
    onDragStart?.(item);
  }, [item, onDragStart]);

  const handleDragEnd = useCallback(() => {
    onDragEnd?.();
  }, [onDragEnd]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (item.isFolder) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setIsDragOver(true);
    }
  }, [item.isFolder]);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    if (item.isFolder) {
      onDrop?.(item);
    }
  }, [item.isFolder, onDrop]);

  return (
    <div
      onClick={() => onItemClick(item)}
      onDoubleClick={() => onItemDoubleClick(item)}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
      className={`
        relative p-4 rounded-lg border transition-all cursor-pointer
        ${isSelected 
          ? 'bg-primary/5 border-primary' 
          : 'bg-background border-border hover:bg-muted/50 hover:border-primary/30'
        }
        ${isDragOver ? 'bg-primary/20 border-primary/50' : ''}
        ${!item.isFolder ? 'cursor-grab' : ''}
      `}
      draggable={!item.isFolder}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Checkbox */}
      <div
        className="absolute top-2 left-2 z-10"
        onClick={(e) => {
          e.stopPropagation();
          onItemSelect(item, !isSelected);
        }}
      >
        {isSelected ? (
          <CheckSquare className="w-4 h-4 text-primary" />
        ) : (
          <Square className="w-4 h-4 text-muted-foreground" />
        )}
      </div>

      {/* Icon */}
      <div className="flex flex-col items-center mb-3">
        {item.isFolder ? (
          <Folder className="w-12 h-12 text-primary mb-2" />
        ) : (
          <File className="w-12 h-12 text-muted-foreground mb-2" />
        )}
        
        {/* File Name */}
        <div className="text-sm font-medium text-foreground text-center truncate w-full px-6">
          {item.name}
        </div>
      </div>

      {/* File Info */}
      {!item.isFolder && (
        <div className="text-xs text-muted-foreground text-center space-y-1">
          <div>{fileBrowserApi.formatFileSize(item.size)}</div>
          <div>{fileBrowserApi.formatDate(new Date(item.lastModified))}</div>
        </div>
      )}

      {/* Progress Pill - Show automatically if file has docId or is being tracked */}
      {!item.isFolder && (item.docId || uploadProgress) && (
        <div className="absolute top-2 right-2 z-10">
          {(() => {
            // Use uploadProgress if available, otherwise create from item.docId
            const progress = uploadProgress || (item.docId ? {
              docId: item.docId,
              progress: 0,
              status: 'processing' as const
            } : null);
            
            if (!progress || !progress.docId) return null;
            
            return (
              <FileProgressPillWithPolling
                docId={progress.docId}
                initialProgress={progress.progress}
                initialStatus={progress.status}
                error={progress.error}
                onProgressUpdate={onUploadProgressUpdate || undefined}
                onComplete={onUploadComplete || undefined}
              />
            );
          })()}
        </div>
      )}

      {/* Actions */}
      {showActions && !item.isFolder && (
        <div className="absolute top-2 right-2 flex items-center space-x-1 bg-background rounded-md shadow-md p-1">
          <button
            onClick={(e) => handleAction('preview', e)}
            className="p-1 text-muted-foreground hover:text-blue-600"
            title="Preview"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => handleAction('download', e)}
            className="p-1 text-muted-foreground hover:text-primary"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => handleAction('move', e)}
            disabled={isMoving}
            className="p-1 text-muted-foreground hover:text-green-600 disabled:opacity-50 disabled:cursor-not-allowed"
            title={isMoving ? "Moving..." : "Move"}
          >
            {isMoving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Move className="w-4 h-4" />}
          </button>
          <button
            onClick={(e) => handleAction('rename', e)}
            className="p-1 text-muted-foreground hover:text-yellow-600"
            title="Rename"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => handleAction('delete', e)}
            disabled={isDeleting}
            className="p-1 text-muted-foreground hover:text-destructive disabled:opacity-50 disabled:cursor-not-allowed"
            title={isDeleting ? "Deleting..." : "Delete"}
          >
            {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          </button>
        </div>
      )}
    </div>
  );
};

const FileList: React.FC<FileListProps> = ({
  items,
  loading,
  deletingFiles = new Set(),
  movingFiles = new Set(),
  viewMode = 'list',
  uploadProgress = {},
  onUploadProgressUpdate,
  onUploadComplete,
  onItemClick,
  onItemSelect,
  onItemDoubleClick,
  selectedItems,
  sortBy,
  sortOrder,
  onSort,
  onDelete,
  onMove,
  onRename,
  onDownload,
  onPreview,
  onDragStart,
  onDragEnd,
  onDrop,
}) => {
  const [listHeight, setListHeight] = useState(600);
  const [draggedItem, setDraggedItem] = useState<FileItem | null>(null);

  const handleDragStart = useCallback((item: FileItem) => {
    setDraggedItem(item);
    onDragStart?.(item);
  }, [onDragStart]);

  const handleDragEnd = useCallback(() => {
    setDraggedItem(null);
    onDragEnd?.();
  }, [onDragEnd]);

  const handleDrop = useCallback((targetItem: FileItem) => {
    if (draggedItem && !draggedItem.isFolder && targetItem.isFolder) {
      console.log(`Moving ${draggedItem.name} to ${targetItem.name}`);
      // Pass both dragged item and target item to parent
      onDrop?.(targetItem, draggedItem);
    }
  }, [draggedItem, onDrop]);

  // Update list height when window resizes
  React.useEffect(() => {
    const updateHeight = () => {
      setListHeight(window.innerHeight - 200); // Adjust based on your layout
    };

    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'size':
          comparison = a.size - b.size;
          break;
        case 'date':
          comparison = new Date(a.lastModified).getTime() - new Date(b.lastModified).getTime();
          break;
        case 'type':
          comparison = a.contentType.localeCompare(b.contentType);
          break;
        default:
          comparison = a.name.localeCompare(b.name);
      }

      // Folders always come first
      if (a.isFolder && !b.isFolder) return -1;
      if (!a.isFolder && b.isFolder) return 1;

      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [items, sortBy, sortOrder]);

  const handleSort = useCallback((field: 'name' | 'size' | 'date' | 'type') => {
    const newOrder = sortBy === field && sortOrder === 'asc' ? 'desc' : 'asc';
    onSort(field, newOrder);
  }, [sortBy, sortOrder, onSort]);

  // Create virtualizer
  const parentRef = React.useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: sortedItems.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 60, // Height of each row
    overscan: 5, // Render 5 extra items outside visible area
  });

  if (loading) {
    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center px-6 py-4 bg-background border-b border-border">
          <div className="flex items-center mr-4">
            <Square className="w-4 h-4 text-muted-foreground" />
          </div>
          <div className="flex-1 min-w-0 mr-6">
            <div className="h-5 w-24 rounded bg-muted animate-pulse"></div>
          </div>
          <div className="w-24 text-sm font-medium text-foreground text-right mr-6">
            <div className="h-5 w-16 rounded bg-muted animate-pulse inline-block"></div>
          </div>
          <div className="w-36 text-sm font-medium text-foreground text-right mr-6">
            <div className="h-5 w-20 rounded bg-muted animate-pulse inline-block"></div>
          </div>
          <div className="w-24 text-sm font-medium text-foreground text-right mr-6">
            <div className="h-5 w-16 rounded bg-muted animate-pulse inline-block"></div>
          </div>
          <div className="w-20" />
        </div>

        {/* Skeleton Items */}
        {(() => {
          const widths = [
            { name: 72, col1: 70, col2: 78, col3: 62 },
            { name: 68, col1: 76, col2: 71, col3: 55 },
            { name: 74, col1: 69, col2: 80, col3: 64 },
            { name: 66, col1: 73, col2: 74, col3: 58 },
            { name: 71, col1: 77, col2: 68, col3: 60 },
            { name: 69, col1: 72, col2: 76, col3: 63 },
            { name: 73, col1: 75, col2: 70, col3: 57 },
            { name: 67, col1: 71, col2: 72, col3: 59 },
          ]
          return (
            <div className="flex-1 overflow-auto px-6 py-4">
              {[...Array(8)].map((_, index) => (
                <div key={index} className="flex items-center py-3 border-b border-border animate-pulse">
                  <div className="w-4 h-4 mr-4 rounded bg-muted"></div>
                  <div className="w-5 h-5 mr-4 rounded bg-muted"></div>
                  <div className="flex-1 flex items-center gap-4 mr-6">
                    <div className="h-5 rounded bg-muted" style={{ width: `${widths[index % widths.length].name}%` }}></div>
                  </div>
                  <div className="w-24 text-right mr-6">
                    <div className="h-4 rounded bg-muted" style={{ width: `${widths[index % widths.length].col1}%` }}></div>
                  </div>
                  <div className="w-36 text-right mr-6">
                    <div className="h-4 rounded bg-muted" style={{ width: `${widths[index % widths.length].col2}%` }}></div>
                  </div>
                  <div className="w-24 text-right mr-6">
                    <div className="h-4 rounded bg-muted" style={{ width: `${widths[index % widths.length].col3}%` }}></div>
                  </div>
                  <div className="w-20">
                    <div className="h-4 rounded bg-muted w-12"></div>
                  </div>
                </div>
              ))}
            </div>
          )
        })()}
      </div>
    );
  }

  if (sortedItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
        <File className="w-16 h-16 mb-4" />
        <p className="text-lg font-medium">No files found</p>
        <p className="text-sm">Upload some files to get started</p>
      </div>
    );
  }

  // Grid View
  if (viewMode === 'grid') {
    return (
      <div className="flex-1 overflow-auto p-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {sortedItems.map((item) => {
            const progress = uploadProgress[item.objectKey];
            return (
            <FileItemCard
              key={item.id}
              item={item}
              selectedItems={selectedItems}
              isDeleting={deletingFiles.has(item.id)}
              isMoving={movingFiles.has(item.id)}
              uploadProgress={progress}
              onUploadProgressUpdate={progress ? (p, s) => onUploadProgressUpdate?.(item.objectKey, p, s) : undefined}
              onUploadComplete={progress ? () => onUploadComplete?.(item.objectKey) : undefined}
              onItemClick={onItemClick}
              onItemSelect={onItemSelect}
              onItemDoubleClick={onItemDoubleClick}
              onDelete={onDelete}
              onMove={onMove}
              onRename={onRename}
              onDownload={onDownload}
              onPreview={onPreview}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDrop={handleDrop}
            />
            );
          })}
        </div>
      </div>
    );
  }

  // List View
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center px-6 py-4 bg-background border-b border-border">
        <div className="flex items-center mr-4">
          <Square className="w-4 h-4 text-muted-foreground" />
        </div>
        <div className="flex items-center mr-4">
          <div className="w-5 h-5" /> {/* Spacer for icon */}
        </div>
        <div className="flex-1 min-w-0 mr-6">
          <button
            onClick={() => handleSort('name')}
            className={`
              text-left text-sm font-medium text-foreground hover:text-primary
              ${sortBy === 'name' ? 'text-primary' : ''}
            `}
          >
            Name {sortBy === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
          </button>
        </div>
        <div className="w-24 text-sm font-medium text-foreground text-right mr-6">
          <button
            onClick={() => handleSort('size')}
            className={`
              hover:text-primary
              ${sortBy === 'size' ? 'text-primary' : ''}
            `}
          >
            Size {sortBy === 'size' && (sortOrder === 'asc' ? '↑' : '↓')}
          </button>
        </div>
        <div className="w-36 text-sm font-medium text-foreground text-right mr-6">
          <button
            onClick={() => handleSort('date')}
            className={`
              hover:text-primary
              ${sortBy === 'date' ? 'text-primary' : ''}
            `}
          >
            Modified {sortBy === 'date' && (sortOrder === 'asc' ? '↑' : '↓')}
          </button>
        </div>
        <div className="w-24 text-sm font-medium text-foreground text-right mr-6">
          <button
            onClick={() => handleSort('type')}
            className={`
              hover:text-primary
              ${sortBy === 'type' ? 'text-primary' : ''}
            `}
          >
            Type {sortBy === 'type' && (sortOrder === 'asc' ? '↑' : '↓')}
          </button>
        </div>
        <div className="w-20" /> {/* Spacer for actions */}
      </div>

      {/* Virtual List */}
      <div className="flex-1">
        <div
          ref={parentRef}
          className="h-full overflow-auto"
          style={{ height: `${listHeight}px` }}
        >
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualizer.getVirtualItems().map((virtualItem) => (
              <div
                key={virtualItem.key}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualItem.size}px`,
                  transform: `translateY(${virtualItem.start}px)`,
                }}
              >
                {(() => {
                  const item = sortedItems[virtualItem.index];
                  const progress = uploadProgress[item.objectKey];
                  return (
                    <FileItemRow
                      item={item}
                      selectedItems={selectedItems}
                      isDeleting={deletingFiles.has(item.id)}
                      isMoving={movingFiles.has(item.id)}
                      uploadProgress={progress}
                      onUploadProgressUpdate={progress ? (p, s) => onUploadProgressUpdate?.(item.objectKey, p, s) : undefined}
                      onUploadComplete={progress ? () => onUploadComplete?.(item.objectKey) : undefined}
                      onItemClick={onItemClick}
                      onItemSelect={onItemSelect}
                      onItemDoubleClick={onItemDoubleClick}
                      onDelete={onDelete}
                      onMove={onMove}
                      onRename={onRename}
                      onDownload={onDownload}
                      onPreview={onPreview}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onDrop={handleDrop}
                    />
                  );
                })()}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FileList;
