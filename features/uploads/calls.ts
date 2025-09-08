import axios from 'axios'
import { apiClient, API_ENDPOINTS } from '@/shared/api/apiClient'

// Types aligned with backend upload batch APIs
export type UploadItemStatus = 'queued' | 'uploaded' | 'failed'
export type BatchStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'partial'

export interface InitBatchItemInput {
  fileName: string
  contentType: string
  contentLength?: number | string
}

export interface InitBatchResponseItem {
  itemId: string
  objectKey: string
  presignedUrl: string
  expiresIn: number
}

export interface InitBatchResponse {
  success: boolean
  message: string
  data: {
    batchId: string
    items: InitBatchResponseItem[]
  }
}

export interface UploadBatchDto {
  id: string
  createdByUserId: string | null
  status: BatchStatus
  totalItems: number
  processedItems: number
  failedItems: number
  createdAt: string
  updatedAt: string
}

export interface UploadItemDto {
  id: string
  originalFileName: string
  objectKey: string
  contentType: string
  contentLength: string
  status: UploadItemStatus
  errorMessage: string | null
  presignedUrl?: string | null
  createdAt: string
  updatedAt: string
}

export interface GetBatchResponse {
  success: boolean
  message: string
  data: {
    batch: UploadBatchDto
    items: UploadItemDto[]
  }
}

export interface RequeueFailedResponse {
  success: boolean
  message: string
  data: {
    items: Array<{ itemId: string; objectKey: string; presignedUrl: string; expiresIn: number }>
  }
}

export interface PresignItemResponse {
  success: boolean
  message: string
  data: {
    itemId: string
    presignedUrl: string
  }
}

export const uploadCalls = {
  initBatch: async (items: InitBatchItemInput[], createdByUserId?: string | null): Promise<InitBatchResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.UPLOADS.INIT_BATCH, { items, createdByUserId })
    return response.data
  },

  getBatch: async (batchId: string): Promise<GetBatchResponse> => {
    const response = await apiClient.get(API_ENDPOINTS.UPLOADS.GET_BATCH(batchId))
    return response.data
  },

  requeueFailed: async (batchId: string): Promise<RequeueFailedResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.UPLOADS.REQUEUE_FAILED(batchId))
    return response.data
  },

  presignItem: async (itemId: string): Promise<PresignItemResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.UPLOADS.PRESIGN_ITEM(itemId))
    return response.data
  },

  verifyItem: async (itemId: string): Promise<{ success: boolean; message: string; data?: any }> => {
    const response = await apiClient.post(API_ENDPOINTS.UPLOADS.VERIFY_ITEM(itemId))
    return response.data
  },

  // Direct S3 upload using the presigned URL, with basic retry on transient errors
  putToS3: async (
    presignedUrl: string,
    file: File,
    contentType: string,
    onProgress?: (percent: number) => void
  ): Promise<void> => {
    let attempts = 0
    const maxAttempts = 3
    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        await axios.put(presignedUrl, file, {
          headers: { 'Content-Type': contentType },
          onUploadProgress: (evt) => {
            if (!evt.total) return
            const percent = Math.round((evt.loaded * 100) / evt.total)
            onProgress?.(percent)
          },
        })
        return
      } catch (e: any) {
        attempts++
        // Retry only for 5xx or network errors
        const status = e?.response?.status
        if (attempts >= maxAttempts || (status && status < 500)) throw e
        await new Promise((r) => setTimeout(r, 500 * attempts))
      }
    }
  },
}


