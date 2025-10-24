'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { toast } from 'react-hot-toast';

interface UploadState {
  status: 'idle' | 'getting-url' | 'uploading' | 'processing' | 'complete' | 'error';
  progress: number;
  fileName: string;
  fileSize: number;
  objectKey?: string;
  error?: string;
  estimatedTime?: string;
}

export default function UploadLargePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadState, setUploadState] = useState<UploadState>({
    status: 'idle',
    progress: 0,
    fileName: '',
    fileSize: 0
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (file.type !== 'application/pdf') {
      toast.error('Only PDF files are supported for large file upload');
      return;
    }

    // Validate file size (max 1GB)
    const MAX_SIZE = 1024 * 1024 * 1024; // 1GB
    if (file.size > MAX_SIZE) {
      toast.error(`File size exceeds maximum limit of 1GB. Your file is ${Math.round(file.size / (1024 * 1024 * 1024) * 10) / 10}GB`);
      return;
    }

    setUploadState({
      status: 'idle',
      progress: 0,
      fileName: file.name,
      fileSize: file.size
    });

    // Start upload
    uploadFile(file);
  };

  const uploadFile = async (file: File) => {
    try {
      // Step 1: Get presigned URL from backend
      setUploadState(prev => ({ ...prev, status: 'getting-url', progress: 5 }));
      
      const token = localStorage.getItem('authToken');
      if (!token) {
        router.push('/login');
        return;
      }

      const presignedResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/upload/presigned-large`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type,
          fileSize: file.size
        })
      });

      if (!presignedResponse.ok) {
        const error = await presignedResponse.json();
        throw new Error(error.message || 'Failed to get upload URL');
      }

      const { data } = await presignedResponse.json();
      const { uploadUrl, objectKey, expiresIn } = data;

      console.log('✅ Got presigned URL:', { objectKey, expiresIn });

      // Step 2: Upload directly to S3 with progress tracking
      setUploadState(prev => ({ ...prev, status: 'uploading', progress: 10, objectKey }));

      await uploadToS3WithProgress(file, uploadUrl, (progress) => {
        setUploadState(prev => ({ ...prev, progress: 10 + (progress * 0.7) })); // 10-80%
      });

      console.log('✅ File uploaded to S3');

      // Step 3: Trigger backend processing
      setUploadState(prev => ({ ...prev, status: 'processing', progress: 85 }));

      const processingResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/upload/trigger-processing`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          objectKey,
          fileSize: file.size,
          requiresOCR: true
        })
      });

      if (!processingResponse.ok) {
        const error = await processingResponse.json();
        throw new Error(error.message || 'Failed to trigger processing');
      }

      const processingData = await processingResponse.json();
      console.log('✅ Processing triggered:', processingData);

      // Step 4: Complete
      setUploadState(prev => ({
        ...prev,
        status: 'complete',
        progress: 100,
        estimatedTime: processingData.data?.estimatedTime
      }));

      toast.success(`Upload successful! Processing will take approximately ${processingData.data?.estimatedTime || '5-10 minutes'}`);

    } catch (error: any) {
      console.error('❌ Upload failed:', error);
      setUploadState(prev => ({
        ...prev,
        status: 'error',
        error: error.message
      }));
      toast.error(`Upload failed: ${error.message}`);
    }
  };

  const uploadToS3WithProgress = (file: File, url: string, onProgress: (progress: number) => void): Promise<void> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      // Track upload progress
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const progress = (event.loaded / event.total) * 100;
          onProgress(progress);
        }
      });

      // Handle completion
      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject(new Error(`Upload failed with status ${xhr.status}`));
        }
      });

      // Handle errors
      xhr.addEventListener('error', () => {
        reject(new Error('Network error during upload'));
      });

      xhr.addEventListener('abort', () => {
        reject(new Error('Upload aborted'));
      });

      // Send the file
      xhr.open('PUT', url);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.send(file);
    });
  };

  const getStatusMessage = () => {
    switch (uploadState.status) {
      case 'idle':
        return 'Select a PDF file to upload';
      case 'getting-url':
        return 'Preparing upload...';
      case 'uploading':
        return `Uploading ${uploadState.fileName}...`;
      case 'processing':
        return 'File uploaded! Queueing for processing...';
      case 'complete':
        return `Upload complete! Processing will take approximately ${uploadState.estimatedTime || '5-10 minutes'}`;
      case 'error':
        return `Error: ${uploadState.error}`;
      default:
        return '';
    }
  };

  const getStatusColor = () => {
    switch (uploadState.status) {
      case 'error':
        return 'text-red-600';
      case 'complete':
        return 'text-green-600';
      case 'uploading':
      case 'processing':
        return 'text-blue-600';
      default:
        return 'text-gray-600';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Upload Large PDF Files</h1>
          <p className="text-gray-600">
            Upload PDF files up to 1GB. Files larger than 100MB will be processed in chunks using OCR.
          </p>
        </div>

        <Card className="p-8">
          <div className="space-y-6">
            {/* File Input */}
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center hover:border-gray-400 transition-colors">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                onChange={handleFileSelect}
                className="hidden"
                disabled={uploadState.status !== 'idle'}
              />
              
              <div className="space-y-4">
                <div className="text-6xl">📄</div>
                
                {uploadState.fileName ? (
                  <div className="space-y-2">
                    <p className="text-lg font-semibold text-gray-900">{uploadState.fileName}</p>
                    <p className="text-sm text-gray-500">
                      {Math.round(uploadState.fileSize / (1024 * 1024))}MB
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-lg font-semibold text-gray-900">Choose a PDF file</p>
                    <p className="text-sm text-gray-500">Maximum file size: 1GB</p>
                  </div>
                )}
                
                {uploadState.status === 'idle' && (
                  <Button onClick={() => fileInputRef.current?.click()}>
                    {uploadState.fileName ? 'Choose Different File' : 'Select File'}
                  </Button>
                )}
              </div>
            </div>

            {/* Status & Progress */}
            {uploadState.status !== 'idle' && (
              <div className="space-y-4">
                <div className={`text-center font-medium ${getStatusColor()}`}>
                  {getStatusMessage()}
                </div>

                {uploadState.status !== 'error' && uploadState.status !== 'complete' && (
                  <div className="space-y-2">
                    <Progress value={uploadState.progress} className="h-2" />
                    <div className="text-center text-sm text-gray-500">
                      {Math.round(uploadState.progress)}%
                    </div>
                  </div>
                )}

                {uploadState.status === 'complete' && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-3">
                    <div className="flex items-center space-x-2">
                      <span className="text-2xl">✅</span>
                      <p className="font-semibold text-green-900">Upload Successful!</p>
                    </div>
                    <p className="text-sm text-green-700">
                      Your file has been uploaded and queued for processing. The worker dyno will process it in chunks using OCR.
                      This may take approximately {uploadState.estimatedTime || '5-10 minutes'} depending on file size.
                    </p>
                    <Button
                      onClick={() => {
                        setUploadState({
                          status: 'idle',
                          progress: 0,
                          fileName: '',
                          fileSize: 0
                        });
                        if (fileInputRef.current) {
                          fileInputRef.current.value = '';
                        }
                      }}
                      className="w-full"
                    >
                      Upload Another File
                    </Button>
                  </div>
                )}

                {uploadState.status === 'error' && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-3">
                    <div className="flex items-center space-x-2">
                      <span className="text-2xl">❌</span>
                      <p className="font-semibold text-red-900">Upload Failed</p>
                    </div>
                    <p className="text-sm text-red-700">{uploadState.error}</p>
                    <Button
                      onClick={() => {
                        setUploadState({
                          status: 'idle',
                          progress: 0,
                          fileName: '',
                          fileSize: 0
                        });
                        if (fileInputRef.current) {
                          fileInputRef.current.value = '';
                        }
                      }}
                      variant="outline"
                      className="w-full"
                    >
                      Try Again
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-2">
              <div className="flex items-start space-x-2">
                <span className="text-lg">ℹ️</span>
                <div className="space-y-1 text-sm text-blue-900">
                  <p className="font-semibold">How it works:</p>
                  <ul className="list-disc list-inside space-y-1 text-blue-800">
                    <li>Files are uploaded directly to S3 (no backend bandwidth used)</li>
                    <li>Worker dyno processes files in chunks (50 pages at a time)</li>
                    <li>OCR uses single-thread, low-RAM settings for Heroku Basic plan</li>
                    <li>Each chunk is processed sequentially to avoid memory issues</li>
                    <li>Text is automatically indexed in OpenSearch for searching</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Back Button */}
        <div className="mt-6">
          <Button variant="outline" onClick={() => router.push('/dashboard')}>
            ← Back to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}

