'use client';

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useFileBrowser } from '@/features/file-browser/fileBrowserHooks';
import { useIsAuthenticated } from '@/features/auth/hooks';
import { fileBrowserApi } from '@/features/file-browser/fileBrowserApi';
import { FileItem } from '@/features/file-browser/types';
import FileBrowserTree from '@/components/FileBrowser/FileBrowserTree';
import FileList from '@/components/FileBrowser/FileList';
import SearchAndFilters from '@/components/FileBrowser/SearchAndFilters';
import Pagination from '@/components/FileBrowser/Pagination';
import DocumentPreview from '@/components/DocumentPreview';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { documentCalls } from '@/features/documents/calls';
import { storeDocIdMapping, getDocIdMappings, removeDocIdMapping } from '@/shared/utils/docIdStorage';
import ProcessingFilesList from '@/components/ProcessingFilesList';
import { 
  Upload, 
  Download, 
  Trash2, 
  Move, 
  FolderPlus,
  RefreshCw,
  Grid,
  List as ListIcon,
  ArrowLeft,
  Home,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export default function FilesPage() {
  const queryClient = useQueryClient();
  
  // State for upload progress
  const [isUploading, setIsUploading] = useState(false);
  const [deletingFiles, setDeletingFiles] = useState<Set<string>>(new Set());
  const [movingFiles, setMovingFiles] = useState<Set<string>>(new Set());
  // Track upload progress: { objectKey: { docId, progress, status, error? } }
  const [uploadProgress, setUploadProgress] = useState<Record<string, {
    docId: string;
    progress: number;
    status: 'initializing' | 'processing' | 'completed';
    error?: string;
  }>>({});
  // State for delete confirmation dialog
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<FileItem | null>(null);
  const [isDeletingDocument, setIsDeletingDocument] = useState(false);
  const [previewState, setPreviewState] = useState<{
    open: boolean;
    s3Key: string | null;
    s3Url: string | null;
    fileName: string | null;
  }>({
    open: false,
    s3Key: null,
    s3Url: null,
    fileName: null,
  });
  
  // Call all hooks at the top level, before any conditional returns
  const { isAuthenticated, isLoading: authLoading } = useIsAuthenticated();
  const {
    state,
    currentItems,
    treeData,
    breadcrumbs,
    selectedFilesInfo,
    currentPage,
    totalPages,
    totalItems,
    isLoading,
    error,
    setCurrentPath,
    setCurrentPage,
    setExpandedFolders,
    setSelectedFiles,
    setSearchQuery,
    setSearchFilters,
    setViewMode,
    setSortBy,
    selectFile,
    selectAll,
    clearSelection,
    refresh,
    search,
    clearSearch,
    navigateToFolder,
    navigateUp,
    navigateToRoot,
    deleteFile,
    deleteSelectedFiles,
    moveFile,
    moveSelectedFiles,
    renameFile,
    uploadFile,
  } = useFileBrowser();

  // Merge uploaded files (from uploadProgress) with currentItems to show them immediately
  // Also enrich currentItems with docIds from localStorage
  const itemsWithUploads = useMemo(() => {
    const itemsMap = new Map<string, FileItem>();
    const storedMappings = getDocIdMappings();
    
    // Add all current items and enrich with docIds from storage
    currentItems.forEach(item => {
      const enrichedItem = { ...item };
      // If item doesn't have docId but we have it in storage, add it
      if (!enrichedItem.docId && storedMappings[item.objectKey]) {
        enrichedItem.docId = storedMappings[item.objectKey].docId;
      }
      itemsMap.set(item.objectKey, enrichedItem);
    });
    
    // Add files from uploadProgress that aren't in currentItems yet
    Object.entries(uploadProgress).forEach(([objectKey, progress]) => {
      if (!itemsMap.has(objectKey) && progress.docId) {
        // Create a temporary FileItem for the uploaded file
        const pathParts = objectKey.split('/');
        const fileName = pathParts[pathParts.length - 1];
        const folderPath = pathParts.slice(0, -1).join('/') + (pathParts.length > 1 ? '/' : '');
        
        itemsMap.set(objectKey, {
          id: objectKey,
          name: fileName,
          objectKey: objectKey,
          folderPath: folderPath,
          parentPath: folderPath ? folderPath.split('/').slice(0, -2).join('/') + '/' : null,
          isFolder: false,
          size: 0, // Unknown size until file appears in browse
          contentType: 'application/octet-stream',
          lastModified: new Date(),
          status: 'processing',
          docId: progress.docId,
        });
      }
    });
    
    return Array.from(itemsMap.values());
  }, [currentItems, uploadProgress]);

  const openPreview = useCallback((item: FileItem) => {
    setPreviewState({
      open: true,
      s3Key: item.objectKey,
      s3Url: item.downloadUrl ?? null,
      fileName: item.name,
    });
  }, []);

  // All callbacks must be defined before any conditional returns
  const handleItemClick = useCallback((item: FileItem) => {
    if (item.isFolder) {
      navigateToFolder(item.folderPath);
    } else {
      openPreview(item);
    }
  }, [navigateToFolder, openPreview]);

  const handleItemSelect = useCallback((item: any, selected: boolean) => {
    selectFile(item.id, selected);
  }, [selectFile]);

  const handleItemDoubleClick = useCallback((item: FileItem) => {
    if (item.isFolder) {
      navigateToFolder(item.folderPath);
    } else {
      openPreview(item);
    }
  }, [navigateToFolder, openPreview]);

  const handleBulkDelete = useCallback(() => {
    if (selectedFilesInfo.count > 0) {
      if (confirm(`Delete ${selectedFilesInfo.count} selected file(s)?`)) {
        deleteSelectedFiles();
      }
    }
  }, [selectedFilesInfo.count, deleteSelectedFiles]);

  const handleBulkMove = useCallback(() => {
    if (selectedFilesInfo.count > 0) {
      const targetPath = prompt('Enter target folder path:');
      if (targetPath) {
        moveSelectedFiles(targetPath);
      }
    }
  }, [selectedFilesInfo.count, moveSelectedFiles]);

  const handleSelectAll = useCallback(() => {
    selectAll(true);
  }, [selectAll]);

  const handleUploadFile = useCallback(async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = false;
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        setIsUploading(true);
        try {
          // Track upload start
          const tempObjectKey = `${state.currentPath || ''}${file.name}`;
          setUploadProgress(prev => ({
            ...prev,
            [tempObjectKey]: {
              docId: '',
              progress: 0,
              status: 'initializing'
            }
          }));

          const result = await uploadFile(file);
          
          if (!result) {
            setUploadProgress(prev => {
              const newState = { ...prev };
              delete newState[tempObjectKey];
              return newState;
            });
            return;
          }
          
          const docId = (result as any)?.docId;
          const objectKey = result.objectKey || tempObjectKey;
          
          if (docId) {
            // Store docId mapping in localStorage for persistence across navigation
            storeDocIdMapping(objectKey, docId);
            
            // Update with actual objectKey and docId
            setUploadProgress(prev => {
              const newState = { ...prev };
              // Remove temp key if different
              if (tempObjectKey !== objectKey && newState[tempObjectKey]) {
                delete newState[tempObjectKey];
              }
              // Add/update with actual objectKey
              return {
                ...newState,
                [objectKey]: {
                  docId: docId,
                  progress: 20, // S3 upload complete
                  status: 'processing'
                }
              };
            });
          } else {
            // If no docId, remove from tracking
            setUploadProgress(prev => {
              const newState = { ...prev };
              delete newState[tempObjectKey];
              if (objectKey !== tempObjectKey) {
                delete newState[objectKey];
              }
              return newState;
            });
          }
        } catch (error) {
          console.error('Failed to upload file:', error);
          const tempObjectKey = `${state.currentPath || ''}${file.name}`;
          setUploadProgress(prev => ({
            ...prev,
            [tempObjectKey]: {
              docId: '',
              progress: 0,
              status: 'processing',
              error: error instanceof Error ? error.message : 'Upload failed'
            }
          }));
        } finally {
          setIsUploading(false);
        }
      }
    };
    input.click();
  }, [uploadFile, state.currentPath]);

  // Automatically start polling for files with docId
  // This matches files from browse API with stored docId mappings
  useEffect(() => {
    const storedMappings = getDocIdMappings();
    console.log('🔍 Checking for files with docIds:', {
      itemsCount: itemsWithUploads.length,
      storedMappingsCount: Object.keys(storedMappings).length,
      storedMappings
    });
    
    itemsWithUploads.forEach((item) => {
      if (!item.isFolder && !uploadProgress[item.objectKey]) {
        // Check if file has docId in metadata OR in stored mappings
        const docId = item.docId || storedMappings[item.objectKey]?.docId;
        
        if (docId) {
          console.log('✅ Found file with docId, starting tracking:', {
            fileName: item.name,
            objectKey: item.objectKey,
            docId: docId,
            source: item.docId ? 'metadata' : 'localStorage'
          });
          
          // If docId came from stored mapping, also update the item
          if (!item.docId && storedMappings[item.objectKey]) {
            (item as any).docId = docId;
          }
          
          // Start tracking
          setUploadProgress(prev => ({
            ...prev,
            [item.objectKey]: {
              docId: docId,
              progress: 0,
              status: 'processing'
            }
          }));
        }
      }
    });
  }, [itemsWithUploads, uploadProgress]);

  // Handle document deletion confirmation
  const handleConfirmDelete = useCallback(async () => {
    if (!fileToDelete) return;

    const item = fileToDelete;
    setIsDeletingDocument(true);
    setDeletingFiles(prev => new Set(prev).add(item.id));

    try {
      // For files (not folders), use the new document delete API
      if (!item.isFolder) {
        const deleteRequest: { docId?: string; objectKey?: string } = {};
        
        // Use docId if available, otherwise use objectKey
        if (item.docId) {
          deleteRequest.docId = item.docId;
        }
        if (item.objectKey) {
          deleteRequest.objectKey = item.objectKey;
        }

        // At least one must be present
        if (!deleteRequest.docId && !deleteRequest.objectKey) {
          throw new Error('Cannot delete: file has no docId or objectKey');
        }

        const deleteResponse = await documentCalls.deleteDocument(deleteRequest);
        
        // Only invalidate queries if deletion was successful
        if (deleteResponse.success) {
          // Invalidate queries to refresh the file list
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['files'], refetchType: 'active' }),
            queryClient.invalidateQueries({ queryKey: ['browse'], refetchType: 'active' }),
            queryClient.invalidateQueries({ queryKey: ['folder-structure'], refetchType: 'active' }),
            queryClient.invalidateQueries({ queryKey: ['search'], refetchType: 'active' }),
          ]);
        } else {
          throw new Error(deleteResponse.message || 'Failed to delete document');
        }
      } else {
        // For folders, use the existing file browser delete (which already invalidates queries)
        const key = item.folderPath || item.objectKey;
        const normalizedKey = !key.endsWith('/') ? key + '/' : key;
        await deleteFile(normalizedKey);
      }

      // Remove from upload progress if tracking
      if (item.objectKey && uploadProgress[item.objectKey]) {
        setUploadProgress(prev => {
          const newState = { ...prev };
          delete newState[item.objectKey];
          return newState;
        });
      }
    } catch (error) {
      console.error('Failed to delete file:', error);
      alert(error instanceof Error ? error.message : 'Failed to delete file');
    } finally {
      setIsDeletingDocument(false);
      setDeletingFiles(prev => {
        const newSet = new Set(prev);
        newSet.delete(item.id);
        return newSet;
      });
      setFileToDelete(null);
      setDeleteConfirmOpen(false);
    }
  }, [fileToDelete, deleteFile, uploadProgress, queryClient]);


  const [draggedItem, setDraggedItem] = useState<FileItem | null>(null);

  const handleDragStart = useCallback((item: FileItem) => {
    console.log('Drag started:', item.name);
    setDraggedItem(item);
  }, []);

  const handleDragEnd = useCallback(() => {
    console.log('Drag ended');
    setDraggedItem(null);
  }, []);

  const handleDrop = useCallback(async (targetItem: FileItem, draggedItem?: FileItem) => {
    console.log('Dropped on:', targetItem.name);
    
    // Handle drag and drop move without prompt
    if (draggedItem && !draggedItem.isFolder && targetItem.isFolder) {
      const targetPath = targetItem.folderPath || targetItem.objectKey + '/';
      const fileName = draggedItem.objectKey.split('/').pop() || '';
      const newKey = `${targetPath}${fileName}`;
      
      console.log(`Drag drop moving ${draggedItem.name} to ${targetPath}`);
      setMovingFiles(prev => new Set(prev).add(draggedItem.id));
      try {
        await moveFile(draggedItem.objectKey, newKey);
        // File move mutation already invalidates queries
        // No need to call refresh() as the invalidated queries will refetch automatically
      } catch (error) {
        console.error('Failed to move file:', error);
      } finally {
        setMovingFiles(prev => {
          const newSet = new Set(prev);
          newSet.delete(draggedItem.id);
          return newSet;
        });
      }
    }
  }, [moveFile]);

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-foreground mb-4">Authentication Required</h2>
          <p className="text-muted-foreground mb-6">Please log in to access the file browser.</p>
          <button
            onClick={() => window.location.href = '/'}
            className="px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="bg-background border-b border-border px-8 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-2">
              {state.currentPath && (
                <button
                  onClick={navigateUp}
                  className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                  title="Go to parent folder"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              
              <button
                onClick={() => window.location.href = '/dashboard'}
                className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                title="Back to Dashboard"
              >
                <Home className="w-5 h-5" />
              </button>
            </div>
            <h1 className="text-2xl font-bold text-foreground">
              Files
            </h1>
            
            {/* Breadcrumb */}
            <nav className="flex items-center space-x-2 text-sm">
              {breadcrumbs.map((crumb, index) => (
                <React.Fragment key={crumb.path}>
                  {index > 0 && <span className="text-muted-foreground">/</span>}
                  <button
                    onClick={() => navigateToFolder(crumb.path)}
                    disabled={!crumb.isClickable}
                    className={`
                      ${crumb.isClickable 
                        ? 'text-primary hover:text-primary/80' 
                        : 'text-muted-foreground cursor-default'
                      }
                    `}
                  >
                    {crumb.name || 'Root'}
                  </button>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center space-x-4">
            {/* Search and Filters */}
            <SearchAndFilters
              searchQuery={state.searchQuery}
              onSearchChange={setSearchQuery}
              onSearch={search}
              filters={state.searchFilters}
              onFiltersChange={setSearchFilters}
              loading={isLoading}
            />

            {/* View Mode */}
            <div className="flex items-center border border-border rounded-lg">
              <button
                onClick={() => setViewMode('list')}
                className={`
                  p-2 rounded-l-lg transition-colors
                  ${state.viewMode === 'list' 
                    ? 'bg-primary text-primary-foreground' 
                    : 'bg-background text-muted-foreground hover:bg-muted'
                  }
                `}
              >
                <ListIcon className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`
                  p-2 rounded-r-lg border-l border-border transition-colors
                  ${state.viewMode === 'grid' 
                    ? 'bg-primary text-primary-foreground' 
                    : 'bg-background text-muted-foreground hover:bg-muted'
                  }
                `}
              >
                <Grid className="w-4 h-4" />
              </button>
            </div>

            {/* Actions */}
            <button
              onClick={handleUploadFile}
              disabled={isUploading || !state.currentPath}
              className="flex items-center gap-2 px-3 py-2 text-sm bg-background text-foreground border border-border rounded-md hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              title={!state.currentPath ? "Upload not allowed in root folder" : "Upload File"}
            >
              {isUploading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Upload
                </>
              )}
            </button>

            <button
              onClick={refresh}
              className="p-2 text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              onClick={() => navigateToRoot()}
              className="p-2 text-muted-foreground hover:text-foreground"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        {selectedFilesInfo.count > 0 && (
          <div className="mt-6 flex items-center justify-between bg-primary/10 rounded-lg p-4">
            <div className="flex items-center space-x-4">
              <span className="text-sm font-medium text-primary">
                {selectedFilesInfo.count} file{selectedFilesInfo.count !== 1 ? 's' : ''} selected
              </span>
              <span className="text-xs text-primary/70">
                {fileBrowserApi.formatFileSize(selectedFilesInfo.totalSize)}
              </span>
            </div>
            
            <div className="flex items-center space-x-2">
              <button
                onClick={handleBulkMove}
                className="flex items-center space-x-1 px-3 py-1.5 text-sm bg-background text-foreground border border-border rounded-md hover:bg-muted"
              >
                <Move className="w-4 h-4" />
                <span>Move</span>
              </button>
              
              <button
                onClick={handleBulkDelete}
                className="flex items-center space-x-1 px-3 py-1.5 text-sm bg-destructive/10 text-destructive border border-destructive/20 rounded-md hover:bg-destructive/20"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
              
              <button
                onClick={clearSelection}
                className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar - Folder Tree */}
        <div className="w-80 flex-shrink-0 sticky top-0 h-screen overflow-y-auto">
          <FileBrowserTree
            folders={treeData}
            expandedFolders={state.expandedFolders}
            onFolderClick={navigateToFolder}
            onFolderExpand={(path, expanded) => {
              const newExpanded = new Set(state.expandedFolders);
              if (expanded) {
                newExpanded.add(path);
              } else {
                newExpanded.delete(path);
              }
              setExpandedFolders(newExpanded);
            }}
            loading={isLoading}
            currentPath={state.currentPath}
          />
        </div>

        {/* Main Area - File List */}
        <div className="flex-1 flex flex-col bg-background">
          {error && (
            <div className="bg-destructive/10 border-b border-destructive/20 px-6 py-3">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {/* Processing Files Section */}
          <ProcessingFilesList
            uploadProgress={uploadProgress}
            onFileClick={(objectKey) => {
              // Navigate to the file's folder if possible
              const pathParts = objectKey.split('/');
              if (pathParts.length > 1) {
                const folderPath = pathParts.slice(0, -1).join('/') + '/';
                navigateToFolder(folderPath);
              }
            }}
            onComplete={(objectKey) => {
              // Remove from uploadProgress state if exists
              setUploadProgress(prev => {
                const newState = { ...prev };
                delete newState[objectKey];
                return newState;
              });
            }}
          />

          {/* Item count display with inline pagination */}
          {!state.searchQuery && totalItems > 0 && (
            <div className="px-6 py-3 border-b border-border bg-background flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {((currentPage - 1) * 50) + 1}-{Math.min(currentPage * 50, totalItems)} of {totalItems} items
              </p>
              
              {/* Inline Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className={`
                      flex items-center gap-1 px-3 py-1.5 text-sm rounded-md transition-colors
                      ${currentPage === 1
                        ? 'text-muted-foreground cursor-not-allowed opacity-50'
                        : 'text-foreground hover:bg-muted'
                      }
                    `}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>

                  <span className="text-sm text-muted-foreground px-2">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    onClick={() => setCurrentPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className={`
                      flex items-center gap-1 px-3 py-1.5 text-sm rounded-md transition-colors
                      ${currentPage === totalPages
                        ? 'text-muted-foreground cursor-not-allowed opacity-50'
                        : 'text-foreground hover:bg-muted'
                      }
                    `}
                    aria-label="Next page"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          <FileList
            items={itemsWithUploads}
            loading={isLoading}
            deletingFiles={deletingFiles}
            movingFiles={movingFiles}
            viewMode={state.viewMode}
            uploadProgress={uploadProgress}
            onUploadProgressUpdate={(objectKey, progress, status) => {
              console.log('📈 Progress update received:', { objectKey, progress, status });
              setUploadProgress(prev => ({
                ...prev,
                [objectKey]: {
                  ...prev[objectKey],
                  progress,
                  status
                }
              }));
            }}
            onUploadComplete={(objectKey) => {
              // Remove from progress tracking and localStorage after completion
              setTimeout(() => {
                setUploadProgress(prev => {
                  const newState = { ...prev };
                  delete newState[objectKey];
                  return newState;
                });
                // Remove from persistent storage
                removeDocIdMapping(objectKey);
              }, 2000);
            }}
            onItemClick={handleItemClick}
            onItemSelect={handleItemSelect}
            onItemDoubleClick={handleItemDoubleClick}
            selectedItems={state.selectedFiles}
            sortBy={state.sortBy}
            sortOrder={state.sortOrder}
            onSort={setSortBy}
            onPreview={openPreview}
            onDelete={(item) => {
              // Show confirmation dialog
              setFileToDelete(item);
              setDeleteConfirmOpen(true);
            }}
            onMove={async (item) => {
              const targetPath = prompt('Enter target folder path:');
              if (targetPath) {
                setMovingFiles(prev => new Set(prev).add(item.id));
                try {
                  await moveFile(item.objectKey, targetPath);
                  // File will be moved in UI via query invalidation
                } catch (error) {
                  console.error('Failed to move file:', error);
                } finally {
                  setMovingFiles(prev => {
                    const newSet = new Set(prev);
                    newSet.delete(item.id);
                    return newSet;
                  });
                }
              }
            }}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDrop={handleDrop}
            onRename={async (item) => {
              const newName = prompt('Enter new name:', item.name);
              if (newName && newName !== item.name) {
                try {
                  await renameFile(item.objectKey, newName);
                  // File rename mutation already invalidates queries
                  // No need to call refresh() as the invalidated queries will refetch automatically
                } catch (error) {
                  console.error('Failed to rename file:', error);
                }
              }
            }}
            onDownload={(item) => {
              if (item.downloadUrl) {
                window.open(item.downloadUrl, '_blank');
              }
            }}
          />
        </div>
      </div>

      {/* Document Preview Modal */}
      <DocumentPreview
        open={previewState.open}
        onOpenChange={(open) => setPreviewState((prev) => ({ ...prev, open }))}
        s3Key={previewState.s3Key ?? undefined}
        s3Url={previewState.s3Url ?? undefined}
        fileName={previewState.fileName ?? undefined}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={deleteConfirmOpen}
        onClose={() => {
          setDeleteConfirmOpen(false);
          setFileToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Delete Document"
        description={
          fileToDelete
            ? `Are you sure you want to delete "${fileToDelete.name}"? This will permanently delete the document it. This action cannot be undone.`
            : 'Are you sure you want to delete this document?'
        }
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        isLoading={isDeletingDocument}
      />
    </div>
  );
}
