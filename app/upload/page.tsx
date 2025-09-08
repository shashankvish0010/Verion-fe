'use client'

import React, { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { UploadCloud, FileUp, RefreshCcw, X, CheckCircle2, AlertTriangle, ArrowLeft, Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import { documentCalls } from '@/features/documents'
import { useParallelUploads, type UploadStatus } from '@/features/documents'

type LocalFile = {
  file: File
  progress: number
  status: 'idle' | 'uploading' | 'uploaded' | 'failed'
}

const ACCEPT = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ics': 'text/calendar',
}

async function runWithConcurrency<T>(work: Array<() => Promise<T>>, limit: number) {
  const queue = [...work]
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async function worker() {
    while (queue.length) {
      const fn = queue.shift()!
      await fn()
    }
  })
  await Promise.all(workers)
}

export default function UploadPage() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [localFiles, setLocalFiles] = useState<LocalFile[]>([])
  const [isUploading, setIsUploading] = useState(false)

  const { start } = useParallelUploads({
    initialConcurrency: 10,
    onProgress: (index, percent) => {
      setLocalFiles((prev) => {
        const copy = [...prev]
        if (copy[index]) copy[index] = { ...copy[index], progress: percent }
        return copy
      })
    },
    onStatusChange: (index, status) => {
      setLocalFiles((prev) => {
        const copy = [...prev]
        if (copy[index]) copy[index] = { ...copy[index], status: status as UploadStatus }
        return copy
      })
    },
  })

  const onPick = () => fileInputRef.current?.click()

  const onFilesSelected = (files: FileList | null) => {
    if (!files) return
    const next: LocalFile[] = []
    Array.from(files).forEach((file) => {
      const ext = Object.keys(ACCEPT).find((k) => file.name.toLowerCase().endsWith(k))
      const contentType = ext ? (ACCEPT as any)[ext] : file.type
      if (!Object.values(ACCEPT).includes(contentType)) {
        toast.error(`Unsupported file: ${file.name}`)
        return
      }
      next.push({ file, progress: 0, status: 'idle' })
    })
    setLocalFiles(next)
    // Start immediately after selection
    startUpload(next)
  }

  const startUpload = async (filesOverride?: LocalFile[]) => {
    const files = filesOverride ?? localFiles
    if (files.length === 0 || isUploading) return
    setIsUploading(true)
    try {
      await start(files.map((f) => f.file))
      toast.success('Uploads completed.')
    } catch (e: any) {
      toast.error(e?.message ?? 'Failed to start upload')
    } finally {
      setIsUploading(false)
    }
  }

  const retryFailed = async () => {
    const failed = localFiles
      .map((f, idx) => ({ f, idx }))
      .filter((x) => x.f.status === 'failed')
    if (failed.length === 0 || isUploading) return
    // Reset progress and re-run only failed items
    setLocalFiles((prev) => {
      const copy = [...prev]
      failed.forEach(({ idx }) => {
        copy[idx] = { ...copy[idx], progress: 0, status: 'idle' }
      })
      return copy
    })
    await startUpload(failed.map(({ f }) => f))
  }

  const overall = useMemo(() => {
    const total = localFiles.length
    const done = localFiles.filter((i) => i.status === 'uploaded').length
    const failed = localFiles.filter((i) => i.status === 'failed').length
    return { done, total, failed }
  }, [localFiles])

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Header */}
      <div className="border-b border-slate-200 bg-white/70 backdrop-blur supports-[backdrop-filter]:bg-white/60 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <button onClick={() => router.push('/dashboard')} className="inline-flex items-center gap-2 text-slate-700 hover:text-slate-900">
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm">Back to dashboard</span>
          </button>
          <div className="inline-flex items-center gap-2 text-slate-600">
            <Sparkles className="w-4 h-4" />
            <span className="text-sm">Parallel uploads with rate limiting</span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Uploader Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200"><UploadCloud className="w-6 h-6 text-slate-700" /></div>
            <div className="flex-1">
              <h2 className="font-semibold text-slate-900">Select files to upload</h2>
              <p className="text-sm text-slate-600 mt-1">Supported: .pdf, .doc, .docx, .xls, .xlsx, .ics</p>
            </div>
            <div className="flex gap-2">
              <button onClick={onPick} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3 py-2 text-white text-sm disabled:opacity-50">
                <FileUp className="w-4 h-4" /> Choose files
              </button>
              <input ref={fileInputRef} type="file" multiple className="hidden" accept={Object.keys(ACCEPT).join(',')} onChange={(e) => onFilesSelected(e.target.files)} />
            </div>
          </div>

          {localFiles.length > 0 && (
            <div className="mt-6 space-y-3">
              {localFiles.map((f, idx) => (
                <div key={idx} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-slate-800 font-medium">{f.file.name}</div>
                    <div className="text-xs text-slate-500">{Math.round(f.file.size / 1024)} KB</div>
                  </div>
                  <div className="mt-2 h-2 w-full rounded bg-slate-100 overflow-hidden">
                    <div className="h-2 bg-slate-900 transition-all" style={{ width: `${f.progress}%` }} />
                  </div>
                  <div className="mt-2 text-xs text-slate-600 flex items-center gap-2">
                    {f.status === 'uploading' && <RefreshCcw className="w-3 h-3 animate-spin" />}
                    {f.status === 'uploaded' && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                    {f.status === 'failed' && <AlertTriangle className="w-3 h-3 text-amber-600" />}
                    <span className="capitalize">{f.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Summary + Tips */}
        {localFiles.length > 0 && (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-slate-900">Upload Summary</h3>
                <div className="text-sm text-slate-600">{overall.done} / {overall.total} completed</div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-4 text-center">
                <div className="rounded-lg bg-slate-50 p-4">
                  <div className="text-2xl font-semibold">{overall.done}</div>
                  <div className="text-xs text-slate-600">Uploaded</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-4">
                  <div className="text-2xl font-semibold">{overall.total}</div>
                  <div className="text-xs text-slate-600">Total</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-4">
                  <div className="text-2xl font-semibold">{overall.failed}</div>
                  <div className="text-xs text-slate-600">Failed</div>
                </div>
              </div>

              <div className="mt-6 flex gap-3">
                <button onClick={retryFailed} disabled={isUploading} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3 py-2 text-white text-sm disabled:opacity-50">
                  Retry failed
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="font-medium text-slate-900">Upload tips</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600 list-disc list-inside">
                <li>Up to 10 files upload in parallel</li>
                <li>Progress updates live as files upload</li>
                <li>Keep this tab open during uploads</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}


