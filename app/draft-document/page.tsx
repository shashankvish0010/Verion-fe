'use client'

import React, { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, FileText, Upload, Download, Copy, CheckCircle2, AlertTriangle, Loader2, Link, FileUp } from 'lucide-react'
import toast from 'react-hot-toast'
import { useDraftDocument, useRedraftDocument, useSummarizeDocument } from '@/features/documents'
import { documentProcessingClient } from '@/shared/api/apiClient'

type DraftMode = 'draft' | 'redraft' | 'summarize'

export default function DraftDocumentPage() {
  const router = useRouter()
  const [mode, setMode] = useState<DraftMode>('draft')
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<any>(null)

  // File upload refs
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const originalFileInputRef = useRef<HTMLInputElement | null>(null)
  const referenceFileInputRef = useRef<HTMLInputElement | null>(null)

  // Form states
  const [s3Urls, setS3Urls] = useState<string[]>([''])
  const [originalDocumentS3Key, setOriginalDocumentS3Key] = useState('')
  const [referenceS3Urls, setReferenceS3Urls] = useState<string[]>([''])
  const [context, setContext] = useState('')
  const [instructions, setInstructions] = useState('')
  const [documentType, setDocumentType] = useState('')
  const [outputFormat, setOutputFormat] = useState<'markdown' | 'html' | 'text'>('markdown')
  const [includeReferences, setIncludeReferences] = useState(true)
  const [preserveStructure, setPreserveStructure] = useState(false)

  // File upload states
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [originalFile, setOriginalFile] = useState<File | null>(null)
  const [referenceFiles, setReferenceFiles] = useState<File[]>([])
  
  // Hooks
  const draftDocument = useDraftDocument()
  const redraftDocument = useRedraftDocument()
  const summarizeDocument = useSummarizeDocument()

  const addS3Url = () => {
    setS3Urls([...s3Urls, ''])
  }

  const removeS3Url = (index: number) => {
    if (s3Urls.length > 1) {
      setS3Urls(s3Urls.filter((_, i) => i !== index))
    }
  }

  const updateS3Url = (index: number, value: string) => {
    const newUrls = [...s3Urls]
    newUrls[index] = value
    setS3Urls(newUrls)
  }

  const addReferenceS3Url = () => {
    setReferenceS3Urls([...referenceS3Urls, ''])
  }

  const removeReferenceS3Url = (index: number) => {
    setReferenceS3Urls(referenceS3Urls.filter((_, i) => i !== index))
  }

  const updateReferenceS3Url = (index: number, value: string) => {
    const newUrls = [...referenceS3Urls]
    newUrls[index] = value
    setReferenceS3Urls(newUrls)
  }

  // File upload handlers
  const handleFileUpload = (files: FileList | null, type: 'source' | 'original' | 'reference') => {
    if (!files) return

    const fileArray = Array.from(files)
    
    if (type === 'source') {
      setUploadedFiles(prev => [...prev, ...fileArray])
      toast.success(`Added ${fileArray.length} file(s)`)
    } else if (type === 'original') {
      setOriginalFile(fileArray[0])
      toast.success(`Selected original document: ${fileArray[0].name}`)
    } else if (type === 'reference') {
      setReferenceFiles(prev => [...prev, ...fileArray])
      toast.success(`Added ${fileArray.length} reference file(s)`)
    }
  }

  const removeFile = (index: number, type: 'source' | 'reference') => {
    if (type === 'source') {
      setUploadedFiles(prev => prev.filter((_, i) => i !== index))
    } else if (type === 'reference') {
      setReferenceFiles(prev => prev.filter((_, i) => i !== index))
    }
  }

  const clearAllFiles = (type: 'source' | 'original' | 'reference') => {
    if (type === 'source') {
      setUploadedFiles([])
    } else if (type === 'original') {
      setOriginalFile(null)
    } else if (type === 'reference') {
      setReferenceFiles([])
    }
  }

  // Helper function to upload a single file and get S3 key
  const uploadFileToS3 = async (file: File): Promise<string> => {
    const formData = new FormData()
    formData.append('document', file)
    
    const response = await fetch('http://localhost:5000/api/v1/documents/upload', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: formData
    })
    
    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`)
    }
    
    const result = await response.json()
    return result.data.objectKey
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsProcessing(true)
    setResult(null)

    try {
      let response
      let finalS3Urls: string[] = []
      let finalOriginalS3Key = ''
      let finalReferenceS3Urls: string[] = []

      if (mode === 'draft') {
        const validUrls = s3Urls.filter(url => url.trim())
        const hasFiles = uploadedFiles.length > 0
        const hasUrls = validUrls.length > 0

        if (!hasFiles && !hasUrls) {
          toast.error('Please upload files or provide S3 URLs')
          return
        }

        // Upload files if provided
        if (hasFiles) {
          toast('Uploading files...', { icon: '📤' })
          const uploadedS3Keys = await Promise.all(
            uploadedFiles.map(file => uploadFileToS3(file))
          )
          finalS3Urls = [...uploadedS3Keys, ...validUrls]
        } else {
          finalS3Urls = validUrls
        }

        response = await draftDocument.mutateAsync({
          s3Urls: finalS3Urls,
          context,
          instructions,
          documentType: documentType || undefined,
          outputFormat,
          includeReferences
        })
      } else if (mode === 'redraft') {
        const hasOriginalFile = originalFile !== null
        const hasOriginalUrl = originalDocumentS3Key.trim()

        if (!hasOriginalFile && !hasOriginalUrl) {
          toast.error('Please upload a file or provide the original document S3 key')
          return
        }

        // Upload original file if provided
        if (hasOriginalFile) {
          toast('Uploading original file...', { icon: '📤' })
          finalOriginalS3Key = await uploadFileToS3(originalFile)
        } else {
          finalOriginalS3Key = originalDocumentS3Key
        }

        // Upload reference files if provided
        const validReferenceUrls = referenceS3Urls.filter(url => url.trim())
        if (referenceFiles.length > 0) {
          toast('Uploading reference files...', { icon: '📤' })
          const uploadedReferenceS3Keys = await Promise.all(
            referenceFiles.map(file => uploadFileToS3(file))
          )
          finalReferenceS3Urls = [...uploadedReferenceS3Keys, ...validReferenceUrls]
        } else {
          finalReferenceS3Urls = validReferenceUrls
        }

        response = await redraftDocument.mutateAsync({
          originalDocumentS3Key: finalOriginalS3Key,
          referenceS3Urls: finalReferenceS3Urls,
          context,
          instructions,
          documentType: documentType || undefined,
          outputFormat,
          includeReferences,
          preserveStructure
        })
      } else if (mode === 'summarize') {
        const hasFile = originalFile !== null
        const hasUrl = originalDocumentS3Key.trim()

        if (!hasFile && !hasUrl) {
          toast.error('Please upload a file or provide the document S3 key')
          return
        }

        // Upload file if provided
        if (hasFile) {
          toast('Uploading file...', { icon: '📤' })
          finalOriginalS3Key = await uploadFileToS3(originalFile)
        } else {
          finalOriginalS3Key = originalDocumentS3Key
        }

        response = await summarizeDocument.mutateAsync({
          s3Key: finalOriginalS3Key,
          fileName: documentType || undefined
        })
      }

      setResult(response)
    } catch (error: any) {
      console.error('Error processing document:', error)
      toast.error(error?.message || 'Failed to process document')
    } finally {
      setIsProcessing(false)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard')
  }

  const downloadResult = () => {
    if (!result) return

    const content = mode === 'summarize' ? result.data.summary : 
                   mode === 'draft' ? result.data.draftedDocument : 
                   result.data.redraftedDocument

    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `document-${mode}-${Date.now()}.${outputFormat === 'markdown' ? 'md' : outputFormat}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success('Document downloaded')
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
      {/* Header */}
      <div className="border-b sticky top-0 z-40" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
        <div className="max-w-6xl mx-auto px-4 py-6 flex items-center justify-between">
          <button
            onClick={() => router.push('/dashboard')} 
            className="inline-flex items-center gap-2 transition-colors"
            style={{ color: 'var(--foreground)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--muted-foreground)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--foreground)'
            }}
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-sm font-medium">Back to dashboard</span>
          </button>
          <div className="inline-flex items-center gap-2" style={{ color: 'var(--muted-foreground)' }}>
            <FileText className="w-5 h-5" />
            <span className="text-sm">AI Document Drafting</span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form */}
          <div className="space-y-6">
            <div className="rounded-2xl border p-6 shadow-sm" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <h2 className="text-2xl font-semibold mb-6" style={{ color: 'var(--foreground)' }}>Document Processing</h2>
              
              {/* Mode Selection */}
              <div className="mb-8">
                <label className="block text-lg font-semibold mb-4" style={{ color: 'var(--foreground)' }}>Select Processing Mode</label>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { value: 'draft', label: 'Draft New Document', desc: 'Create a new document from source materials', icon: '📝' },
                    { value: 'redraft', label: 'Redraft Document', desc: 'Modify an existing document', icon: '✏️' },
                    { value: 'summarize', label: 'Summarize Document', desc: 'Create a summary of a document', icon: '📄' }
                  ].map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setMode(option.value as DraftMode)}
                      className={`p-6 rounded-2xl border-2 text-left transition-all duration-200 ${
                        mode === option.value 
                          ? 'border-blue-500 shadow-lg scale-105' 
                          : 'border-gray-200 hover:border-gray-300 hover:shadow-md'
                      }`}
                      style={{ 
                        backgroundColor: mode === option.value ? '#ffffff' : 'var(--card)',
                        borderColor: mode === option.value ? '#3b82f6' : 'var(--border)',
                        transform: mode === option.value ? 'scale(1.02)' : 'scale(1)',
                        color: mode === option.value ? '#000000' : 'var(--foreground)'
                      }}
                    >
                      <div className="text-2xl mb-2">{option.icon}</div>
                      <div className="font-semibold text-base mb-1" style={{ color: mode === option.value ? '#000000' : 'var(--foreground)' }}>{option.label}</div>
                      <div className="text-sm" style={{ color: mode === option.value ? '#374151' : 'var(--muted-foreground)' }}>{option.desc}</div>
                      {mode === option.value && (
                        <div className="mt-3 text-xs font-medium text-blue-600 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Selected
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Source Documents for Draft Mode */}
                {mode === 'draft' && (
                  <div>
                    <label className="block text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>
                      Source Documents * (Upload files or provide S3 URLs)
                    </label>
                    
                    {/* File Upload Section */}
                    <div className="mb-4 p-4 border-2 border-dashed rounded-lg" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--accent)' }}>
                      <div className="text-center">
                        <FileUp className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--muted-foreground)' }} />
                        <p className="text-sm mb-3" style={{ color: 'var(--foreground)' }}>Upload PDF files or paste S3 URLs</p>
                        <div className="flex gap-2 justify-center">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
                          >
                            <Upload className="w-4 h-4 mr-1 inline" />
                            Upload Files
                          </button>
                          <button
                            type="button"
                            onClick={addS3Url}
                            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm hover:bg-gray-50 transition-colors"
                          >
                            <Link className="w-4 h-4 mr-1 inline" />
                            Add S3 URL
                          </button>
                        </div>
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept=".pdf"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e.target.files, 'source')}
                        />
                      </div>
                    </div>

                    {/* Uploaded Files Display */}
                    {uploadedFiles.length > 0 && (
                      <div className="mb-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Uploaded Files ({uploadedFiles.length})</span>
                          <button
                            type="button"
                            onClick={() => clearAllFiles('source')}
                            className="text-xs text-red-600 hover:text-red-700"
                          >
                            Clear All
                          </button>
                        </div>
                        <div className="space-y-2">
                          {uploadedFiles.map((file, index) => (
                            <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                              <span className="text-sm text-black">{file.name}</span>
                              <button
                                type="button"
                                onClick={() => removeFile(index, 'source')}
                                className="text-red-600 hover:text-red-700"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* S3 URLs */}
                    {s3Urls.map((url, index) => (
                      <div key={index} className="flex gap-2 mb-3">
                        <input
                          type="text"
                          value={url}
                          onChange={(e) => updateS3Url(index, e.target.value)}
                          placeholder="s3://bucket/path/to/document.pdf"
                          className="flex-1 px-3 py-2 border rounded-lg text-sm"
                          style={{ 
                            backgroundColor: 'var(--background)', 
                            borderColor: 'var(--border)',
                            color: 'var(--foreground)'
                          }}
                        />
                        {s3Urls.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeS3Url(index)}
                            className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Original Document for Redraft/Summarize */}
                {(mode === 'redraft' || mode === 'summarize') && (
                  <div>
                    <label className="block text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>
                      {mode === 'redraft' ? 'Original Document * (Upload file or provide S3 URL)' : 'Document to Summarize * (Upload file or provide S3 URL)'}
                    </label>
                    
                    {/* File Upload Section */}
                    <div className="mb-4 p-4 border-2 border-dashed rounded-lg" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--accent)' }}>
                      <div className="text-center">
                        <FileUp className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--muted-foreground)' }} />
                        <p className="text-sm mb-3" style={{ color: 'var(--foreground)' }}>Upload PDF file or paste S3 URL</p>
                        <div className="flex gap-2 justify-center">
                          <button
                            type="button"
                            onClick={() => originalFileInputRef.current?.click()}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
                          >
                            <Upload className="w-4 h-4 mr-1 inline" />
                            Upload File
                          </button>
                          <button
                            type="button"
                            onClick={() => setOriginalDocumentS3Key('')}
                            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm hover:bg-gray-50 transition-colors"
                          >
                            <Link className="w-4 h-4 mr-1 inline" />
                            Add S3 URL
                          </button>
                        </div>
                        <input
                          ref={originalFileInputRef}
                          type="file"
                          accept=".pdf"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e.target.files, 'original')}
                        />
                      </div>
                    </div>

                    {/* Uploaded File Display */}
                    {originalFile && (
                      <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-green-600" />
                            <span className="text-sm font-medium text-black">{originalFile.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => clearAllFiles('original')}
                            className="text-red-600 hover:text-red-700"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    )}

                    {/* S3 URL Input */}
                    <input
                      type="text"
                      value={originalDocumentS3Key}
                      onChange={(e) => setOriginalDocumentS3Key(e.target.value)}
                      placeholder="s3://bucket/path/to/document.pdf"
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      style={{ 
                        backgroundColor: 'var(--background)', 
                        borderColor: 'var(--border)',
                        color: 'var(--foreground)'
                      }}
                    />
                  </div>
                )}

                {/* Reference Documents for Redraft Mode */}
                {mode === 'redraft' && (
                  <div>
                    <label className="block text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>
                      Reference Documents (Optional - Upload files or provide S3 URLs)
                    </label>
                    
                    {/* File Upload Section */}
                    <div className="mb-4 p-4 border-2 border-dashed rounded-lg" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--accent)' }}>
                      <div className="text-center">
                        <FileUp className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--muted-foreground)' }} />
                        <p className="text-sm mb-3" style={{ color: 'var(--foreground)' }}>Upload PDF files or paste S3 URLs</p>
                        <div className="flex gap-2 justify-center">
                          <button
                            type="button"
                            onClick={() => referenceFileInputRef.current?.click()}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
                          >
                            <Upload className="w-4 h-4 mr-1 inline" />
                            Upload Files
                          </button>
                          <button
                            type="button"
                            onClick={addReferenceS3Url}
                            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm hover:bg-gray-50 transition-colors"
                          >
                            <Link className="w-4 h-4 mr-1 inline" />
                            Add S3 URL
                          </button>
                        </div>
                        <input
                          ref={referenceFileInputRef}
                          type="file"
                          multiple
                          accept=".pdf"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e.target.files, 'reference')}
                        />
                      </div>
                    </div>

                    {/* Uploaded Reference Files Display */}
                    {referenceFiles.length > 0 && (
                      <div className="mb-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Reference Files ({referenceFiles.length})</span>
                          <button
                            type="button"
                            onClick={() => clearAllFiles('reference')}
                            className="text-xs text-red-600 hover:text-red-700"
                          >
                            Clear All
                          </button>
                        </div>
                        <div className="space-y-2">
                          {referenceFiles.map((file, index) => (
                            <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                              <span className="text-sm text-black">{file.name}</span>
                              <button
                                type="button"
                                onClick={() => removeFile(index, 'reference')}
                                className="text-red-600 hover:text-red-700"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* S3 URLs */}
                    {referenceS3Urls.map((url, index) => (
                      <div key={index} className="flex gap-2 mb-3">
                        <input
                          type="text"
                          value={url}
                          onChange={(e) => updateReferenceS3Url(index, e.target.value)}
                          placeholder="s3://bucket/path/to/reference.pdf"
                          className="flex-1 px-3 py-2 border rounded-lg text-sm"
                          style={{ 
                            backgroundColor: 'var(--background)', 
                            borderColor: 'var(--border)',
                            color: 'var(--foreground)'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => removeReferenceS3Url(index)}
                          className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Context */}
                <div>
                  <label className="block text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>
                    Context *
                  </label>
                  <textarea
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    placeholder="Provide context about what you want to achieve with this document..."
                    rows={4}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{ 
                      backgroundColor: 'var(--background)', 
                      borderColor: 'var(--border)',
                      color: 'var(--foreground)'
                    }}
                  />
                </div>

                {/* Instructions */}
                <div>
                  <label className="block text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>
                    Instructions *
                  </label>
                  <textarea
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Provide specific instructions for the AI..."
                    rows={4}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{ 
                      backgroundColor: 'var(--background)', 
                      borderColor: 'var(--border)',
                      color: 'var(--foreground)'
                    }}
                  />
                </div>

                {/* Document Type */}
                <div>
                  <label className="block text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>
                    Document Type (Optional)
                  </label>
                  <input
                    type="text"
                    value={documentType}
                    onChange={(e) => setDocumentType(e.target.value)}
                    placeholder="e.g., Contract, Legal Brief, Memorandum"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{ 
                      backgroundColor: 'var(--background)', 
                      borderColor: 'var(--border)',
                      color: 'var(--foreground)'
                    }}
                  />
                </div>

                {/* Output Format */}
                <div>
                  <label className="block text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>
                    Output Format
                  </label>
                  <select
                    value={outputFormat}
                    onChange={(e) => setOutputFormat(e.target.value as 'markdown' | 'html' | 'text')}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{ 
                      backgroundColor: 'var(--background)', 
                      borderColor: 'var(--border)',
                      color: 'var(--foreground)'
                    }}
                  >
                    <option value="markdown">Markdown</option>
                    <option value="html">HTML</option>
                    <option value="text">Plain Text</option>
                  </select>
                </div>

                {/* Options */}
                {mode !== 'summarize' && (
                  <div className="space-y-3">
                    <label className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={includeReferences}
                        onChange={(e) => setIncludeReferences(e.target.checked)}
                        className="rounded"
                      />
                      <span className="text-sm" style={{ color: 'var(--foreground)' }}>
                        Include references to source documents
                      </span>
                    </label>

                    {mode === 'redraft' && (
                      <label className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={preserveStructure}
                          onChange={(e) => setPreserveStructure(e.target.checked)}
                          className="rounded"
                        />
                        <span className="text-sm" style={{ color: 'var(--foreground)' }}>
                          Preserve original document structure
                        </span>
                      </label>
                    )}
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-4 px-6 rounded-xl font-semibold text-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                  style={{ 
                    backgroundColor: '#ffffff',
                    color: '#000000',
                    border: '2px solid #e5e7eb',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
                  }}
                  onMouseEnter={(e) => {
                    if (!e.currentTarget.disabled) {
                      e.currentTarget.style.backgroundColor = '#f9fafb'
                      e.currentTarget.style.borderColor = '#d1d5db'
                      e.currentTarget.style.transform = 'translateY(-2px)'
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!e.currentTarget.disabled) {
                      e.currentTarget.style.backgroundColor = '#ffffff'
                      e.currentTarget.style.borderColor = '#e5e7eb'
                      e.currentTarget.style.transform = 'translateY(0px)'
                    }
                  }}
                >
                  {isProcessing ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Processing Document...
                    </div>
                  ) : (
                    `Process Document`
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Results */}
          <div className="space-y-6">
            {result && (
              <div className="rounded-2xl border p-6 shadow-sm" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>Result</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={() => copyToClipboard(
                        mode === 'summarize' ? result.data.summary : 
                        mode === 'draft' ? result.data.draftedDocument : 
                        result.data.redraftedDocument
                      )}
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={downloadResult}
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Document Info */}
                  <div className="text-sm space-y-2" style={{ color: 'var(--muted-foreground)' }}>
                    <div><strong>Type:</strong> {result.data.documentType || 'General Document'}</div>
                    <div><strong>Format:</strong> {result.data.outputFormat || 'markdown'}</div>
                    {result.data.totalSourceDocuments && (
                      <div><strong>Source Documents:</strong> {result.data.totalSourceDocuments}</div>
                    )}
                    {result.data.totalReferenceDocuments && (
                      <div><strong>Reference Documents:</strong> {result.data.totalReferenceDocuments}</div>
                    )}
                  </div>

                  {/* Document Content */}
                  <div className="border rounded-lg p-4 max-h-96 overflow-y-auto" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                    <pre className="whitespace-pre-wrap text-sm" style={{ color: 'var(--foreground)' }}>
                      {mode === 'summarize' ? result.data.summary : 
                       mode === 'draft' ? result.data.draftedDocument : 
                       result.data.redraftedDocument}
                    </pre>
                  </div>

                  {/* Usage Info */}
                  {result.data.usage && (
                    <div className="text-xs text-gray-500">
                      <div>Model: {result.data.model}</div>
                      <div>Tokens: {result.data.usage.totalTokens} (Input: {result.data.usage.inputTokens}, Output: {result.data.usage.outputTokens})</div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Instructions */}
            <div className="rounded-2xl border p-6 shadow-sm" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--foreground)' }}>How to Use</h3>
              <div className="space-y-3 text-sm" style={{ color: 'var(--muted-foreground)' }}>
                <div>
                  <strong>Draft New:</strong> Create a new document from scratch using source documents as reference material.
                </div>
                <div>
                  <strong>Redraft:</strong> Modify an existing document based on new requirements and reference materials.
                </div>
                <div>
                  <strong>Summarize:</strong> Create a concise summary of a single document.
                </div>
                <div className="mt-4 p-3 rounded-lg" style={{ backgroundColor: 'var(--accent)' }}>
                  <strong>Note:</strong> S3 URLs should be in the format: <code>s3://bucket-name/path/to/file.pdf</code>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
