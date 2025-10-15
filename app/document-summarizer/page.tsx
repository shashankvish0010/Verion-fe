'use client';

import { useState, useCallback, useRef } from 'react';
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
import { useTextExtractor, useTextSummarizer } from '@/features/documents/hooks';
import { toast } from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorMessages';

interface FileWithPreview extends File {
  id: string;
  preview?: string;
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
  const [extractedText, setExtractedText] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStep, setCurrentStep] = useState<'idle' | 'extracting' | 'summarizing'>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string>('');
  const [userFriendlyError, setUserFriendlyError] = useState<any>(null);

  const textExtractor = useTextExtractor();
  const textSummarizer = useTextSummarizer();

  // File size limit: 10MB
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const ALLOWED_TYPES = [
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/rtf'
  ];

  const validateFile = (file: File): string | null => {
    if (file.size > MAX_FILE_SIZE) {
      return `File size must be less than ${MAX_FILE_SIZE / (1024 * 1024)}MB`;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Only PDF, DOC, DOCX, TXT, and RTF files are supported';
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
    setExtractedText('');
    setSummary('');
    setError('');
    setUserFriendlyError(null);
    setCurrentStep('idle');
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
    setExtractedText('');

    try {
      // Step 1: Extract text from document
      setCurrentStep('extracting');
      setProgress(10);
      
      const extractResult = await textExtractor.mutateAsync(selectedFile);
      setExtractedText(extractResult.data.text);
      setProgress(50);
      
      // Step 2: Summarize the extracted text
      setCurrentStep('summarizing');
      setProgress(60);
      
      const summaryResult = await textSummarizer.mutateAsync({
        text: extractResult.data.text,
        fileName: selectedFile.name
      });
      
      setSummary(summaryResult.data.summary);
      setProgress(100);
      
    } catch (error: any) {
      handleError(error);
    } finally {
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
    setExtractedText('');
    setSummary('');
    setError('');
    setUserFriendlyError(null);
    setProgress(0);
    setCurrentStep('idle');
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border/30">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="glass"
              size="sm"
              onClick={() => router.back()}
              className="gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Document Summarizer</h1>
              <p className="text-sm text-muted-foreground">
                Upload a document to get an AI-powered summary
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Upload Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="w-5 h-5" />
                Upload Document
              </CardTitle>
              <CardDescription>
                Drag and drop a document or click to browse. Max size: 10MB
              </CardDescription>
            </CardHeader>
            <CardContent>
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
                     accept=".pdf,.doc,.docx,.txt,.rtf"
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
                          {currentStep === 'extracting' && 'Extracting text from document...'}
                          {currentStep === 'summarizing' && 'Generating summary...'}
                          {currentStep === 'idle' && 'Processing...'}
                        </span>
                        <span>{Math.round(progress)}%</span>
                      </div>
                      <Progress value={progress} className="w-full" />
                      <div className="text-xs text-muted-foreground">
                        {currentStep === 'extracting' && 'This may take a moment for complex documents with OCR...'}
                        {currentStep === 'summarizing' && 'Analyzing extracted text...'}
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
            </CardContent>
          </Card>

          {/* Results Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Summary
              </CardTitle>
              <CardDescription>
                AI-generated summary of your document
              </CardDescription>
            </CardHeader>
            <CardContent>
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
                      className="flex-1"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download Summary
                    </Button>
                    {extractedText && (
                      <Button
                        onClick={() => {
                          const blob = new Blob([extractedText], { type: 'text/plain' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `extracted-text-${selectedFile?.name || 'document'}.txt`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                        }}
                        variant="glass"
                        className="flex-1"
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        Download Text
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Upload a document to see its summary here</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* File Type Support */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="text-lg">Supported File Types</CardTitle>
          </CardHeader>
          <CardContent>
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
                <span>TXT</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>RTF</span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Maximum file size: 10MB. Large documents will be processed in chunks for optimal performance.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
