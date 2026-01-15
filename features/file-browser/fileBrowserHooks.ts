import { useState, useCallback, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileItem, FolderStructure, BrowseResult, SearchResult, SearchFilters, FileBrowserState, StorageStats } from './types';
import { fileBrowserApi } from './fileBrowserApi';

const QUERY_KEYS = {
  browse: (prefix: string, cursor?: string) => ['files', 'browse', prefix, cursor],
  tree: (prefix: string, maxDepth: number) => ['files', 'tree', prefix, maxDepth],
  search: (query: string, filters: SearchFilters) => ['files', 'search', query, filters],
  metadata: (objectKey: string) => ['files', 'metadata', objectKey],
};

export function useFileBrowser() {
  const [state, setState] = useState<FileBrowserState>({
    currentPath: '',
    currentPage: 1,
    expandedFolders: new Set(),
    selectedFiles: new Set(),
    loading: false,
    error: null,
    searchQuery: '',
    searchFilters: {},
    viewMode: 'list',
    sortBy: 'name',
    sortOrder: 'asc',
  });

  const queryClient = useQueryClient();

  // Browse files query
  const {
    data: browseData,
    isLoading: browseLoading,
    error: browseError,
    refetch: refetchBrowse,
  } = useQuery({
    queryKey: QUERY_KEYS.browse(state.currentPath, state.currentPage > 1 ? String(state.currentPage - 1) : undefined),
    queryFn: () => fileBrowserApi.browseFiles(
      state.currentPath,
      state.currentPage > 1 ? String(state.currentPage - 1) : undefined,
      50
    ),
    enabled: !state.searchQuery,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Folder tree query
  const {
    data: treeData,
    isLoading: treeLoading,
    error: treeError,
  } = useQuery({
    queryKey: QUERY_KEYS.tree('', 3),
    queryFn: () => fileBrowserApi.getFolderTree('', 3),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Search query
  const {
    data: searchData,
    isLoading: searchLoading,
    error: searchError,
    refetch: refetchSearch,
  } = useQuery({
    queryKey: QUERY_KEYS.search(state.searchQuery, state.searchFilters),
    queryFn: () => fileBrowserApi.searchFiles(state.searchQuery, state.searchFilters),
    enabled: !!state.searchQuery,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  // Storage stats query - disabled as not used  
  const statsData: StorageStats | undefined = undefined;
  const statsLoading = false;

  // Mutations
  const deleteFileMutation = useMutation({
    mutationFn: (objectKey: string) => fileBrowserApi.deleteFile(objectKey),
    onSuccess: async () => {
      // Invalidate and refetch all queries related to files
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['files'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['browse'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['folder-structure'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['search'], refetchType: 'active' }),
      ]);
    },
  });

  const moveFileMutation = useMutation({
    mutationFn: ({ oldKey, newKey }: { oldKey: string; newKey: string }) =>
      fileBrowserApi.moveFile(oldKey, newKey),
    onSuccess: async () => {
      // Invalidate and refetch all queries related to files
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['files'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['browse'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['folder-structure'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['search'], refetchType: 'active' }),
      ]);
    },
  });

  const renameFileMutation = useMutation({
    mutationFn: ({ objectKey, newName }: { objectKey: string; newName: string }) =>
      fileBrowserApi.renameFile(objectKey, newName),
    onSuccess: async () => {
      // Invalidate and refetch all queries related to files
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['files'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['browse'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['folder-structure'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['search'], refetchType: 'active' }),
      ]);
    },
  });

  const uploadFileMutation = useMutation({
    mutationFn: ({ file, folderPath, onProgress }: { file: File; folderPath: string; onProgress?: (progress: number) => void }) =>
      fileBrowserApi.uploadFileToFolder(file, folderPath, onProgress),
    onSuccess: async () => {
      // Force refetch (not just invalidate) to get the newly uploaded file immediately
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['files'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['browse'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['folder-structure'], refetchType: 'active' }),
        queryClient.invalidateQueries({ queryKey: ['search'], refetchType: 'active' }),
        // Force refetch the browse query to get the new file immediately
        queryClient.refetchQueries({ queryKey: ['files', 'browse'], type: 'active' }),
      ]);
    },
  });

  // Computed values
  const currentItems = useMemo(() => {
    let items: FileItem[] = [];
    
    if (state.searchQuery) {
      items = searchData?.results || [];
    } else {
      items = browseData?.items || [];
    }
    
    // Sort items: folders first, then files, both sorted by upload date (newest first)
    const sortedItems = [...items].sort((a, b) => {
      // First, separate folders and files
      if (a.isFolder && !b.isFolder) return -1; // Folders come first
      if (!a.isFolder && b.isFolder) return 1; // Files come after
      
      // Within the same type (both folders or both files), sort by lastModified (newest first)
      const dateA = new Date(a.lastModified).getTime();
      const dateB = new Date(b.lastModified).getTime();
      return dateB - dateA; // Descending order (newest first)
    });
    
    return sortedItems;
  }, [state.searchQuery, searchData, browseData]);

  const totalPages = useMemo(() => {
    const totalCount = browseData?.totalCount || 0;
    return Math.ceil(totalCount / 50);
  }, [browseData?.totalCount]);

  const totalItems = browseData?.totalCount || 0;

  const isLoading = browseLoading || searchLoading || state.loading;
  
  // Convert error objects to strings for React rendering
  const error = useMemo(() => {
    const err = browseError || searchError || state.error;
    if (!err) return null;
    if (typeof err === 'string') return err;
    if (err instanceof Error) return err.message;
    if (typeof err === 'object' && 'message' in err) return String((err as any).message);
    return 'An error occurred';
  }, [browseError, searchError, state.error]);

  // Actions
  const setCurrentPath = useCallback((path: string) => {
    setState(prev => ({ ...prev, currentPath: path, currentPage: 1, selectedFiles: new Set() }));
  }, []);

  const setCurrentPage = useCallback((page: number) => {
    setState(prev => ({ ...prev, currentPage: page, selectedFiles: new Set() }));
  }, []);

  const setExpandedFolders = useCallback((folders: Set<string>) => {
    setState(prev => ({ ...prev, expandedFolders: folders }));
  }, []);

  const setSelectedFiles = useCallback((files: Set<string>) => {
    setState(prev => ({ ...prev, selectedFiles: files }));
  }, []);

  const setLoading = useCallback((loading: boolean) => {
    setState(prev => ({ ...prev, loading }));
  }, []);

  const setError = useCallback((error: string | null) => {
    setState(prev => ({ ...prev, error }));
  }, []);

  const setSearchQuery = useCallback((query: string) => {
    setState(prev => ({ ...prev, searchQuery: query, selectedFiles: new Set() }));
  }, []);

  const setSearchFilters = useCallback((filters: SearchFilters) => {
    setState(prev => ({ ...prev, searchFilters: filters, selectedFiles: new Set() }));
  }, []);

  const setViewMode = useCallback((mode: 'list' | 'grid') => {
    setState(prev => ({ ...prev, viewMode: mode }));
  }, []);

  const setSortBy = useCallback((field: 'name' | 'size' | 'date' | 'type', order: 'asc' | 'desc') => {
    setState(prev => ({ ...prev, sortBy: field, sortOrder: order }));
  }, []);

  const toggleFolder = useCallback((path: string) => {
    setState(prev => {
      const newExpanded = new Set(prev.expandedFolders);
      if (newExpanded.has(path)) {
        newExpanded.delete(path);
      } else {
        newExpanded.add(path);
      }
      return { ...prev, expandedFolders: newExpanded };
    });
  }, []);

  const selectFile = useCallback((fileId: string, selected: boolean) => {
    setState(prev => {
      const newSelected = new Set(prev.selectedFiles);
      if (selected) {
        newSelected.add(fileId);
      } else {
        newSelected.delete(fileId);
      }
      return { ...prev, selectedFiles: newSelected };
    });
  }, []);

  const selectAll = useCallback((selected: boolean) => {
    setState(prev => ({
      ...prev,
      selectedFiles: selected ? new Set(currentItems.map(item => item.id)) : new Set(),
    }));
  }, [currentItems]);

  const clearSelection = useCallback(() => {
    setState(prev => ({ ...prev, selectedFiles: new Set() }));
  }, []);

  const refresh = useCallback(() => {
    if (state.searchQuery) {
      refetchSearch();
    } else {
      refetchBrowse();
    }
  }, [state.searchQuery, refetchSearch, refetchBrowse]);

  const search = useCallback((query: string, filters: SearchFilters) => {
    setState(prev => ({
      ...prev,
      searchQuery: query,
      searchFilters: filters,
      selectedFiles: new Set(),
    }));
  }, []);

  const clearSearch = useCallback(() => {
    setState(prev => ({
      ...prev,
      searchQuery: '',
      searchFilters: {},
      selectedFiles: new Set(),
    }));
  }, []);

  const navigateToFolder = useCallback((folderPath: string) => {
    setCurrentPath(folderPath);
    clearSearch();
  }, [setCurrentPath, clearSearch]);

  const navigateUp = useCallback(() => {
    if (state.currentPath) {
      const pathParts = state.currentPath.split('/').filter(Boolean);
      pathParts.pop();
      const newPath = pathParts.join('/') + (pathParts.length > 0 ? '/' : '');
      setCurrentPath(newPath);
    }
  }, [state.currentPath, setCurrentPath]);

  const navigateToRoot = useCallback(() => {
    setCurrentPath('');
  }, [setCurrentPath]);

  // File operations
  const deleteFile = useCallback(async (objectKey: string) => {
    try {
      await deleteFileMutation.mutateAsync(objectKey);
      clearSelection();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to delete file');
    }
  }, [deleteFileMutation, clearSelection, setError]);

  const deleteSelectedFiles = useCallback(async () => {
    const selectedItems = currentItems.filter(item => state.selectedFiles.has(item.id));
    const objectKeys = selectedItems.map(item => item.objectKey);
    
    try {
      await Promise.all(objectKeys.map(key => deleteFileMutation.mutateAsync(key)));
      clearSelection();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to delete files');
    }
  }, [currentItems, state.selectedFiles, deleteFileMutation, clearSelection, setError]);

  const moveFile = useCallback(async (objectKey: string, targetPath: string) => {
    try {
      const fileName = objectKey.split('/').pop() || '';
      const newKey = `${targetPath}${fileName}`;
      await moveFileMutation.mutateAsync({ oldKey: objectKey, newKey });
      clearSelection();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to move file');
    }
  }, [moveFileMutation, clearSelection, setError]);

  const moveSelectedFiles = useCallback(async (targetPath: string) => {
    const selectedItems = currentItems.filter(item => state.selectedFiles.has(item.id));
    
    try {
      await Promise.all(
        selectedItems.map(item => {
          const fileName = item.objectKey.split('/').pop() || '';
          const newKey = `${targetPath}${fileName}`;
          return moveFileMutation.mutateAsync({ oldKey: item.objectKey, newKey });
        })
      );
      clearSelection();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to move files');
    }
  }, [currentItems, state.selectedFiles, moveFileMutation, clearSelection, setError]);

  const renameFile = useCallback(async (objectKey: string, newName: string) => {
    try {
      await renameFileMutation.mutateAsync({ objectKey, newName });
      clearSelection();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to rename file');
    }
  }, [renameFileMutation, clearSelection, setError]);

  const uploadFile = useCallback(async (file: File, onProgress?: (progress: number) => void): Promise<FileItem | undefined> => {
    try {
      const result = await uploadFileMutation.mutateAsync({ 
        file, 
        folderPath: state.currentPath || '', 
        onProgress 
      });
      return result;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to upload file');
      throw error;
    }
  }, [uploadFileMutation, state.currentPath, setError]);

  // Breadcrumb navigation
  const breadcrumbs = useMemo(() => {
    if (!state.currentPath) return [{ name: 'Root', path: '', isClickable: false }];
    
    const parts = state.currentPath.split('/').filter(Boolean);
    const breadcrumbs = [{ name: 'Root', path: '', isClickable: true }];
    
    let currentPath = '';
    for (const part of parts) {
      currentPath += part + '/';
      breadcrumbs.push({
        name: part,
        path: currentPath,
        isClickable: true,
      });
    }
    
    return breadcrumbs;
  }, [state.currentPath]);

  // Selected files info
  const selectedFilesInfo = useMemo(() => {
    const selectedItems = currentItems.filter(item => state.selectedFiles.has(item.id));
    const totalSize = selectedItems.reduce((sum, item) => sum + item.size, 0);
    
    return {
      count: selectedItems.length,
      totalSize,
      items: selectedItems,
    };
  }, [currentItems, state.selectedFiles]);

  return {
    // State
    state,
    currentItems,
    treeData: treeData || [],
    statsData,
    breadcrumbs,
    selectedFilesInfo,
    
    // Pagination
    currentPage: state.currentPage,
    totalPages,
    totalItems,
    
    // Loading states
    isLoading,
    isTreeLoading: treeLoading,
    isSearchLoading: searchLoading,
    isStatsLoading: statsLoading,
    
    // Errors
    error,
    treeError,
    searchError,
    
    // Actions
    setCurrentPath,
    setCurrentPage,
    setExpandedFolders,
    setSelectedFiles,
    setLoading,
    setError,
    setSearchQuery,
    setSearchFilters,
    setViewMode,
    setSortBy,
    toggleFolder,
    selectFile,
    selectAll,
    clearSelection,
    refresh,
    search,
    clearSearch,
    navigateToFolder,
    navigateUp,
    navigateToRoot,
    
    // File operations
    deleteFile,
    deleteSelectedFiles,
    moveFile,
    moveSelectedFiles,
    renameFile,
    uploadFile,
    
    // Mutations
    deleteFileMutation,
    moveFileMutation,
    renameFileMutation,
    uploadFileMutation,
  };
}

export function useFileUpload() {
  const [uploads, setUploads] = useState<Map<string, { progress: number; status: string; error?: string }>>(new Map());
  
  const uploadFile = useCallback(async (
    file: File,
    folderPath: string = '',
    onProgress?: (progress: number) => void
  ) => {
    const uploadId = `${file.name}-${Date.now()}`;
    
    try {
      setUploads(prev => new Map(prev).set(uploadId, { progress: 0, status: 'uploading' }));
      
      const result = await fileBrowserApi.uploadFile(file, folderPath, (progress) => {
        setUploads(prev => new Map(prev).set(uploadId, { progress, status: 'uploading' }));
        onProgress?.(progress);
      });
      
      setUploads(prev => new Map(prev).set(uploadId, { progress: 100, status: 'completed' }));
      return result;
    } catch (error) {
      setUploads(prev => new Map(prev).set(uploadId, { 
        progress: 0, 
        status: 'error', 
        error: error instanceof Error ? error.message : 'Upload failed' 
      }));
      throw error;
    }
  }, []);
  
  const clearUpload = useCallback((uploadId: string) => {
    setUploads(prev => {
      const newMap = new Map(prev);
      newMap.delete(uploadId);
      return newMap;
    });
  }, []);
  
  const clearAllUploads = useCallback(() => {
    setUploads(new Map());
  }, []);
  
  return {
    uploads: Array.from(uploads.entries()).map(([id, data]) => ({ id, ...data })),
    uploadFile,
    clearUpload,
    clearAllUploads,
  };
}
