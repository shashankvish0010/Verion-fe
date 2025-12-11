'use client';

import React, { useState, useCallback } from 'react';
import { useFileBrowser } from '@/features/file-browser/fileBrowserHooks';
import { useIsAuthenticated } from '@/features/auth/hooks';
import { fileBrowserApi } from '@/features/file-browser/fileBrowserApi';
import { FileItem } from '@/features/file-browser/types';
import FileBrowserTree from '@/components/FileBrowser/FileBrowserTree';
import FileList from '@/components/FileBrowser/FileList';
import SearchAndFilters from '@/components/FileBrowser/SearchAndFilters';
import Pagination from '@/components/FileBrowser/Pagination';
import DocumentPreview from '@/components/DocumentPreview';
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
  // State for upload progress
  const [isUploading, setIsUploading] = useState(false);
  const [deletingFiles, setDeletingFiles] = useState<Set<string>>(new Set());
  const [movingFiles, setMovingFiles] = useState<Set<string>>(new Set());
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
          await uploadFile(file);
          // File upload mutation already invalidates queries
          // No need to call refresh() as the invalidated queries will refetch automatically
        } catch (error) {
          console.error('Failed to upload file:', error);
        } finally {
          setIsUploading(false);
        }
      }
    };
    input.click();
  }, [uploadFile]);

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
            items={currentItems}
            loading={isLoading}
            deletingFiles={deletingFiles}
            movingFiles={movingFiles}
            viewMode={state.viewMode}
            onItemClick={handleItemClick}
            onItemSelect={handleItemSelect}
            onItemDoubleClick={handleItemDoubleClick}
            selectedItems={state.selectedFiles}
            sortBy={state.sortBy}
            sortOrder={state.sortOrder}
            onSort={setSortBy}
            onPreview={openPreview}
            onDelete={async (item) => {
              const key = item.isFolder ? (item.folderPath || item.objectKey) : item.objectKey;
              const normalizedKey = item.isFolder && !key.endsWith('/') ? key + '/' : key;
              
              setDeletingFiles(prev => new Set(prev).add(item.id));
              try {
                await deleteFile(normalizedKey);
                // File will be removed from UI via query invalidation
              } catch (error) {
                console.error('Failed to delete file:', error);
              } finally {
                setDeletingFiles(prev => {
                  const newSet = new Set(prev);
                  newSet.delete(item.id);
                  return newSet;
                });
              }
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
    </div>
  );
}
