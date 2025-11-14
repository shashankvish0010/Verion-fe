'use client'

import React, { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { UploadCloud, FileUp, RefreshCcw, X, CheckCircle2, AlertTriangle, ArrowLeft, Sparkles, FolderPlus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { documentCalls } from '@/features/documents'
import { useParallelUploads, type UploadStatus } from '@/features/documents'
import { useQueryClient } from '@tanstack/react-query'
import ProcessingProgressBar from '@/components/ProcessingProgressBar'

type LocalFile = {
  file: File
  progress: number
  status: 'idle' | 'uploading' | 'uploaded' | 'failed'
  relativePath?: string // Store folder structure (e.g., "folder1/subfolder/file.pdf")
  folderPath?: string // Extracted folder path (e.g., "folder1/subfolder/")
}

const ACCEPT = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ics': 'text/calendar',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  // Image file types
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
}

const MAX_FRONTEND_FILES = 1000
const LARGE_FILE_THRESHOLD = 100 * 1024 * 1024 // 100MB - files larger than this use direct S3 upload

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
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const folderInputRef = useRef<HTMLInputElement | null>(null)
  const [localFiles, setLocalFiles] = useState<LocalFile[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [unsupportedFiles, setUnsupportedFiles] = useState<string[]>([])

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
    extractFolderPath: (file, index) => {
      // Extract folder path from the LocalFile object we created
      return localFiles[index]?.folderPath
    }
  })

  const onPick = () => fileInputRef.current?.click()
  const onPickFolder = () => folderInputRef.current?.click()

  const onFilesSelected = (files: FileList | null) => {
    if (!files) return
    
    // Check file count limit
    if (files.length > MAX_FRONTEND_FILES) {
      toast.error(`Too many files selected. Maximum ${MAX_FRONTEND_FILES} files allowed per upload. For larger uploads, please contact support.`)
      return
    }
    
    const next: LocalFile[] = []
    const unsupportedFiles: string[] = []
    const largeFiles: string[] = []
    
    Array.from(files).forEach((file) => {
      const ext = Object.keys(ACCEPT).find((k) => file.name.toLowerCase().endsWith(k))
      const contentType = ext ? (ACCEPT as any)[ext] : file.type
      if (!Object.values(ACCEPT).includes(contentType)) {
        unsupportedFiles.push(file.name)
        return
      }
      // Track large files
      if (file.size > LARGE_FILE_THRESHOLD) {
        largeFiles.push(file.name)
      }
      next.push({ file, progress: 0, status: 'idle' })
    })
    
    // Notify user about large files that will use direct S3 upload
    if (largeFiles.length > 0) {
      const fileSizesMB = largeFiles.map(name => {
        const file = Array.from(files).find(f => f.name === name)
        return file ? Math.round(file.size / (1024 * 1024)) : 0
      })
      toast.success(
        `${largeFiles.length} large file(s) detected (${fileSizesMB.join('MB, ')}MB). Using direct S3 upload for faster processing.`,
        { duration: 5000 }
      )
    }
    
    // Show feedback for unsupported files
    if (unsupportedFiles.length > 0) {
      const supportedCount = next.length
      const unsupportedCount = unsupportedFiles.length
      
      if (supportedCount > 0) {
        toast.success(
          `${supportedCount} supported files selected. ${unsupportedCount} unsupported files skipped.`,
          { duration: 4000 }
        )
        
        if (unsupportedCount <= 5) {
          toast.error(
            `Skipped: ${unsupportedFiles.join(', ')}`,
            { duration: 6000 }
          )
        } else {
          toast.error(
            `Skipped ${unsupportedCount} unsupported files: ${unsupportedFiles.slice(0, 3).join(', ')}...`,
            { duration: 6000 }
          )
        }
      } else {
        toast.error(
          `No supported files selected. Supported formats: PDF, DOC, DOCX, XLS, XLSX, ICS, TXT, CSV.`,
          { duration: 6000 }
        )
        return
      }
    }
    
    setUnsupportedFiles(unsupportedFiles)
    setLocalFiles(next)
    // Start immediately after selection
    startUpload(next)
  }

  const onFolderSelected = (files: FileList | null) => {
    if (!files) return
    
    // Check file count limit
    if (files.length > MAX_FRONTEND_FILES) {
      toast.error(`Too many files in folder. Maximum ${MAX_FRONTEND_FILES} files allowed per upload. For larger uploads, please contact support.`)
      return
    }
    
    const next: LocalFile[] = []
    const unsupportedFiles: string[] = []
    const folderName = files[0]?.webkitRelativePath?.split('/')[0] || 'Selected Folder'
    
    Array.from(files).forEach((file) => {
      const ext = Object.keys(ACCEPT).find((k) => file.name.toLowerCase().endsWith(k))
      const contentType = ext ? (ACCEPT as any)[ext] : file.type
      if (!Object.values(ACCEPT).includes(contentType)) {
        // Collect unsupported files instead of showing individual toasts
        unsupportedFiles.push(file.name)
        return
      }
      // Preserve folder structure in the file path
      const relativePath = file.webkitRelativePath || file.name
      
      // Extract folder path from relative path
      // e.g., "folder1/subfolder/file.pdf" -> "folder1/subfolder/"
      let folderPath = ''
      if (relativePath && relativePath !== file.name) {
        const pathParts = relativePath.split('/')
        if (pathParts.length > 1) {
          // Remove the filename (last part) and join back with /
          folderPath = pathParts.slice(0, -1).join('/') + '/'
        }
      }
      
      next.push({ 
        file, 
        progress: 0, 
        status: 'idle',
        relativePath: relativePath,
        folderPath: folderPath
      })
    })
    
    // Show comprehensive feedback
    if (unsupportedFiles.length > 0) {
      const supportedCount = next.length
      const unsupportedCount = unsupportedFiles.length
      
      if (supportedCount > 0) {
        toast.success(
          `Folder processed: ${supportedCount} supported files ready for upload. ${unsupportedCount} unsupported files skipped.`,
          { duration: 5000 }
        )
        
        // Show details about unsupported files
        if (unsupportedCount <= 10) {
          toast.error(
            `Skipped files: ${unsupportedFiles.join(', ')}`,
            { duration: 8000 }
          )
        } else {
          toast.error(
            `Skipped ${unsupportedCount} unsupported files (showing first 10): ${unsupportedFiles.slice(0, 10).join(', ')}...`,
            { duration: 8000 }
          )
        }
      } else {
        toast.error(
          `No supported files found in folder. Supported formats: PDF, DOC, DOCX, XLS, XLSX, ICS. Found: ${unsupportedFiles.slice(0, 5).join(', ')}${unsupportedFiles.length > 5 ? '...' : ''}`,
          { duration: 8000 }
        )
        return
      }
    } else if (next.length > 0) {
      toast.success(`Selected ${next.length} files from "${folderName}" folder`)
    }
    
    setUnsupportedFiles(unsupportedFiles)
    setLocalFiles(next)
    // Start immediately after selection
    startUpload(next)
  }

  const startUpload = async (filesOverride?: LocalFile[]) => {
    const files = filesOverride ?? localFiles
    if (files.length === 0 || isUploading) return
    setIsUploading(true)
    
    try {
      // Determine if this is a folder upload (has relativePath with nested structure)
      const isFolderUpload = files.some(f => f.relativePath && f.relativePath !== f.file.name)
      
      // Create a map of file indices to folder paths
      const folderPaths = files.map(f => f.folderPath)
      
      await start(
        files.map((f) => f.file),
        (file, index) => folderPaths[index],
        isFolderUpload // Pass the isFolderUpload flag
      )
      
      const successCount = localFiles.filter(f => f.status === 'uploaded').length
      const failedCount = localFiles.filter(f => f.status === 'failed').length
      
      // Invalidate queries to refresh the file browser and folders in dashboard
      queryClient.invalidateQueries({ queryKey: ['files'] })
      
      if (failedCount === 0) {
        toast.success(`All ${successCount} files uploaded successfully!`)
      } else {
        toast.error(`${failedCount} files failed to upload. Click "Retry failed" to try again.`)
      }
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

  const clearAllFiles = () => {
    setLocalFiles([])
    setUnsupportedFiles([])
    toast.success('All files cleared')
  }

  const overall = useMemo(() => {
    const total = localFiles.length
    const done = localFiles.filter((i) => i.status === 'uploaded').length
    const failed = localFiles.filter((i) => i.status === 'failed').length
    return { done, total, failed }
  }, [localFiles])

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Header */}
      <div className="w-full border-b border-border bg-background flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/dashboard')} 
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-sm font-medium">Back to dashboard</span>
          </button>
          <h1 className="text-lg font-semibold text-foreground">Upload Documents</h1>
        </div>
        <div className="inline-flex items-center gap-2 text-muted-foreground">
          <Sparkles className="w-5 h-5" />
          <span className="text-sm">Parallel uploads with rate limiting</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-6 py-6">
        {/* Processing Progress Bar - Shows overall document processing status */}
        <div className="mb-6">
          <ProcessingProgressBar />
        </div>

        {/* Upload Summary Box - Always visible at top */}
        {localFiles.length > 0 && (
          <div className="mb-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-card p-6 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-semibold text-foreground">Upload Summary</h3>
                  {localFiles.some(f => f.relativePath && f.relativePath !== f.file.name) && (
                    <p className="text-sm mt-1 text-muted-foreground">
                      📁 Folder upload with preserved directory structure
                    </p>
                  )}
                </div>
                <div className="text-sm" style={{ color: 'var(--muted-foreground)' }}>{overall.done} / {overall.total} completed</div>
              </div>
              <div className="grid grid-cols-3 gap-4 text-center mb-6">
                <div className="rounded-xl p-6" style={{ backgroundColor: 'var(--accent)' }}>
                  <div className="text-3xl font-bold mb-1" style={{ color: 'var(--primary)' }}>{overall.done}</div>
                  <div className="text-xs font-medium" style={{ color: 'var(--muted-foreground)' }}>Uploaded</div>
                </div>
                <div className="rounded-xl p-6" style={{ backgroundColor: 'var(--accent)' }}>
                  <div className="text-3xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>{overall.total}</div>
                  <div className="text-xs font-medium" style={{ color: 'var(--muted-foreground)' }}>Total</div>
                </div>
                <div className="rounded-xl p-6" style={{ backgroundColor: 'var(--accent)' }}>
                  <div className="text-3xl font-bold mb-1" style={{ color: overall.failed > 0 ? 'var(--destructive)' : 'var(--foreground)' }}>{overall.failed}</div>
                  <div className="text-xs font-medium" style={{ color: 'var(--muted-foreground)' }}>Failed</div>
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={retryFailed} 
                  disabled={isUploading || overall.failed === 0} 
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                  style={{ 
                    background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                    color: '#1e293b',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 2px 4px -1px rgba(0, 0, 0, 0.1)'
                  }}
                  onMouseEnter={(e) => {
                    if (!e.currentTarget.disabled) {
                      e.currentTarget.style.background = 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)'
                      e.currentTarget.style.borderColor = '#cbd5e1'
                      e.currentTarget.style.transform = 'translateY(-1px)'
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!e.currentTarget.disabled) {
                      e.currentTarget.style.background = 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)'
                      e.currentTarget.style.borderColor = '#e2e8f0'
                      e.currentTarget.style.transform = 'translateY(0px)'
                    }
                  }}
                >
                  <RefreshCcw className="w-4 h-4" />
                  Retry failed
                </button>
                <button 
                  onClick={clearAllFiles} 
                  disabled={isUploading} 
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                  style={{ 
                    background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                    color: '#ffffff',
                    border: '1px solid #ef4444',
                    boxShadow: '0 2px 4px -1px rgba(239, 68, 68, 0.3)'
                  }}
                  onMouseEnter={(e) => {
                    if (!e.currentTarget.disabled) {
                      e.currentTarget.style.background = 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)'
                      e.currentTarget.style.borderColor = '#dc2626'
                      e.currentTarget.style.transform = 'translateY(-1px)'
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!e.currentTarget.disabled) {
                      e.currentTarget.style.background = 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                      e.currentTarget.style.borderColor = '#ef4444'
                      e.currentTarget.style.transform = 'translateY(0px)'
                    }
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                  Clear all
                </button>
              </div>
            </div>

            <div className="rounded-2xl border p-6 shadow-sm" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--foreground)' }}>Upload tips</h3>
              <ul className="space-y-3 text-sm" style={{ color: 'var(--muted-foreground)' }}>
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: 'var(--primary)' }}></div>
                  <span>Upload individual files or entire folders</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: 'var(--primary)' }}></div>
                  <span>Maximum {MAX_FRONTEND_FILES.toLocaleString()} files per upload</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: 'var(--primary)' }}></div>
                  <span>Up to 10 files upload in parallel</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: 'var(--primary)' }}></div>
                  <span>Folder structure is preserved</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: 'var(--primary)' }}></div>
                  <span>Automatic retry for timeout errors</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: 'var(--primary)' }}></div>
                  <span>5-minute timeout for large files</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: 'var(--primary)' }}></div>
                  <span>Keep this tab open during uploads</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: 'var(--destructive)' }}></div>
                  <span className="font-medium" style={{ color: 'var(--destructive)' }}>Files need background processing - not immediately searchable</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* Uploader Card */}
        <div className="rounded-2xl bg-card p-6 shadow-lg">
          <div className="flex items-start gap-6">
            <div className="p-4 rounded-xl border" style={{ backgroundColor: 'var(--accent)', borderColor: 'var(--border)' }}>
              <UploadCloud className="w-8 h-8" style={{ color: 'var(--foreground)' }} />
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-semibold mb-2" style={{ color: 'var(--foreground)' }}>Select files or folders to upload</h2>
              <p className="text-sm mb-4" style={{ color: 'var(--muted-foreground)' }}>Supported: .pdf, .doc, .docx, .xls, .xlsx, .ics • Choose individual files or entire folders • Maximum {MAX_FRONTEND_FILES.toLocaleString()} files per upload</p>
              <div className="mb-6 p-4 rounded-lg" style={{ backgroundColor: 'var(--accent)' }}>
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" style={{ color: 'var(--destructive)' }} />
                  <div>
                    <p className="text-sm font-medium mb-1" style={{ color: 'var(--destructive)' }}>Background Processing Required</p>
                    <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
                      Uploaded files undergo text extraction, chunking, and indexing. 
                      They will not be immediately available for search until processing is complete.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={onPick} 
                className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-medium transition-all duration-200 disabled:opacity-50 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                style={{ 
                  background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                  color: '#1e293b',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
                }}
                onMouseEnter={(e) => {
                  if (!e.currentTarget.disabled) {
                    e.currentTarget.style.background = 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)'
                    e.currentTarget.style.borderColor = '#cbd5e1'
                    e.currentTarget.style.transform = 'translateY(-2px)'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!e.currentTarget.disabled) {
                    e.currentTarget.style.background = 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)'
                    e.currentTarget.style.borderColor = '#e2e8f0'
                    e.currentTarget.style.transform = 'translateY(0px)'
                  }
                }}
              >
                <FileUp className="w-5 h-5" /> Choose files
              </button>
              <button 
                onClick={onPickFolder} 
                className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-medium transition-all duration-200 disabled:opacity-50 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                style={{ 
                  background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  border: '1px solid #3b82f6',
                  boxShadow: '0 4px 6px -1px rgba(59, 130, 246, 0.3), 0 2px 4px -1px rgba(59, 130, 246, 0.2)'
                }}
                onMouseEnter={(e) => {
                  if (!e.currentTarget.disabled) {
                    e.currentTarget.style.background = 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)'
                    e.currentTarget.style.borderColor = '#1d4ed8'
                    e.currentTarget.style.transform = 'translateY(-2px)'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!e.currentTarget.disabled) {
                    e.currentTarget.style.background = 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)'
                    e.currentTarget.style.borderColor = '#3b82f6'
                    e.currentTarget.style.transform = 'translateY(0px)'
                  }
                }}
              >
                <FolderPlus className="w-5 h-5" /> Choose folder
              </button>
              <input ref={fileInputRef} type="file" multiple className="hidden" accept={Object.keys(ACCEPT).join(',')} onChange={(e) => onFilesSelected(e.target.files)} />
              <input ref={folderInputRef} type="file" multiple {...({ webkitdirectory: "true" } as any)} className="hidden" accept={Object.keys(ACCEPT).join(',')} onChange={(e) => onFolderSelected(e.target.files)} />
            </div>
          </div>

          {localFiles.length > 0 && (
            <div className="mt-6 space-y-4">
              {localFiles.map((f, idx) => (
                <div key={idx} className="rounded-xl border p-4" style={{ backgroundColor: 'var(--accent)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{f.file.name}</div>
                      {f.relativePath && f.relativePath !== f.file.name && (
                        <div className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>
                          📁 {f.relativePath}
                        </div>
                      )}
                    </div>
                    <div className="text-xs ml-2 flex-shrink-0" style={{ color: 'var(--muted-foreground)' }}>{Math.round(f.file.size / 1024)} KB</div>
                  </div>
                  <div className="mb-3 h-3 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--muted)' }}>
                    <div 
                      className="h-3 transition-all duration-300" 
                      style={{ 
                        width: `${f.progress}%`,
                        backgroundColor: f.status === 'failed' ? 'var(--destructive)' : 'var(--primary)'
                      }} 
                    />
                  </div>
                  <div className="text-xs flex items-center gap-2" style={{ color: 'var(--muted-foreground)' }}>
                    {f.status === 'uploading' && <RefreshCcw className="w-4 h-4 animate-spin" />}
                    {f.status === 'uploaded' && <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--primary)' }} />}
                    {f.status === 'failed' && <AlertTriangle className="w-4 h-4" style={{ color: 'var(--destructive)' }} />}
                    <span className="capitalize font-medium">
                      {f.status === 'failed' ? 'Upload failed - Click retry' : f.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Unsupported Files Section */}
          {unsupportedFiles.length > 0 && (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border p-4" style={{ backgroundColor: 'var(--destructive)', borderColor: 'var(--destructive)', opacity: 0.1 }}>
                <div className="flex items-center gap-3 mb-3">
                  <AlertTriangle className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--destructive)' }} />
                  <div>
                    <h3 className="text-sm font-medium" style={{ color: 'var(--destructive)' }}>
                      {unsupportedFiles.length} Unsupported File{unsupportedFiles.length > 1 ? 's' : ''} Skipped
                    </h3>
                    <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>
                      These files were not uploaded because they are not in a supported format.
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  {unsupportedFiles.slice(0, 10).map((fileName, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted-foreground)' }}>
                      <X className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--destructive)' }} />
                      <span className="truncate">{fileName}</span>
                    </div>
                  ))}
                  {unsupportedFiles.length > 10 && (
                    <div className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
                      ... and {unsupportedFiles.length - 10} more files
                    </div>
                  )}
                </div>
                <div className="mt-3 p-3 rounded-lg" style={{ backgroundColor: 'var(--background)' }}>
                  <p className="text-xs font-medium mb-1" style={{ color: 'var(--foreground)' }}>Supported formats:</p>
                  <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
                    PDF, DOC, DOCX, XLS, XLSX, ICS
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Summary + Tips */}
        
        </div>
      </div>
    </div>
  )
}


