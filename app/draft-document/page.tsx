'use client'

import React, { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, FileText, Upload, Download, Copy, CheckCircle2, AlertTriangle, Loader2, Link, FileUp } from 'lucide-react'
import toast from 'react-hot-toast'
import { useDraftDocument, useRedraftDocument } from '@/features/documents'
import { useTextExtractor } from '@/features/documents/hooks'
import { documentProcessingClient } from '@/shared/api/apiClient'

type DraftMode = 'draft' | 'redraft'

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
  
  // Text extraction states
  const [extractedText, setExtractedText] = useState<string>('')
  const [isExtracting, setIsExtracting] = useState(false)
  const [extractionProgress, setExtractionProgress] = useState(0)
  
  // Hooks
  const draftDocument = useDraftDocument()
  const redraftDocument = useRedraftDocument()
  const textExtractor = useTextExtractor()

  const extractTextFromFile = async (file: File) => {
    console.log('🔍 Starting text extraction for:', file.name)
    setIsExtracting(true)
    setExtractionProgress(0)
    setExtractedText('')

    try {
      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setExtractionProgress(prev => {
          if (prev >= 90) return prev
          return prev + Math.random() * 10
        })
      }, 500)

      const result = await textExtractor.mutateAsync(file)
      
      clearInterval(progressInterval)
      setExtractionProgress(100)
      setExtractedText(result.data.text)
      
      toast.success('Text extracted successfully!')
      console.log('✅ Text extraction completed:', result.data.textLength, 'characters')
    } catch (error: any) {
      console.error('❌ Text extraction failed:', error)
      toast.error('Failed to extract text from file')
      setExtractedText('')
    } finally {
      setIsExtracting(false)
      setTimeout(() => setExtractionProgress(0), 1000)
    }
  }



  // File upload handlers
  const handleFileUpload = async (files: FileList | null, type: 'source' | 'original' | 'reference') => {
    if (!files) return

    const fileArray = Array.from(files)
    
    if (type === 'source') {
      setUploadedFiles(prev => [...prev, ...fileArray])
      toast.success(`Added ${fileArray.length} file(s)`)
      // Extract text from the first source file for drafting
      if (fileArray.length > 0) {
        await extractTextFromFile(fileArray[0])
      }
    } else if (type === 'original') {
      setOriginalFile(fileArray[0])
      toast.success(`Selected original document: ${fileArray[0].name}`)
      // Extract text from original file for redrafting
      await extractTextFromFile(fileArray[0])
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
      setExtractedText('')
      setIsExtracting(false)
      setExtractionProgress(0)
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
      let finalReferenceS3Urls: string[] = []

      if (mode === 'draft') {
        // Check if we have extracted text from uploaded file
        if (!extractedText.trim()) {
          toast.error('Please upload a file to extract text from')
          return
        }

        // Use extracted text as the main content
        response = await draftDocument.mutateAsync({
          s3Urls: [], // No S3 URLs needed
          context: `${context}\n\nExtracted text from uploaded file:\n${extractedText}`,
          instructions,
          documentType: documentType || undefined,
          outputFormat,
          includeReferences
        })
      } else if (mode === 'redraft') {
        // Check if we have extracted text from uploaded file
        if (!extractedText.trim()) {
          toast.error('Please upload a file to extract text from')
          return
        }

        // Upload reference files if provided
        if (referenceFiles.length > 0) {
          toast('Uploading reference files...', { icon: '📤' })
          const uploadedReferenceS3Keys = await Promise.all(
            referenceFiles.map(file => uploadFileToS3(file))
          )
          finalReferenceS3Urls = uploadedReferenceS3Keys
        }

        response = await redraftDocument.mutateAsync({
          originalDocumentS3Key: '', // No original S3 key needed
          referenceS3Urls: finalReferenceS3Urls,
          context: `${context}\n\nExtracted text from uploaded file:\n${extractedText}`,
          instructions,
          documentType: documentType || undefined,
          outputFormat,
          includeReferences,
          preserveStructure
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

    const content = mode === 'draft' ? result.data.draftedDocument : 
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
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { value: 'draft', label: 'Draft New Document', desc: 'Create a new document from source materials', icon: '📝' },
                    { value: 'redraft', label: 'Redraft Document', desc: 'Modify an existing document', icon: '✏️' }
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
                      Source Document * (Upload a file to extract text from)
                    </label>
                    
                    {/* File Upload Section */}
                    <div className="mb-4 p-4 border-2 border-dashed rounded-lg" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--accent)' }}>
                      <div className="text-center">
                        <FileUp className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--muted-foreground)' }} />
                        <p className="text-sm mb-3" style={{ color: 'var(--foreground)' }}>Upload a PDF file to extract text from</p>
                        <div className="flex gap-2 justify-center">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
                          >
                            <Upload className="w-4 h-4 mr-1 inline" />
                            Upload File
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

                    {/* Text Extraction Progress */}
                    {isExtracting && (
                      <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="flex items-center gap-3 mb-2">
                          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                          <span className="text-sm font-medium text-blue-800">Extracting text from document...</span>
                        </div>
                        <div className="w-full bg-blue-200 rounded-full h-2">
                          <div 
                            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${extractionProgress}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-blue-600 mt-1">Processing document content...</p>
                      </div>
                    )}

                    {/* Extracted Text Preview */}
                    {extractedText && !isExtracting && (
                      <div className="mb-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-sm font-medium text-gray-800">Extracted Text Preview</h4>
                          <span className="text-xs text-gray-500">{extractedText.length} characters</span>
                        </div>
                        <div className="max-h-32 overflow-y-auto">
                          <p className="text-xs text-gray-700 leading-relaxed">
                            {extractedText.substring(0, 300)}
                            {extractedText.length > 300 && '...'}
                          </p>
                        </div>
                      </div>
                    )}

                  </div>
                )}

                {/* Original Document for Redraft/Summarize */}
                {mode === 'redraft' && (
                  <div>
                    <label className="block text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>
                      Original Document * (Upload file or provide S3 URL)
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

                  </div>
                )}

                {/* Reference Documents for Redraft Mode */}
                {mode === 'redraft' && (
                  <div>
                    <label className="block text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>
                      Reference Documents (Optional - Upload files for context)
                    </label>
                    
                    {/* File Upload Section */}
                    <div className="mb-4 p-4 border-2 border-dashed rounded-lg" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--accent)' }}>
                      <div className="text-center">
                        <FileUp className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--muted-foreground)' }} />
                        <p className="text-sm mb-3" style={{ color: 'var(--foreground)' }}>Upload PDF files for reference context</p>
                        <div className="flex gap-2 justify-center">
                          <button
                            type="button"
                            onClick={() => referenceFileInputRef.current?.click()}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
                          >
                            <Upload className="w-4 h-4 mr-1 inline" />
                            Upload Files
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

                {/* Options - only show for draft mode */}
                {mode === 'draft' && (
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

                  </div>
                )}

                {/* Redraft-specific options */}
                {mode === 'redraft' && (
                  <div className="space-y-3">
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
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isProcessing || isExtracting}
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
                  ) : isExtracting ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Extracting Text...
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
                      {mode === 'draft' ? result.data.draftedDocument : 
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
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
