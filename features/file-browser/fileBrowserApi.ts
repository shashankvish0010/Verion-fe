import { FileItem, FolderStructure, BrowseResult, SearchResult, SearchFilters, StorageStats } from './types';
import { apiClient, fileBrowserClient } from '@/shared/api/apiClient';

class FileBrowserApi {
  private async request<T>(
    endpoint: string,
    options: any = {}
  ): Promise<T> {
    try {
      const response = await fileBrowserClient({
        url: endpoint,
        ...options,
      });
      
      if (!response.data.success) {
        throw new Error(response.data.message || 'Request failed');
      }

      return response.data.data;
    } catch (error: any) {
      console.error(`API Error [${endpoint}]:`, error);
      throw error;
    }
  }

  /**
   * Browse files and folders at a specific path
   */
  async browseFiles(
    prefix: string = '',
    cursor?: string,
    limit: number = 50
  ): Promise<BrowseResult> {
    const params = new URLSearchParams({
      prefix,
      limit: limit.toString(),
    });

    if (cursor) {
      params.append('cursor', cursor);
    }

    return this.request<BrowseResult>(`/api/v1/files/browse?${params.toString()}`, {
      method: 'GET',
    });
  }

  /**
   * Get folder tree structure for navigation
   */
  async getFolderTree(
    prefix: string = '',
    maxDepth: number = 3
  ): Promise<FolderStructure[]> {
    const params = new URLSearchParams({
      prefix,
      maxDepth: maxDepth.toString(),
    });

    return this.request<FolderStructure[]>(`/api/v1/files/tree?${params.toString()}`, {
      method: 'GET',
    });
  }

