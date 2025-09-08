import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { uploadCalls, InitBatchItemInput, GetBatchResponse } from './calls'

export const uploadKeys = {
  root: ['uploads'] as const,
  batch: (batchId: string) => [...uploadKeys.root, 'batch', batchId] as const,
}

export const useInitUploadBatch = () => {
  return useMutation({
    mutationFn: (args: { items: InitBatchItemInput[]; createdByUserId?: string | null }) =>
      uploadCalls.initBatch(args.items, args.createdByUserId),
  })
}

export const useBatchStatus = (batchId: string, enabled = true) => {
  return useQuery<GetBatchResponse>({
    queryKey: uploadKeys.batch(batchId),
    queryFn: () => uploadCalls.getBatch(batchId),
    enabled: Boolean(batchId) && enabled,
    refetchInterval: 3000,
  })
}

export const useRequeueFailed = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (batchId: string) => uploadCalls.requeueFailed(batchId),
    onSuccess: (_data, batchId) => {
      qc.invalidateQueries({ queryKey: uploadKeys.batch(batchId) })
    },
  })
}


