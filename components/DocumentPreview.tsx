'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, X, Loader2, FileText } from 'lucide-react';

interface DocumentPreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  s3Key?: string;
  s3Url?: string;
  fileName?: string;
  docId?: string;
}

export default function DocumentPreview({
  open,
  onOpenChange,
  s3Key,
  s3Url,
  fileName,
  docId,
}: DocumentPreviewProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileType, setFileType] = useState<string>('');

  // Extract S3 key from URL if needed
  const extractS3KeyFromUrl = (url: string): string => {
    try {
      const urlObj = new URL(url);
      // Remove leading slash and query params
      return urlObj.pathname.substring(1).split('?')[0];
    } catch {
      // If it's not a full URL, return as is
      return url;
    }
  };

  // Determine file type from extension
  const getFileType = (name: string): string => {
    const ext = name.split('.').pop()?.toLowerCase() || '';
    return ext;
  };

  // Generate preview URL
  useEffect(() => {
    if (!open) {
      setPreviewUrl(null);
      setError(null);
      setLoading(false);
      return;
    }

    const generatePreviewUrl = async () => {
      setLoading(true);
      setError(null);

      try {
        // Determine the S3 key to use
        let resolvedKey = s3Key;
        if (!resolvedKey && s3Url) {
          resolvedKey = extractS3KeyFromUrl(s3Url);
        }

        if (!resolvedKey) {
          throw new Error('Document key not available');
        }

        const resolvedFileName = fileName || resolvedKey.split('/').pop() || 'document';
        setFileType(getFileType(resolvedFileName));

        // Generate presigned URL for preview (without download disposition)
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/v1/documents/preview-url`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${localStorage.getItem('token')}`,
            },
            body: JSON.stringify({
              s3Key: resolvedKey,
              expiresIn: 3600,
            }),
          }
        );

        if (!response.ok) {
          throw new Error('Failed to generate preview URL');
        }

        const data = await response.json();

        if (data.success && data.data.previewUrl) {
          setPreviewUrl(data.data.previewUrl);
        } else {
          throw new Error(data.message || 'Failed to generate preview URL');
        }
      } catch (err: any) {
        console.error('Preview URL generation error:', err);
        setError(err.message || 'Failed to load document preview');
      } finally {
        setLoading(false);
      }
    };

    generatePreviewUrl();
  }, [open, s3Key, s3Url, fileName, docId]);

  // Handle download - use download-url endpoint to force download
  const handleDownload = async () => {
    if (!fileName) return;

    try {
      // Determine the S3 key to use
      let resolvedKey = s3Key;
      if (!resolvedKey && s3Url) {
        resolvedKey = extractS3KeyFromUrl(s3Url);
      }

      if (!resolvedKey) {
        throw new Error('Document key not available');
      }

      // Generate download URL with Content-Disposition header
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/v1/documents/download-url`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
          },
          body: JSON.stringify({
            s3Key: resolvedKey,
            fileName: fileName,
            docId,
          }),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to generate download URL');
      }

      const data = await response.json();

      if (data.success && data.data.downloadUrl) {
        const link = document.createElement('a');
        link.href = data.data.downloadUrl;
        link.download = fileName;
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        throw new Error(data.message || 'Failed to generate download URL');
      }
    } catch (error: any) {
      console.error('Download error:', error);
      alert(`Failed to download document: ${error.message}`);
    }
  };

  // Render preview content based on file type
  const renderPreview = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center h-[70vh]">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-8 h-8 animate-spin text-primary transition-colors duration-300" />
            <p className="text-sm text-muted-foreground transition-colors duration-300">Loading document...</p>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex items-center justify-center h-[70vh]">
          <div className="flex flex-col items-center gap-4 text-center">
            <FileText className="w-12 h-12 text-muted-foreground transition-all duration-300 hover:text-destructive/70 hover:scale-110" />
            <div>
              <p className="text-sm font-medium text-foreground transition-colors duration-200">Failed to load preview</p>
              <p className="text-xs text-muted-foreground mt-1 transition-colors duration-200">{error}</p>
            </div>
          </div>
        </div>
      );
    }

    if (!previewUrl) {
      return null;
    }

    // PDF files - use iframe
    if (fileType === 'pdf') {
      return (
        <div className="w-full h-[70vh] border border-border rounded-lg overflow-hidden transition-all duration-300 hover:border-primary/50 hover:shadow-lg">
          <iframe
            src={previewUrl}
            className="w-full h-full transition-opacity duration-300"
            title={fileName || 'Document Preview'}
            style={{ border: 'none' }}
          />
        </div>
      );
    }

    // Image files - use img tag
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'tiff', 'tif', 'bmp'].includes(fileType)) {
      return (
        <div className="w-full h-[70vh] flex items-center justify-center overflow-auto bg-muted/30 rounded-lg p-4 transition-all duration-300 hover:bg-muted/50 hover:shadow-lg">
          <img
            src={previewUrl}
            alt={fileName || 'Document Preview'}
            className="max-w-full max-h-full object-contain transition-transform duration-300 hover:scale-[1.02]"
          />
        </div>
      );
    }

    // Word documents (.doc, .docx) - use Microsoft Office Online viewer
    if (['doc', 'docx'].includes(fileType)) {
      const officeViewerUrl = `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(previewUrl)}`;
      return (
        <div className="w-full h-[70vh] border border-border rounded-lg overflow-hidden transition-all duration-300 hover:border-primary/50 hover:shadow-lg">
          <iframe
            src={officeViewerUrl}
            className="w-full h-full transition-opacity duration-300"
            title={fileName || 'Document Preview'}
            style={{ border: 'none' }}
          />
        </div>
      );
    }

    // Excel files (.xls, .xlsx) - use Microsoft Office Online viewer
    if (['xls', 'xlsx'].includes(fileType)) {
      const officeViewerUrl = `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(previewUrl)}`;
      return (
        <div className="w-full h-[70vh] border border-border rounded-lg overflow-hidden transition-all duration-300 hover:border-primary/50 hover:shadow-lg">
          <iframe
            src={officeViewerUrl}
            className="w-full h-full transition-opacity duration-300"
            title={fileName || 'Document Preview'}
            style={{ border: 'none' }}
          />
        </div>
      );
    }

    // Text files - fetch and display
    if (['txt', 'md', 'json', 'xml', 'csv'].includes(fileType)) {
      return (
        <div className="w-full h-[70vh] border border-border rounded-lg overflow-auto bg-muted/30 p-4 transition-all duration-300 hover:bg-muted/50 hover:border-primary/50 hover:shadow-lg">
          <iframe
            src={previewUrl}
            className="w-full h-full transition-opacity duration-300"
            title={fileName || 'Document Preview'}
            style={{ border: 'none' }}
          />
        </div>
      );
    }

    // For other file types, show download option
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="flex flex-col items-center gap-4 text-center">
          <FileText className="w-12 h-12 text-muted-foreground transition-all duration-300 hover:text-primary hover:scale-110" />
          <div>
            <p className="text-sm font-medium text-foreground">Preview not available</p>
            <p className="text-xs text-muted-foreground mt-1">
              This file type cannot be previewed. Please download to view.
            </p>
          </div>
          <Button 
            onClick={handleDownload} 
            variant="glass" 
            className="group mt-2 transition-all duration-200 hover:bg-primary/20 hover:scale-105 hover:shadow-md active:scale-95"
          >
            <Download className="w-4 h-4 mr-2 transition-transform duration-200 group-hover:-translate-y-0.5" />
            Download File
          </Button>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl w-full h-[90vh] flex flex-col [&>button]:hidden transition-all duration-300">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2 transition-colors duration-200">
              <FileText className="w-5 h-5 transition-transform duration-200 hover:scale-110" />
              <span className="truncate max-w-md">{fileName || 'Document Preview'}</span>
            </DialogTitle>
            <div className="flex items-center gap-2">
              {previewUrl && (
                <Button
                  onClick={handleDownload}
                  variant="glass"
                  size="sm"
                  className="group flex items-center gap-2 transition-all duration-200 hover:bg-primary/20 hover:scale-105 hover:shadow-md active:scale-95"
                >
                  <Download className="w-4 h-4 transition-transform duration-200 group-hover:-translate-y-0.5" />
                  <span className="transition-colors duration-200">Download</span>
                </Button>
              )}
              <Button
                onClick={() => onOpenChange(false)}
                variant="glass"
                size="sm"
                className="flex items-center gap-2 transition-all duration-200 hover:bg-destructive/20 hover:text-destructive hover:scale-105 hover:shadow-md active:scale-95"
              >
                <X className="w-4 h-4 transition-transform duration-200 hover:rotate-90" />
              </Button>
            </div>
          </div>
        </DialogHeader>
        <div className="flex-1 overflow-hidden mt-4">
          {renderPreview()}
        </div>
      </DialogContent>
    </Dialog>
  );
}

