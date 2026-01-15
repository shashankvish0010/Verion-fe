'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, X, Loader2, FileText, Highlighter, EyeOff, ChevronLeft, ChevronRight } from 'lucide-react';
import Mark from 'mark.js';
import type { DocumentSnippet } from '@/features/chat-sessions/calls';
import dynamic from 'next/dynamic';

// Import PDF viewer styles
import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/default-layout/lib/styles/index.css';
import '@react-pdf-viewer/search/lib/styles/index.css';
import '@react-pdf-viewer/highlight/lib/styles/index.css';

// Import PDFViewer component (client-side only)
import PDFViewer from './PDFViewer';

interface DocumentPreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  s3Key?: string;
  s3Url?: string;
  fileName?: string;
  docId?: string;
  topSnippets?: DocumentSnippet[];
  pageNumbers?: number[];
}

export default function DocumentPreview({
  open,
  onOpenChange,
  s3Key,
  s3Url,
  fileName,
  docId,
  topSnippets = [],
  pageNumbers = [],
}: DocumentPreviewProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileType, setFileType] = useState<string>('');
  const [textContent, setTextContent] = useState<string>('');
  const [highlightEnabled, setHighlightEnabled] = useState(true);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [isClient, setIsClient] = useState(false);
  const [currentHighlightIndex, setCurrentHighlightIndex] = useState(0);
  const [highlightElements, setHighlightElements] = useState<HTMLElement[]>([]);
  const textContentRef = useRef<HTMLPreElement>(null);

  // Mark as client-side (only on client)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsClient(true);
    }
  }, []);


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

  // Fetch text content for text files
  useEffect(() => {
    if (!previewUrl || !['txt', 'md', 'json', 'xml', 'csv'].includes(fileType)) {
      setTextContent('');
      return;
    }

    const fetchTextContent = async () => {
      try {
        const response = await fetch(previewUrl);
        if (!response.ok) {
          throw new Error('Failed to fetch text content');
        }
        const text = await response.text();
        setTextContent(text);
      } catch (err: any) {
        console.error('Error fetching text content:', err);
        setTextContent('Error loading text content');
      }
    };

    fetchTextContent();
  }, [previewUrl, fileType]);

  // Split snippet text into sentences/phrases for better highlighting
  // Only split on double newlines (\n\n) or multiple newlines, not single \n
  const splitSnippetIntoSegments = (text: string): string[] => {
    if (!text) return [];

    // Split by single newline to treat each line as a potential segment
    const rawSegments = text.split('\n').map(segment => segment.trim());

    const segments: string[] = [];
    const seenSegments = new Set<string>();

    // Filter and process segments
    for (const segment of rawSegments) {
      if (segment.length === 0) continue; // Skip empty lines

      // Check for redundancy: if a short segment is a substring of a longer one, skip it.
      // This is a heuristic to prevent highlighting generic headings when longer, specific text is also highlighted.
      const isRedundant = segments.some(existingSegment => 
        existingSegment.length > segment.length * 1.5 && existingSegment.includes(segment)
      );
      
      // Also, if the segment is very short (e.g., just a heading number/letter),
      // and it's already implicitly covered by a larger segment, we might want to skip it.
      const isVeryShortAndGeneric = segment.length < 20 && segment.match(/^[A-Z0-9\s\.]{1,10}$/);

      if (!isRedundant && !isVeryShortAndGeneric && !seenSegments.has(segment)) {
        segments.push(segment);
        seenSegments.add(segment);
      }
    }

    // Sort by length to ensure longer, more specific matches are preferred by mark.js
    return segments.sort((a, b) => b.length - a.length);
  };

  // Use ref to track previous snippets to avoid infinite loops
  const prevSnippetsRef = useRef<string>('');
  const isHighlightingRef = useRef(false);
  const topSnippetsRef = useRef(topSnippets);

  // Update ref when topSnippets changes
  useEffect(() => {
    topSnippetsRef.current = topSnippets;
  }, [topSnippets]);

  // Highlight text in text files
  useEffect(() => {
    // Early return conditions
    if (!highlightEnabled || !textContentRef.current || !topSnippets.length || !['txt', 'md', 'json', 'xml', 'csv'].includes(fileType)) {
      // Only clear if we have elements to avoid unnecessary state updates
      setHighlightElements(prev => prev.length > 0 ? [] : prev);
      prevSnippetsRef.current = '';
      return;
    }

    // Check if textContent is available
    if (!textContent || textContent.trim().length === 0) {
      return;
    }

    // Create a stable key from current snippets
    const snippetsKey = JSON.stringify(topSnippets.map(s => ({ 
      id: s.chunk_id, 
      text: (s.text || '').substring(0, 100) 
    })));

    // Skip if we're already highlighting or if snippets haven't changed
    if (isHighlightingRef.current || prevSnippetsRef.current === snippetsKey) {
      return;
    }

    prevSnippetsRef.current = snippetsKey;
    isHighlightingRef.current = true;

    const markInstance = new Mark(textContentRef.current);
    
    // Clear previous marks
    markInstance.unmark();

    // Extract and split all snippet texts into segments
    const allSegments: string[] = [];
    topSnippets.forEach(snippet => {
      if (snippet.text) {
        const segments = splitSnippetIntoSegments(snippet.text);
        allSegments.push(...segments);
      }
    });

    // Remove duplicates and very short segments
    // Also remove segments that are substrings of longer segments to reduce redundancy
    const trimmedSegments = allSegments
      .map(term => term.trim())
      .filter(term => term.length >= 30);
    
    // Sort by length (longest first) to prioritize longer, more specific matches
    trimmedSegments.sort((a, b) => b.length - a.length);
    
    // Remove segments that are substrings of longer segments
    const uniqueSegments: string[] = [];
    trimmedSegments.forEach(segment => {
      // Check if this segment is a substring of any already added segment
      const isSubstring = uniqueSegments.some(existing => 
        existing.includes(segment) && existing.length > segment.length * 1.1 // Allow 10% tolerance
      );
      
      // Also check if any existing segment is a substring of this one (replace it)
      const existingIndex = uniqueSegments.findIndex(existing => 
        segment.includes(existing) && segment.length > existing.length * 1.1
      );
      
      if (existingIndex >= 0) {
        // Replace the shorter segment with the longer one
        uniqueSegments[existingIndex] = segment;
      } else if (!isSubstring) {
        uniqueSegments.push(segment);
      }
    });

    if (uniqueSegments.length > 0) {
      markInstance.mark(uniqueSegments, {
        element: 'mark',
        className: 'highlight-snippet',
        separateWordSearch: false,
        accuracy: {
          value: 'partially',
          limiters: [',', '.', ';', ':', '!', '?', '\n', '\t', ' ']
        },
        acrossElements: true,
        done: () => {
          // Collect all highlighted elements
          const highlights = Array.from(
            textContentRef.current?.querySelectorAll('.highlight-snippet') || []
          ) as HTMLElement[];
          
          setHighlightElements(highlights);
          setCurrentHighlightIndex(0);
          isHighlightingRef.current = false;
          
          // Scroll to first highlight
          if (highlights.length > 0) {
            highlights[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
            highlights[0].classList.add('highlight-active');
          }
        }
      });
    } else {
      isHighlightingRef.current = false;
      // Only clear if we have elements
      setHighlightElements(prev => prev.length > 0 ? [] : prev);
    }

    return () => {
      markInstance.unmark();
      isHighlightingRef.current = false;
    };
  }, [textContent, highlightEnabled, fileType, topSnippets.length]); // Only depend on length, use ref for content comparison

  // Navigate to next/previous highlight (for text files)
  const navigateHighlight = (direction: 'next' | 'prev') => {
    if (highlightElements.length === 0) return;
    
    // Remove active class from current
    highlightElements.forEach(el => el.classList.remove('highlight-active'));
    
    let newIndex = currentHighlightIndex;
    if (direction === 'next') {
      newIndex = (currentHighlightIndex + 1) % highlightElements.length;
    } else {
      newIndex = currentHighlightIndex === 0 ? highlightElements.length - 1 : currentHighlightIndex - 1;
    }
    
    setCurrentHighlightIndex(newIndex);
    const targetElement = highlightElements[newIndex];
    if (targetElement) {
      targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetElement.classList.add('highlight-active');
    }
  };


  // Reset highlight state when dialog opens/closes
  useEffect(() => {
    if (open && topSnippets.length > 0) {
      setHighlightEnabled(true);
      setCurrentHighlightIndex(0);
    } else if (!open) {
      setHighlightEnabled(false);
      setCurrentHighlightIndex(0);
      setPageNumber(1);
      setNumPages(null);
    }
  }, [open, topSnippets]);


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

    // PDF files - use @react-pdf-viewer for highlighting support
    if (fileType === 'pdf') {
      return (
        <div className="w-full h-[70vh] flex flex-col border border-border rounded-lg overflow-hidden transition-all duration-300 hover:border-primary/50 hover:shadow-lg">
          {topSnippets.length > 0 && (
            <div className="flex items-center justify-between px-4 py-2 bg-muted/30 border-b border-border">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>
                  {pageNumbers.length > 0 
                    ? `Matches found on page${pageNumbers.length > 1 ? 's' : ''} ${pageNumbers.join(', ')}`
                    : `${topSnippets.length} snippet${topSnippets.length > 1 ? 's' : ''} available`
                  }
                </span>
              </div>
              <div className="flex items-center gap-2">
                {topSnippets.length > 0 && (
                  <Button
                    onClick={() => setHighlightEnabled(!highlightEnabled)}
                    variant="glass"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    title={highlightEnabled ? 'Hide highlights' : 'Show highlights'}
                  >
                    {highlightEnabled ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Highlighter className="w-3 h-3" />
                    )}
                  </Button>
                )}
              </div>
            </div>
          )}
          <div className="flex-1 overflow-hidden bg-gray-100">
            {isClient ? (
              <PDFViewer
                fileUrl={previewUrl}
                topSnippets={topSnippets}
                pageNumbers={pageNumbers}
                highlightEnabled={highlightEnabled}
                onNumPagesChange={(totalPages) => {
                  setNumPages(totalPages);
                }}
                onPdfLoadSuccess={() => {
                  setHighlightEnabled(true);
                }}
                currentHighlightIndex={currentHighlightIndex}
                onHighlightIndexChange={(index) => {
                  setCurrentHighlightIndex(index);
                }}
                splitSnippetIntoSegments={splitSnippetIntoSegments}
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  <p className="text-xs text-muted-foreground">Initializing PDF viewer...</p>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }

    // Image files - use img tag
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'tiff', 'tif', 'bmp'].includes(fileType)) {
      const hasSnippets = topSnippets.length > 0;
      return (
        <div className="w-full h-[70vh] flex flex-col border border-border rounded-lg overflow-hidden transition-all duration-300 hover:border-primary/50 hover:shadow-lg">
          {hasSnippets && (
            <div className="px-4 py-2 bg-muted/50 border-b border-border text-xs text-muted-foreground">
              <p>⚠️ Text highlighting is not available for image files. {topSnippets.length} snippet{topSnippets.length > 1 ? 's' : ''} were found in this document.</p>
            </div>
          )}
          <div className="flex-1 flex items-center justify-center overflow-auto bg-muted/30 p-4">
            <img
              src={previewUrl}
              alt={fileName || 'Document Preview'}
              className="max-w-full max-h-full object-contain transition-transform duration-300 hover:scale-[1.02]"
            />
          </div>
        </div>
      );
    }

    // Word documents (.doc, .docx) - use Microsoft Office Online viewer
    if (['doc', 'docx'].includes(fileType)) {
      const officeViewerUrl = `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(previewUrl)}`;
      const hasSnippets = topSnippets.length > 0 || pageNumbers.length > 0;
      
      return (
        <div className="w-full h-[70vh] flex flex-col border border-border rounded-lg overflow-hidden transition-all duration-300 hover:border-primary/50 hover:shadow-lg">
          {hasSnippets && (
            <div className="px-4 py-3 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-800">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                    Relevant sections found
                  </p>
                  {pageNumbers.length > 0 && (
                    <p className="text-xs text-blue-700 dark:text-blue-300">
                      Matches found on page{pageNumbers.length > 1 ? 's' : ''} {pageNumbers.join(', ')}
                    </p>
                  )}
                  {topSnippets.length > 0 && (
                    <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                      {topSnippets.length} snippet{topSnippets.length > 1 ? 's' : ''} available
                    </p>
                  )}
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">
                    💡 <strong>Note:</strong> Text highlighting is not available in the online viewer. Download the file and use your document viewer's search feature (Ctrl+F / Cmd+F) to find the relevant sections. The downloaded file will contain the original content without highlights.
                  </p>
                </div>
                <Button
                  onClick={handleDownload}
                  variant="glass"
                  size="sm"
                  className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
              </div>
            </div>
          )}
          <iframe
            src={officeViewerUrl}
            className="flex-1 transition-opacity duration-300"
            title={fileName || 'Document Preview'}
            style={{ border: 'none' }}
          />
        </div>
      );
    }

    // Excel files (.xls, .xlsx) - use Microsoft Office Online viewer
    if (['xls', 'xlsx'].includes(fileType)) {
      const officeViewerUrl = `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(previewUrl)}`;
      const hasSnippets = topSnippets.length > 0 || pageNumbers.length > 0;
      
      return (
        <div className="w-full h-[70vh] flex flex-col border border-border rounded-lg overflow-hidden transition-all duration-300 hover:border-primary/50 hover:shadow-lg">
          {hasSnippets && (
            <div className="px-4 py-3 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-800">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                    Relevant sections found
                  </p>
                  {pageNumbers.length > 0 && (
                    <p className="text-xs text-blue-700 dark:text-blue-300">
                      Matches found on page{pageNumbers.length > 1 ? 's' : ''} {pageNumbers.join(', ')}
                    </p>
                  )}
                  {topSnippets.length > 0 && (
                    <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                      {topSnippets.length} snippet{topSnippets.length > 1 ? 's' : ''} available
                    </p>
                  )}
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">
                    💡 <strong>Note:</strong> Text highlighting is not available in the online viewer. Download the file and use your document viewer's search feature (Ctrl+F / Cmd+F) to find the relevant sections. The downloaded file will contain the original content without highlights.
                  </p>
                </div>
                <Button
                  onClick={handleDownload}
                  variant="glass"
                  size="sm"
                  className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
              </div>
            </div>
          )}
          <iframe
            src={officeViewerUrl}
            className="flex-1 transition-opacity duration-300"
            title={fileName || 'Document Preview'}
            style={{ border: 'none' }}
          />
        </div>
      );
    }

    // Text files - fetch and display with proper styling
    if (['txt', 'md', 'json', 'xml', 'csv'].includes(fileType)) {
      return (
        <div className="w-full h-[70vh] flex flex-col border border-border rounded-lg overflow-hidden bg-background transition-all duration-300 hover:bg-muted/50 hover:border-primary/50 hover:shadow-lg">
          {highlightEnabled && highlightElements.length > 0 && (
            <div className="flex items-center justify-between px-4 py-2 bg-muted/30 border-b border-border">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>
                  Highlight {currentHighlightIndex + 1} of {highlightElements.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => navigateHighlight('prev')}
                  variant="glass"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  disabled={highlightElements.length === 0}
                  title="Previous highlight"
                >
                  <ChevronLeft className="w-3 h-3" />
                  Prev
                </Button>
                <Button
                  onClick={() => navigateHighlight('next')}
                  variant="glass"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  disabled={highlightElements.length === 0}
                  title="Next highlight"
                >
                  Next
                  <ChevronRight className="w-3 h-3" />
                </Button>
              </div>
            </div>
          )}
          <div className="flex-1 overflow-auto p-4">
            <pre
              ref={textContentRef}
              className="w-full h-full text-foreground bg-background p-4 rounded border overflow-auto whitespace-pre-wrap break-words font-mono text-sm leading-relaxed"
              style={{
                color: 'hsl(var(--foreground))',
                backgroundColor: 'hsl(var(--background))',
                borderColor: 'hsl(var(--border))'
              }}
            >
              {textContent || 'Loading text content...'}
            </pre>
          </div>
          <style jsx global>{`
            .highlight-snippet {
              background-color: #fef08a;
              color: #000;
              padding: 2px 4px;
              border-radius: 2px;
              font-weight: 500;
              transition: all 0.2s ease;
            }
            .highlight-snippet.highlight-active {
              background-color: #fbbf24;
              box-shadow: 0 0 0 2px #f59e0b;
              font-weight: 600;
            }
            .dark .highlight-snippet {
              background-color: #854d0e;
              color: #fef08a;
            }
            .dark .highlight-snippet.highlight-active {
              background-color: #a16207;
              box-shadow: 0 0 0 2px #d97706;
            }
          `}</style>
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
              {previewUrl && topSnippets.length > 0 && (
                  <Button
                    onClick={() => setHighlightEnabled(!highlightEnabled)}
                    variant="glass"
                    size="sm"
                    className="group flex items-center gap-2 transition-all duration-200 hover:bg-primary/20 hover:scale-105 hover:shadow-md active:scale-95"
                    title={highlightEnabled ? 'Hide highlights' : 'Show highlights'}
                    disabled={fileType === 'pdf' && !numPages}
                  >
                    {highlightEnabled ? (
                      <>
                        <EyeOff className="w-4 h-4 transition-transform duration-200" />
                        <span className="transition-colors duration-200">Hide Highlights</span>
                      </>
                    ) : (
                      <>
                        <Highlighter className="w-4 h-4 transition-transform duration-200" />
                        <span className="transition-colors duration-200">Show Highlights</span>
                      </>
                    )}
                  </Button>
              )}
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
