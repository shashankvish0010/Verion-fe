'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { 
  FileText, 
  Upload, 
  Download, 
  ArrowLeft, 
  CheckCircle, 
  AlertCircle,
  X,
  Loader2
} from 'lucide-react';
import { useSummarizeFile, useSummaryStatus, useUserSummaries } from '@/features/documents/hooks';
import { toast } from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorMessages';

interface FileWithPreview extends File {
  id: string;
  preview?: string;
  uploadItemId?: string;
}

interface SummaryData {
  summary: string | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error: string | null;
  updatedAt: Date | null;
}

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

export default function DocumentSummarizerPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<FileWithPreview | null>(null);
  const [summary, setSummary] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStep, setCurrentStep] = useState<'idle' | 'uploading' | 'processing'>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string>('');
  const [userFriendlyError, setUserFriendlyError] = useState<any>(null);
  const [uploadItemId, setUploadItemId] = useState<string | null>(null);

  const summarizeFile = useSummarizeFile();
  const { data: summaryStatus, isLoading: isSummaryLoading } = useSummaryStatus(uploadItemId || '');
  const { data: userSummaries, isError: summariesError } = useUserSummaries();

  // Check authentication on mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
    }
  }, [router]);

  // Monitor summary status and update UI (polls every 5 seconds)
  useEffect(() => {
    if (summaryStatus?.data) {
      const { summary, status, error, updatedAt } = summaryStatus.data;
      
      console.log('📊 Summary status update:', { status, updatedAt });
      
      if (status === 'completed' && summary) {
        setSummary(summary);
        setProgress(100);
        setIsProcessing(false);
        setCurrentStep('idle');
        toast.success('Document summary completed!');
      } else if (status === 'failed') {
        setError(error || 'Summary generation failed');
        setIsProcessing(false);
        setCurrentStep('idle');
        toast.error('Summary generation failed');
      } else if (status === 'processing') {
        setIsProcessing(true);
        setCurrentStep('processing');
        // Animate progress between 50-90% while processing
        setProgress((prev) => Math.min(prev + 5, 90));
      }
    }
  }, [summaryStatus]);

  // File size limit: 10MB
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const ALLOWED_TYPES = [
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/rtf',
    'text/csv'
  ];

  const validateFile = (file: File): string | null => {
    if (file.size > MAX_FILE_SIZE) {
      return `File size must be less than ${MAX_FILE_SIZE / (1024 * 1024)}MB`;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Only PDF, DOC, DOCX, TXT, CSV, and RTF files are supported';
    }
    return null;
  };

  const handleError = (error: any) => {
    console.error('Document processing error:', error);
    const errorInfo = getErrorMessage(error);
    setUserFriendlyError(errorInfo);
    setError(error?.message || 'Failed to process document');
    toast.error(errorInfo.title);
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  }, []);

  const handleFileSelect = (file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      const errorInfo = getErrorMessage({ message: validationError });
      setUserFriendlyError(errorInfo);
      toast.error(errorInfo.title);
      return;
    }

    const fileWithPreview: FileWithPreview = Object.assign(file, {
      id: Math.random().toString(36).substr(2, 9),
    });

    setSelectedFile(fileWithPreview);
    setSummary('');
    setError('');
    setUserFriendlyError(null);
    setCurrentStep('idle');
    setUploadItemId(null);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const onPick = () => fileInputRef.current?.click();

  const handleSummarize = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    setProgress(0);
    setError('');
    setSummary('');
    setUserFriendlyError(null);

    try {
      // Upload file and start summarization in one step
      setCurrentStep('uploading');
      setProgress(20);
      
      const result = await summarizeFile.mutateAsync(selectedFile);
      const newUploadItemId = result.data.uploadItemId;
      
      setUploadItemId(newUploadItemId);
      setProgress(50);
      setCurrentStep('processing');
      
      // The polling will automatically start once uploadItemId is set
      
    } catch (error: any) {
      handleError(error);
      setIsProcessing(false);
      setCurrentStep('idle');
    }
  };

  const handleDownload = () => {
    if (!summary) return;

    const blob = new Blob([summary], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `summary-${selectedFile?.name || 'document'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setSelectedFile(null);
    setSummary('');
    setError('');
    setUserFriendlyError(null);
    setProgress(0);
    setCurrentStep('idle');
    setUploadItemId(null);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };


  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Header */}
      <div className="w-full border-b border-border bg-background flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-sm font-medium">Back</span>
          </button>
          <h1 className="text-lg font-semibold text-foreground">Document Summarizer</h1>
        </div>
        <div className="text-sm text-muted-foreground">
          Upload a document to get an AI-powered summary
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="container mx-auto px-6 py-6 max-w-4xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Upload Section */}
          <div className="rounded-2xl bg-card p-6 shadow-lg">
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <Upload className="w-5 h-5" />
                Upload Document
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Drag and drop a document or click to browse. Max size: 10MB
              </p>
            </div>
              {!selectedFile ? (
                <div
                  className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                    dragActive
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  }`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                >
                  <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-lg font-medium mb-2">Drop your document here</p>
                  <p className="text-sm text-muted-foreground mb-4">
                    or click to browse files
                  </p>
                   <input
                     ref={fileInputRef}
                     type="file"
                     accept=".pdf,.doc,.docx,.txt,.csv,.rtf"
                     onChange={handleFileInput}
                     className="hidden"
                   />
                   <Button 
                     type="button"
                     onClick={onPick}
                   >
                     Choose File
                   </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                    <FileText className="w-8 h-8 text-primary" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{selectedFile.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                    <Button
                      variant="glass"
                      size="sm"
                      onClick={handleClear}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>

                  {isProcessing && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>
                          {currentStep === 'uploading' && 'Uploading document...'}
                          {currentStep === 'processing' && 'Generating summary...'}
                          {currentStep === 'idle' && 'Processing...'}
                        </span>
                        <span>{Math.round(progress)}%</span>
                      </div>
                      <Progress value={progress} className="w-full" />
                      <div className="text-xs text-muted-foreground">
                        {currentStep === 'uploading' && 'Sending your document to the server...'}
                        {currentStep === 'processing' && (
                          <div className="flex items-center gap-2">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            AI is extracting text and generating summary... (Checking status every 5 seconds)
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <Button
                    onClick={handleSummarize}
                    disabled={isProcessing}
                    className="w-full"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <FileText className="w-4 h-4 mr-2" />
                        Summarize Document
                      </>
                    )}
                  </Button>
                </div>
              )}
          </div>

          {/* Results Section */}
          <div className="rounded-2xl bg-card p-6 shadow-lg">
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Summary
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                AI-generated summary of your document
              </p>
            </div>
              {userFriendlyError ? (
                <ErrorDisplay 
                  error={userFriendlyError}
                  onRetry={() => {
                    setUserFriendlyError(null);
                    setError('');
                    if (selectedFile) {
                      handleSummarize();
                    }
                  }}
                  onDismiss={() => {
                    setUserFriendlyError(null);
                    setError('');
                  }}
                />
              ) : summary ? (
                <div className="space-y-4">
                  <div className="p-4 bg-muted/50 rounded-lg">
                    <p className="text-sm whitespace-pre-wrap">{summary}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleDownload}
                      variant="glass"
                      className="w-full"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download Summary
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Upload a document to see its summary here</p>
                </div>
              )}
          </div>
        </div>

        {/* Previous Summaries Section */}
        {userSummaries?.data && userSummaries.data.length > 0 && !summariesError && (
          <div className="mt-8 rounded-2xl bg-card p-6 shadow-lg">
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Previous Summaries
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Your previously generated document summaries
              </p>
            </div>
              <div className="space-y-4">
                {userSummaries?.data?.map((summaryItem: any) => (
                  <div key={summaryItem.id} className="rounded-lg p-4 bg-muted/50">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium truncate">{summaryItem.fileName}</h4>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-1 rounded ${
                          summaryItem.status === 'completed' ? 'bg-green-100 text-green-800' :
                          summaryItem.status === 'processing' ? 'bg-blue-100 text-blue-800' :
                          summaryItem.status === 'failed' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {summaryItem.status}
                        </span>
                        {summaryItem.updatedAt && (
                          <span className="text-xs text-muted-foreground">
                            {new Date(summaryItem.updatedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                    {summaryItem.status === 'completed' && summaryItem.summary && (
                      <div className="text-sm text-muted-foreground">
                        <p className="line-clamp-3">{summaryItem.summary}</p>
                      </div>
                    )}
                    {summaryItem.status === 'failed' && summaryItem.error && (
                      <div className="text-sm text-red-600">
                        <p>Error: {summaryItem.error}</p>
                      </div>
                    )}
                    {summaryItem.status === 'processing' && (
                      <div className="text-sm text-blue-600">
                        <p>Summary is being generated...</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
          </div>
        )}

        {/* File Type Support */}
        <div className="mt-8 rounded-2xl bg-card p-6 shadow-lg">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-foreground">Supported File Types</h2>
          </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>PDF</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>DOC</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>DOCX</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>XLS</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>XLSX</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>ICS</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>TXT</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>CSV</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>TIF</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>TIFF</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>JPG</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>JPEG</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>PNG</span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Maximum file size: 10MB. Large documents will be processed in chunks for optimal performance.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