  /**
   * Search files with filters
   */
  async searchFiles(
    query: string,
    filters: SearchFilters = {},
    limit: number = 50
  ): Promise<SearchResult> {
    const params = new URLSearchParams({
      q: query,
      limit: limit.toString(),
    });

    // Add filters to params
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        if (value instanceof Date) {
          params.append(key, value.toISOString());
        } else {
          params.append(key, value.toString());
        }
      }
    });

    return this.request<SearchResult>(`/api/v1/files/search?${params.toString()}`, {
      method: 'GET',
    });
  }

  /**
   * Get file metadata
   */
  async getFileMetadata(objectKey: string): Promise<FileItem> {
    const encodedKey = encodeURIComponent(objectKey);
    return this.request<FileItem>(`/api/v1/files/${encodedKey}/metadata`, {
      method: 'GET',
    });
  }

  /**
   * Move file to a different folder
   */
  async moveFile(oldKey: string, newKey: string): Promise<{ oldKey: string; newKey: string }> {
    return this.request<{ oldKey: string; newKey: string }>('/api/v1/files/move', {
      method: 'POST',
      data: { oldKey, newKey },
    });
  }

  /**
   * Delete file
   */
  async deleteFile(objectKey: string): Promise<void> {
    const encodedKey = encodeURIComponent(objectKey);
    await this.request<void>(`/api/v1/files/${encodedKey}`, {
      method: 'DELETE',
    });
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<StorageStats> {
    return this.request<StorageStats>('/api/v1/files/stats', {
      method: 'GET',
    });
  }

  /**
   * Generate download URL for a file
   */
  async getDownloadUrl(objectKey: string, expiresIn: number = 3600, fileName?: string): Promise<{ downloadUrl: string; expiresIn: number }> {
    return this.request<{ downloadUrl: string; expiresIn: number }>('/api/v1/files/download-url', {
      method: 'POST',
      data: { objectKey, expiresIn, fileName },
    });
  }

  /**
   * Bulk operations
   */
  async bulkDelete(objectKeys: string[]): Promise<void> {
    await Promise.all(objectKeys.map(key => this.deleteFile(key)));
  }

  async bulkMove(objectKeys: string[], targetPath: string): Promise<void> {
    await Promise.all(
      objectKeys.map(async (oldKey) => {
        const fileName = oldKey.split('/').pop() || '';
        const newKey = `${targetPath}${fileName}`;
        return this.moveFile(oldKey, newKey);
      })
    );
  }

  /**
   * Upload file to specific folder
   */
  async uploadFile(
    file: File,
    folderPath: string = '',
    onProgress?: (progress: number) => void
  ): Promise<FileItem> {
    // First, get a presigned URL for upload
    const uploadResponse = await this.request<{
      uploadUrl: string;
      objectKey: string;
      fileId: string;
      expiresIn: number;
    }>('/api/v1/upload/presigned-large', {
      method: 'POST',
      data: {
        fileName: file.name,
        contentType: file.type,
        fileSize: file.size,
        folderPath,
      },
    });

    // Upload file to S3
    const uploadResult = await this.uploadToS3(
      uploadResponse.uploadUrl,
      file,
      onProgress
    );

    if (!uploadResult.success) {
      throw new Error('Failed to upload file to S3');
    }

    // Trigger processing
    await this.request('/api/v1/upload/trigger-processing', {
      method: 'POST',
      data: {
        objectKey: uploadResponse.objectKey,
        fileSize: file.size,
        contentType: file.type,
        requiresOCR: file.type === 'application/pdf' && file.size > 10 * 1024 * 1024, // 10MB
      },
    });

    // Return file metadata
    return this.getFileMetadata(uploadResponse.objectKey);
  }

  /**
   * Upload file directly to S3 using presigned URL
   */
  private async uploadToS3(
    uploadUrl: string,
    file: File,
    onProgress?: (progress: number) => void
  ): Promise<{ success: boolean }> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable && onProgress) {
          const progress = (event.loaded / event.total) * 100;
          onProgress(progress);
        }
      });

      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ success: true });
        } else {
          reject(new Error(`Upload failed with status ${xhr.status}`));
        }
      });

      xhr.addEventListener('error', () => {
        reject(new Error('Upload failed due to network error'));
      });

      xhr.open('PUT', uploadUrl);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.send(file);
    });
  }

  /**
   * Create folder (virtual folder - just a prefix)
   */
  async createFolder(folderPath: string, parentPath: string = ''): Promise<void> {
    // For now, folders are created implicitly when files are uploaded to them
    // In the future, we could create actual folder records in the database
    console.log(`Creating virtual folder: ${parentPath}${folderPath}`);
  }

  /**
   * Upload file to specific folder
   */
  async uploadFileToFolder(file: File, folderPath: string = '', onProgress?: (progress: number) => void): Promise<FileItem> {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('folderPath', folderPath);
    formData.append('isFolderUpload', 'false');

    // Call the upload endpoint directly since the request helper doesn't support multipart uploads
    const response = await apiClient({
      url: '/api/v1/documents/upload',
      method: 'POST',
      data: formData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent: any) => {
        if (onProgress && progressEvent.total) {
          const progress = (progressEvent.loaded / progressEvent.total) * 100;
          onProgress(progress);
        }
      },
    });

    if (!response.data.success) {
      throw new Error(response.data.message || 'Upload failed');
    }

    const uploadData = response.data.data;
    
    // Extract filename from objectKey
    const fileName = uploadData.objectKey.split('/').pop() || file.name;
    
    // Extract docId if available (for progress tracking)
    const docId = uploadData.docId || uploadData.documentId || null;

    // Return file metadata without calling getFileMetadata (which causes 404)
    // The upload completes successfully, and the file will appear in the list after refresh
    const fileItem: FileItem = {
      id: uploadData.objectKey,
      name: fileName,
      objectKey: uploadData.objectKey,
      folderPath: folderPath,
      parentPath: folderPath ? folderPath.split('/').slice(0, -2).join('/') + '/' : null,
      isFolder: false,
      size: uploadData.size,
      contentType: uploadData.contentType,
      lastModified: new Date(),
      status: 'completed',
      downloadUrl: '', // Will be generated when needed
    };
    
    // Add docId if available
    if (docId) {
      (fileItem as any).docId = docId;
    }
    
    return fileItem;
  }

  /**
   * Rename file
   */
  async renameFile(objectKey: string, newName: string): Promise<FileItem> {
    const pathParts = objectKey.split('/');
    const folderPath = pathParts.slice(0, -1).join('/') + '/';
    const fileName = pathParts[pathParts.length - 1];
    
    // Extract UUID prefix from original filename if it exists
    // Format: uuid-filename.ext
    const uuidMatch = fileName.match(/^([a-f0-9-]+)-(.+)$/);
    let newKey;
    
    if (uuidMatch) {
      // Preserve UUID prefix: uuid-newfilename.ext
      const uuid = uuidMatch[1];
      newKey = `${folderPath}${uuid}-${newName}`;
    } else {
      // No UUID prefix, just use the new name
      newKey = `${folderPath}${newName}`;
    }
    
    await this.moveFile(objectKey, newKey);
    
    // Return a basic FileItem instead of calling getFileMetadata to avoid 404
    // The move operation should be sufficient to update the file
    return {
      id: newKey,
      name: newName,
      objectKey: newKey,
      folderPath: folderPath,
      parentPath: pathParts.length > 2 ? pathParts.slice(0, -2).join('/') + '/' : null,
      isFolder: false,
      size: 0, // Will be updated when the file list refreshes
      contentType: 'application/octet-stream', // Will be updated when the file list refreshes
      lastModified: new Date(),
      status: 'completed',
      downloadUrl: '' // Will be generated when needed
    };
  }

  /**
   * Get file icon type based on content type or file extension
   */
  getFileIconType(file: FileItem): string {
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const contentType = file.contentType.toLowerCase();

    if (file.isFolder) return 'folder';

    // Check by content type first
    if (contentType.includes('pdf')) return 'pdf';
    if (contentType.includes('word')) return 'doc';
    if (contentType.includes('excel') || contentType.includes('spreadsheet')) return 'xls';
    if (contentType.includes('powerpoint') || contentType.includes('presentation')) return 'ppt';
    if (contentType.includes('image')) return 'image';
    if (contentType.includes('video')) return 'video';
    if (contentType.includes('audio')) return 'audio';
    if (contentType.includes('zip') || contentType.includes('rar') || contentType.includes('7z')) return 'archive';

    // Check by file extension
    const extensionMap: { [key: string]: string } = {
      pdf: 'pdf',
      doc: 'doc',
      docx: 'doc',
      xls: 'xls',
      xlsx: 'xls',
      ppt: 'ppt',
      pptx: 'ppt',
      txt: 'txt',
      csv: 'csv',
      jpg: 'image',
      jpeg: 'image',
      png: 'image',
      gif: 'image',
      bmp: 'image',
      svg: 'image',
      mp4: 'video',
      avi: 'video',
      mov: 'video',
      wmv: 'video',
      mp3: 'audio',
      wav: 'audio',
      flac: 'audio',
      zip: 'archive',
      rar: 'archive',
      '7z': 'archive',
      tar: 'archive',
      gz: 'archive',
    };

    return extensionMap[extension] || 'unknown';
  }

  /**
   * Format file size for display
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  }

  /**
   * Format date for display
   */
  formatDate(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }
}

export const fileBrowserApi = new FileBrowserApi();
export default fileBrowserApi;
