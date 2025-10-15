'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLogout, useIsAuthenticated } from '@/features/auth'
import { useTranslation, useLanguageDetection, useSupportedLanguages, useDocumentTranslation, useTextTranslator } from '@/features/translation'
import { useTextExtractor } from '@/features/documents/hooks'
import { getErrorMessage } from '@/lib/errorMessages'
import { toast } from 'react-hot-toast'
import { 
  LogOut, 
  Languages, 
  ArrowRightLeft,
  Copy,
  Download,
  Upload,
  Loader2,
  Check,
  ArrowLeft
} from 'lucide-react'

interface ErrorInfo {
  title: string;
  message: string;
  suggestion?: string;
  icon?: string;
}

const ErrorDisplay = ({ error, onRetry, onDismiss }: {
  error: ErrorInfo;
  onRetry?: () => void;
  onDismiss?: () => void;
}) => {
  return (
    <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
      <div className="flex items-start gap-3">
        <div className="text-2xl">{error.icon}</div>
        <div className="flex-1">
          <h3 className="font-semibold text-destructive mb-1">{error.title}</h3>
          <p className="text-sm text-muted-foreground mb-2">{error.message}</p>
          {error.suggestion && (
            <p className="text-xs text-muted-foreground mb-3">{error.suggestion}</p>
          )}
          <div className="flex gap-2">
            {onRetry && (
              <button
                onClick={onRetry}
                className="text-xs bg-destructive/20 hover:bg-destructive/30 text-destructive px-3 py-1 rounded transition-colors"
              >
                Try Again
              </button>
            )}
            {onDismiss && (
              <button
                onClick={onDismiss}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default function TranslatePage() {
  const { logout } = useLogout()
  const { isAuthenticated, isLoading: authLoading, user } = useIsAuthenticated()
  const { 
    isTranslating, 
    translationResult, 
    error: translationError, 
    translateText: translateTextDirect, 
    clearResult: clearTranslation 
  } = useTranslation()
  const { 
    isDetecting, 
    detectionResult, 
    error: detectionError, 
    detectLanguage, 
    clearResult: clearDetection 
  } = useLanguageDetection()
  const { 
    languages, 
    isLoading: languagesLoading, 
    error: languagesError, 
    fetchLanguages 
  } = useSupportedLanguages()
  const { 
    isTranslating: isDocumentTranslating, 
    translationResult: documentTranslationResult, 
    error: documentTranslationError, 
    translateDocument, 
    clearResult: clearDocumentTranslation 
  } = useDocumentTranslation()
  const { 
    isTranslating: isTextTranslating, 
    translationResult: textTranslationResult, 
    error: textTranslationError, 
    translateText, 
    clearResult: clearTextTranslation 
  } = useTextTranslator()
  const textExtractor = useTextExtractor()
  
  const [inputText, setInputText] = useState('')
  const [outputText, setOutputText] = useState('')
  const [sourceLanguage, setSourceLanguage] = useState('en')
  const [targetLanguage, setTargetLanguage] = useState('ko')
  const [copied, setCopied] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [extractedText, setExtractedText] = useState('')
  const [currentStep, setCurrentStep] = useState<'idle' | 'extracting' | 'translating'>('idle')
  const [userFriendlyError, setUserFriendlyError] = useState<any>(null)

  // Debug authentication status
  useEffect(() => {
    console.log('🔐 Auth Status:', { isAuthenticated, authLoading, user })
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token')
      console.log('🔑 Token exists:', !!token)
    }
  }, [isAuthenticated, authLoading, user])

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      console.log('🚫 User not authenticated, redirecting to login')
      window.location.href = '/login'
    }
  }, [isAuthenticated, authLoading])

  // Load supported languages on component mount
  useEffect(() => {
    if (isAuthenticated) {
      fetchLanguages()
    }
  }, [fetchLanguages, isAuthenticated])

  // Update output text when translation result changes
  useEffect(() => {
    if (translationResult?.data.translatedText) {
      setOutputText(translationResult.data.translatedText)
    }
  }, [translationResult])

  const handleTranslate = async () => {
    if (!inputText.trim()) return

    try {
      await translateTextDirect(inputText, sourceLanguage, targetLanguage, {
        preserveFormatting: true,
        includeConfidence: true
      })
    } catch (error) {
      console.error('Translation error:', error)
      alert('Failed to translate text. Please try again.')
    }
  }

  const swapLanguages = () => {
    const tempLang = sourceLanguage
    setSourceLanguage(targetLanguage)
    setTargetLanguage(tempLang)
    
    // Also swap the text
    const tempText = inputText
    setInputText(outputText)
    setOutputText(tempText)
  }

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy text:', error)
    }
  }

  const downloadTranslation = () => {
    if (outputText) {
      const blob = new Blob([outputText], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'translation.txt'
      a.click()
      URL.revokeObjectURL(url)
    }
  }

  const clearAll = () => {
    setInputText('')
    setOutputText('')
    setExtractedText('')
    setCurrentStep('idle')
    setUserFriendlyError(null)
    clearTranslation()
    clearDetection()
    clearDocumentTranslation()
    clearTextTranslation()
  }

  const handleError = (error: any) => {
    console.error('Translation error:', error);
    const errorInfo = getErrorMessage(error);
    setUserFriendlyError(errorInfo);
    toast.error(errorInfo.title);
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    console.log('📁 File upload triggered:', event.target.files)
    const file = event.target.files?.[0]
    if (!file) {
      console.log('❌ No file selected')
      return
    }

    console.log('📄 File selected:', {
      name: file.name,
      type: file.type,
      size: file.size
    })

    // Check file size (10MB limit)
    const MAX_FILE_SIZE = 10 * 1024 * 1024
    if (file.size > MAX_FILE_SIZE) {
      console.log('❌ File too large:', file.size, 'bytes')
      const errorInfo = getErrorMessage({ message: `File size must be less than ${MAX_FILE_SIZE / (1024 * 1024)}MB` });
      setUserFriendlyError(errorInfo);
      toast.error(errorInfo.title);
      return
    }

    // Check file type
    const allowedTypes = [
      'text/plain',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/rtf'
    ]
    
    if (!allowedTypes.includes(file.type)) {
      const errorInfo = getErrorMessage({ message: 'Only PDF, DOC, DOCX, TXT, and RTF files are supported' });
      setUserFriendlyError(errorInfo);
      toast.error(errorInfo.title);
      return
    }

    setSelectedFile(file)
    setIsProcessing(true)
    setCurrentStep('idle')
    setUserFriendlyError(null)
    clearDocumentTranslation()
    clearTextTranslation()

    try {
      // For text files, read directly
      if (file.type === 'text/plain') {
        const reader = new FileReader()
        reader.onload = (e) => {
          const text = e.target?.result as string
          setInputText(text)
          setExtractedText(text)
          setIsProcessing(false)
        }
        reader.readAsText(file)
      } else {
        // Two-step process for document translation
        console.log('📄 Starting two-step document translation...', {
          fileName: file.name,
          sourceLanguage,
          targetLanguage
        })
        
        // Step 1: Extract text from document
        setCurrentStep('extracting')
        console.log('🔍 Step 1: Extracting text...')
        
        const extractResult = await textExtractor.mutateAsync(file)
        setExtractedText(extractResult.data.text)
        setInputText(extractResult.data.text)
        console.log('✅ Text extracted:', extractResult.data.textLength, 'characters')
        
        // Step 2: Translate the extracted text
        setCurrentStep('translating')
        console.log('🌐 Step 2: Translating text...')
        
        const translationResult = await translateText(
          extractResult.data.text,
          sourceLanguage,
          targetLanguage,
          file.name
        )
        
        console.log('✅ Translation completed:', translationResult.data.translatedLength, 'characters')
        
        if (translationResult.success && translationResult.data) {
          setOutputText(translationResult.data.translatedText)
        } else {
          console.error('❌ Translation failed:', translationResult)
        }
        setIsProcessing(false)
      }
    } catch (error) {
      handleError(error);
      setIsProcessing(false)
      setCurrentStep('idle')
    }
  }

  // Show loading state while checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>Loading...</p>
        </div>
      </div>
    )
  }

  // Show login prompt if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Languages className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-2xl font-bold mb-2">Authentication Required</h1>
          <p className="text-muted-foreground mb-4">Please log in to use the translation features.</p>
          <Button onClick={() => window.location.href = '/login'}>
            Go to Login
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen bg-background">
      {/* Top actions */}
      <div className="absolute left-6 top-6 z-20">
        <Button variant="glass" size="sm" onClick={() => window.location.href = '/dashboard'} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Button>
      </div>
      <div className="absolute right-6 top-6 z-20">
        <Button variant="glass" size="sm" onClick={logout} className="gap-2">
          <LogOut className="h-4 w-4" />
          Logout
        </Button>
      </div>

      {/* Background accents */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 right-0 h-80 w-80 rounded-full blur-3xl opacity-30 bg-gradient-accent" />
        <div className="absolute -bottom-24 left-0 h-72 w-72 rounded-full blur-3xl opacity-20 bg-gradient-primary" />
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-6 md:px-8 pt-12 md:pt-16">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="p-3 rounded-full bg-primary/10">
              <Languages className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl font-bold">Translate Text</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Translate text between multiple languages using advanced AI translation models
          </p>
        </div>

        <div className="space-y-6">
          {/* Language Selection */}
          <div className="bg-card/50 backdrop-blur-sm border border-border/30 rounded-xl p-6">
            <h2 className="text-lg font-semibold mb-4">Language Selection</h2>
            <div className="flex items-center gap-4">
              {/* Source Language */}
              <div className="flex-1">
                <label className="text-sm font-medium text-muted-foreground mb-2 block">
                  From
                </label>
                <select
                  value={sourceLanguage}
                  onChange={(e) => setSourceLanguage(e.target.value)}
                  className="w-full p-3 border border-border/30 rounded-lg bg-background"
                  disabled={languagesLoading}
                >
                  {languagesLoading ? (
                    <option>Loading languages...</option>
                  ) : (
                    languages.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.flag} {lang.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Swap Button */}
              <div className="flex items-end">
                <Button
                  variant="default"
                  size="sm"
                  onClick={swapLanguages}
                  className="gap-2"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                  Swap
                </Button>
              </div>

              {/* Target Language */}
              <div className="flex-1">
                <label className="text-sm font-medium text-muted-foreground mb-2 block">
                  To
                </label>
                <select
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                  className="w-full p-3 border border-border/30 rounded-lg bg-background"
                  disabled={languagesLoading}
                >
                  {languagesLoading ? (
                    <option>Loading languages...</option>
                  ) : (
                    languages.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.flag} {lang.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Translation Interface */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Input Section */}
            <div className="space-y-4">
              <div className="bg-card/50 backdrop-blur-sm border border-border/30 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">
                    {languages.find(l => l.code === sourceLanguage)?.flag} 
                    {' '}
                    {languages.find(l => l.code === sourceLanguage)?.name || 'Unknown'}
                  </h2>
                  <div className="flex gap-2">
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.rtf"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="file-upload"
                      disabled={isProcessing || isDocumentTranslating}
                      style={{ display: 'none' }}
                    />
                    <label htmlFor="file-upload" onClick={() => console.log('🔘 Label clicked')}>
                      <Button 
                        size="sm" 
                        variant="default" 
                        className="gap-2"
                        disabled={isProcessing || isDocumentTranslating || isTextTranslating}
                        title="Upload PDF, DOC, DOCX, TXT, or RTF files (Max 10MB, 200k characters)"
                        onClick={(e) => {
                          e.preventDefault()
                          console.log('🔘 Upload button clicked')
                          document.getElementById('file-upload')?.click()
                        }}
                      >
                        {isProcessing || isDocumentTranslating || isTextTranslating ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        {isProcessing || isDocumentTranslating || isTextTranslating ? (
                          currentStep === 'extracting' ? 'Extracting...' : 
                          currentStep === 'translating' ? 'Translating...' : 
                          'Processing...'
                        ) : 'Upload'}
                      </Button>
                    </label>
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => copyToClipboard(inputText)}
                      className="gap-2"
                    >
                      <Copy className="w-4 h-4" />
                      Copy
                    </Button>
                  </div>
                </div>
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Enter text to translate... (Max 100,000 characters)"
                  className="w-full h-64 p-4 border border-border/30 rounded-lg bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
                  maxLength={100000}
                />
                <div className="flex justify-between items-center mt-2 text-xs text-muted-foreground">
                  <span className={inputText.length > 80000 ? 'text-orange-500' : inputText.length > 90000 ? 'text-red-500' : ''}>
                    {inputText.length.toLocaleString()} / 100,000 characters
                  </span>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => setInputText('')}
                    className="text-destructive hover:text-destructive"
                  >
                    Clear
                  </Button>
                </div>
              </div>
            </div>

            {/* Output Section */}
            <div className="space-y-4">
              <div className="bg-card/50 backdrop-blur-sm border border-border/30 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">
                    {languages.find(l => l.code === targetLanguage)?.flag} 
                    {' '}
                    {languages.find(l => l.code === targetLanguage)?.name || 'Unknown'}
                  </h2>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => copyToClipboard(outputText)}
                      className="gap-2"
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copied ? 'Copied!' : 'Copy'}
                    </Button>
                    <Button
                      size="sm"
                      variant="default"
                      onClick={downloadTranslation}
                      className="gap-2"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </Button>
                  </div>
                </div>
                <div className="w-full h-64 p-4 border border-border/30 rounded-lg bg-muted/20 overflow-y-auto">
                  {userFriendlyError ? (
                    <ErrorDisplay 
                      error={userFriendlyError}
                      onRetry={() => {
                        setUserFriendlyError(null);
                        if (selectedFile) {
                          handleFileUpload({ target: { files: [selectedFile] } } as any);
                        } else if (inputText) {
                          handleTranslate();
                        }
                      }}
                      onDismiss={() => {
                        setUserFriendlyError(null);
                      }}
                    />
                  ) : translationError || documentTranslationError ? (
                    <div className="flex items-center justify-center h-full text-destructive">
                      <div className="text-center">
                        <Languages className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="font-medium">Translation Error</p>
                        <p className="text-sm text-muted-foreground mt-1">{translationError || documentTranslationError}</p>
                      </div>
                    </div>
                  ) : outputText ? (
                    <div>
                      <pre className="whitespace-pre-wrap text-sm leading-relaxed">
                        {outputText}
                      </pre>
                      {(translationResult?.data || documentTranslationResult?.data) && (
                        <div className="mt-4 p-3 bg-muted/30 rounded-lg">
                          <h4 className="text-sm font-medium mb-2">Translation Details:</h4>
                          <div className="text-xs text-muted-foreground space-y-1">
                            <p>Source: {(translationResult?.data || documentTranslationResult?.data)?.sourceLanguage}</p>
                            <p>Target: {(translationResult?.data || documentTranslationResult?.data)?.targetLanguage}</p>
                            {translationResult?.data?.confidence && (
                              <p>Confidence: {(translationResult.data.confidence * 100).toFixed(1)}%</p>
                            )}
                            {translationResult?.data?.processingTime && (
                              <p>Processing Time: {translationResult.data.processingTime}</p>
                            )}
                            {(documentTranslationResult?.data as any)?.fileName && (
                              <p>File: {(documentTranslationResult?.data as any).fileName}</p>
                            )}
                            {(documentTranslationResult?.data as any)?.chunksProcessed && (
                              <p>Chunks Processed: {(documentTranslationResult?.data as any).chunksProcessed}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      <div className="text-center">
                        <Languages className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>Translation will appear here</p>
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex justify-between items-center mt-2 text-xs text-muted-foreground">
                  <span>{outputText.length} characters</span>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => setOutputText('')}
                    className="text-destructive hover:text-destructive"
                  >
                    Clear
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-center gap-4">
            <Button
              onClick={handleTranslate}
              disabled={!inputText.trim() || isTranslating}
              className="gap-2"
              size="lg"
            >
              {isTranslating ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Languages className="w-5 h-5" />
              )}
              {isTranslating ? 'Translating...' : 'Translate'}
            </Button>
            <Button
              onClick={clearAll}
              variant="default"
              className="gap-2"
              size="lg"
            >
              Clear All
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
