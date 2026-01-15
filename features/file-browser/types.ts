export interface FileItem {
  id: string;
  name: string;
  isFolder: boolean;
  size: number;
  lastModified: Date;
  contentType: string;
  folderPath: string;
  parentPath: string | null;
  objectKey: string;
  status: string;
  downloadUrl?: string;
  docId?: string; // Document ID for progress tracking
}

export interface FolderStructure {
  name: string;
  path: string;
  isFolder: boolean;
  children?: FolderStructure[];
  fileCount?: number;
  lastModified?: Date;
}

export interface BrowseResult {
  items: FileItem[];
  nextCursor?: string;
  hasMore: boolean;
  totalCount: number;
}

export interface SearchFilters {
  contentType?: string;
  dateFrom?: Date;
  dateTo?: Date;
  sizeMin?: number;
  sizeMax?: number;
  folderPath?: string;
}

export interface SearchResult {
  results: FileItem[];
  total: number;
  query: string;
  filters: SearchFilters;
}

export interface StorageStats {
  totalFiles: number;
  totalSize: number;
  byFolder: { [folderPath: string]: { count: number; size: number } };
}

export interface FileBrowserState {
  currentPath: string;
  currentPage: number;
  expandedFolders: Set<string>;
  selectedFiles: Set<string>;
  loading: boolean;
  error: string | null;
  searchQuery: string;
  searchFilters: SearchFilters;
  viewMode: 'list' | 'grid';
  sortBy: 'name' | 'size' | 'date' | 'type';
  sortOrder: 'asc' | 'desc';
}

export interface FileAction {
  type: 'download' | 'delete' | 'move' | 'rename' | 'copy';
  fileIds: string[];
  targetPath?: string;
  newName?: string;
}

export interface FileUpload {
  file: File;
  folderPath: string;
  progress: number;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  error?: string;
}

export interface FileBrowserConfig {
  maxFileSize: number;
  allowedFileTypes: string[];
  maxUploadFiles: number;
  enableDragDrop: boolean;
  enableBulkOperations: boolean;
  enableSearch: boolean;
  enableFilters: boolean;
  enableSorting: boolean;
  enableViewModes: boolean;
}

export type FileIconType = 
  | 'pdf'
  | 'doc'
  | 'docx'
  | 'xls'
  | 'xlsx'
  | 'ppt'
  | 'pptx'
  | 'txt'
  | 'csv'
  | 'image'
  | 'video'
  | 'audio'
  | 'archive'
  | 'folder'
  | 'unknown';

export interface FileIconProps {
  type: FileIconType;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
  isClickable: boolean;
}

export interface FilePreviewProps {
  file: FileItem;
  isOpen: boolean;
  onClose: () => void;
}

export interface FileActionsProps {
  file: FileItem;
  onAction: (action: FileAction) => void;
  isSelected?: boolean;
}

export interface FileListProps {
  items: FileItem[];
  loading: boolean;
  onItemClick: (item: FileItem) => void;
  onItemSelect: (item: FileItem, selected: boolean) => void;
  onItemDoubleClick: (item: FileItem) => void;
  selectedItems: Set<string>;
  sortBy: 'name' | 'size' | 'date' | 'type';
  sortOrder: 'asc' | 'desc';
  onSort: (field: 'name' | 'size' | 'date' | 'type', order: 'asc' | 'desc') => void;
  onPreview?: (item: FileItem) => void;
}

export interface FileBrowserTreeProps {
  folders: FolderStructure[];
  expandedFolders: Set<string>;
  onFolderClick: (path: string) => void;
  onFolderExpand: (path: string, expanded: boolean) => void;
  loading: boolean;
}

export interface SearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  onSearch: (query: string, filters: SearchFilters) => void;
  filters: SearchFilters;
  onFiltersChange: (filters: SearchFilters) => void;
  loading: boolean;
}

export interface FilterPanelProps {
  filters: SearchFilters;
  onFiltersChange: (filters: SearchFilters) => void;
  onClearFilters: () => void;
  isOpen: boolean;
  onToggle: () => void;
}

export interface FileUploadProps {
  onUpload: (files: FileUpload[]) => void;
  folderPath: string;
  maxFiles?: number;
  maxFileSize?: number;
  allowedTypes?: string[];
  disabled?: boolean;
}

export interface FileBrowserToolbarProps {
  currentPath: string;
  selectedCount: number;
  onNewFolder: () => void;
  onUpload: () => void;
  onDownload: () => void;
  onDelete: () => void;
  onMove: () => void;
  onRefresh: () => void;
  viewMode: 'list' | 'grid';
  onViewModeChange: (mode: 'list' | 'grid') => void;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  onSortChange: (field: string, order: 'asc' | 'desc') => void;
}

export interface FileBrowserPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange: (count: number) => void;
}

export interface FileBrowserEmptyStateProps {
  type: 'no-files' | 'no-search-results' | 'error' | 'loading';
  message?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export interface FileBrowserContextType {
  state: FileBrowserState;
  actions: {
    setCurrentPath: (path: string) => void;
    setExpandedFolders: (folders: Set<string>) => void;
    setSelectedFiles: (files: Set<string>) => void;
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
    setSearchQuery: (query: string) => void;
    setSearchFilters: (filters: SearchFilters) => void;
    setViewMode: (mode: 'list' | 'grid') => void;
    setSortBy: (field: string, order: 'asc' | 'desc') => void;
    toggleFolder: (path: string) => void;
    selectFile: (fileId: string, selected: boolean) => void;
    selectAll: (selected: boolean) => void;
    clearSelection: () => void;
    refresh: () => void;
    search: (query: string, filters: SearchFilters) => void;
    clearSearch: () => void;
  };
}
