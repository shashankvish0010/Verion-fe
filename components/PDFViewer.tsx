'use client';

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Viewer, Worker } from '@react-pdf-viewer/core';
import { defaultLayoutPlugin, ToolbarProps, ToolbarSlot } from '@react-pdf-viewer/default-layout';
import { searchPlugin, RenderSearchProps } from '@react-pdf-viewer/search';
import { highlightPlugin, Trigger, type RenderHighlightsProps } from '@react-pdf-viewer/highlight';
import type { DocumentSnippet } from '@/features/chat-sessions/calls';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Note: CSS imports moved to DocumentPreview.tsx to avoid chunking issues

interface PDFViewerProps {
  fileUrl: string;
  topSnippets: DocumentSnippet[];
  pageNumbers: number[];
  highlightEnabled: boolean;
  onNumPagesChange?: (numPages: number) => void;
  onPdfLoadSuccess?: () => void; // Callback to notify parent when PDF is loaded
  currentHighlightIndex: number;
  onHighlightIndexChange: (index: number) => void;
  splitSnippetIntoSegments: (text: string) => string[];
}

/**
 * PDF Viewer component using @react-pdf-viewer with programmatic highlighting
 * Matches the behavior of TXT file highlighting with Next/Prev navigation
 */
export default function PDFViewer({
  fileUrl,
  topSnippets,
  pageNumbers,
  highlightEnabled,
  onNumPagesChange,
  onPdfLoadSuccess,
  currentHighlightIndex,
  onHighlightIndexChange,
  splitSnippetIntoSegments,
}: PDFViewerProps) {
  const [numPages, setNumPages] = useState(0);
  const [isDocumentLoaded, setIsDocumentLoaded] = useState(false);
  const [userHighlights, setUserHighlights] = useState<any[]>([]);
  const searchPluginInstanceRef = useRef<ReturnType<typeof searchPlugin> | null>(null);
  const highlightPluginInstanceRef = useRef<ReturnType<typeof highlightPlugin> | null>(null);

  // Extract search terms from snippets (same logic as TXT files)
  const searchKeywords = useMemo(() => {
    if (!topSnippets.length || !highlightEnabled) return [];

    const allSegments: string[] = [];
    topSnippets.forEach(snippet => {
      if (snippet.text) {
        const segments = splitSnippetIntoSegments(snippet.text);
        allSegments.push(...segments);
      }
    });

    // Remove duplicates and short segments (same logic as text files)
    const trimmedSegments = allSegments
      .map(term => term.trim())
      .filter(term => term.length >= 30);
    
    trimmedSegments.sort((a, b) => b.length - a.length);
    
    const uniqueSegments: string[] = [];
    trimmedSegments.forEach(segment => {
      const isSubstring = uniqueSegments.some(existing => 
        existing.includes(segment) && existing.length > segment.length * 1.1
      );
      const existingIndex = uniqueSegments.findIndex(existing => 
        segment.includes(existing) && segment.length > existing.length * 1.1
      );
      
      if (existingIndex >= 0) {
        uniqueSegments[existingIndex] = segment;
      } else if (!isSubstring) {
        uniqueSegments.push(segment);
      }
    });

    return uniqueSegments;
  }, [topSnippets, highlightEnabled, splitSnippetIntoSegments]);

  // Create search plugin instance (avoid hooks violation by creating outside useMemo)
  const searchPluginInstance = searchPlugin({
    keyword: highlightEnabled ? searchKeywords : [],
    onHighlightKeyword: (props) => {
      const keywordText = typeof props.keyword === 'string'
        ? props.keyword
        : props.keyword instanceof RegExp
          ? props.keyword.source
          : String(props.keyword);
      return (
        <span
          style={{
            backgroundColor: '#fef08a',
            color: '#000',
            padding: '2px 4px',
            borderRadius: '2px',
          }}
          className="highlight-snippet"
        >
          {keywordText}
        </span>
      );
    },
  });

  // Store reference for navigation functions
  searchPluginInstanceRef.current = searchPluginInstance;

  // Update search keywords dynamically when they change
  useEffect(() => {
    if (searchPluginInstanceRef.current && highlightEnabled && searchKeywords.length > 0) {
      const { highlight, clearHighlights } = searchPluginInstanceRef.current;

      // Clear existing highlights and apply new ones
      clearHighlights();
      highlight(searchKeywords);
    } else if (searchPluginInstanceRef.current && (!highlightEnabled || searchKeywords.length === 0)) {
      // Clear highlights when disabled or no keywords
      const { clearHighlights } = searchPluginInstanceRef.current;
      clearHighlights();
    }
  }, [searchKeywords, highlightEnabled]);

  // Render user-created highlights
  const renderHighlights = useCallback((props: RenderHighlightsProps) => {
    const { pageIndex, getCssProperties } = props;

    // Filter highlights for the current page
    const pageHighlights = userHighlights.filter((highlight) => highlight.pageIndex === pageIndex);

    return (
      <>
        {pageHighlights.map((highlight, index) => (
          <div
            key={index}
            style={getCssProperties(highlight, 0)} // 0 rotation
            className="user-highlight bg-yellow-200 border border-yellow-400"
            title="User-created highlight"
          />
        ))}
      </>
    );
  }, [userHighlights]);

  // Create highlight plugin instance (avoid hooks violation)
  const highlightPluginInstance = highlightPlugin({
    trigger: Trigger.TextSelection, // Allow users to create highlights by selecting text
    renderHighlights,
  });

  // Store reference for highlight management
  highlightPluginInstanceRef.current = highlightPluginInstance;

  // Create default layout plugin instance
  const defaultLayoutPluginInstance = defaultLayoutPlugin({
    sidebarTabs: () => [],
    toolbarPlugin: {
      searchPlugin: {
        keyword: highlightEnabled ? searchKeywords.join('|') : '',
      },
    },
    renderToolbar: (Toolbar: (props: ToolbarProps) => React.ReactElement) => (
      <Toolbar>
        {(slots: ToolbarSlot) => {
          const {
            CurrentPageInput,
            Download,
            EnterFullScreen,
            GoToNextPage,
            GoToPreviousPage,
            NumberOfPages,
            Print,
            ShowSearchPopover,
            Zoom,
            ZoomIn,
            ZoomOut,
          } = slots;
          return (
            <div
              style={{
                alignItems: 'center',
                display: 'flex',
                width: '100%',
              }}
            >
              <div style={{ padding: '0px 2px' }}>
                <ShowSearchPopover />
              </div>
              <div style={{ padding: '0px 2px' }}>
                <ZoomOut />
              </div>
              <div style={{ padding: '0px 2px' }}>
                <Zoom />
              </div>
              <div style={{ padding: '0px 2px' }}>
                <ZoomIn />
              </div>
              <div style={{ padding: '0px 2px', marginLeft: 'auto' }}>
                <GoToPreviousPage />
              </div>
              <div style={{ padding: '0px 2px', width: '4rem' }}>
                <CurrentPageInput />
              </div>
              <div style={{ padding: '0px 2px' }}>
                / <NumberOfPages />
              </div>
              <div style={{ padding: '0px 2px' }}>
                <GoToNextPage />
              </div>
              <div style={{ padding: '0px 2px', marginLeft: 'auto' }}>
                <EnterFullScreen />
              </div>
              <div style={{ padding: '0px 2px' }}>
                <Download />
              </div>
              <div style={{ padding: '0px 2px' }}>
                <Print />
              </div>
            </div>
          );
        }}
      </Toolbar>
    ),
  });

  // Navigate to next/previous search match using search plugin API
  const navigateHighlight = useCallback((direction: 'next' | 'prev') => {
    if (!searchPluginInstanceRef.current) return;

    const { jumpToNextMatch, jumpToPreviousMatch } = searchPluginInstanceRef.current;
    if (direction === 'next') {
      jumpToNextMatch();
    } else {
      jumpToPreviousMatch();
    }
  }, []);

  return (
    <div className="w-full h-full flex flex-col">
      {highlightEnabled && searchKeywords.length > 0 && (
        <div className="flex items-center justify-between px-4 py-2 bg-muted/30 border-b border-border">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>
              {searchKeywords.length} search term{searchKeywords.length > 1 ? 's' : ''} highlighted
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => navigateHighlight('prev')}
              variant="glass"
              size="sm"
              className="h-6 px-2 text-xs"
              disabled={!isDocumentLoaded}
              title="Previous highlight (or use search toolbar)"
            >
              <ChevronLeft className="w-3 h-3" />
              Prev
            </Button>
            <Button
              onClick={() => navigateHighlight('next')}
              variant="glass"
              size="sm"
              className="h-6 px-2 text-xs"
              disabled={!isDocumentLoaded}
              title="Next highlight (or use search toolbar)"
            >
              Next
              <ChevronRight className="w-3 h-3" />
            </Button>
          </div>
        </div>
      )}
      <div className="flex-1 overflow-hidden">
        <Worker workerUrl="https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js">
          <div style={{ height: '100%' }}>
            <Viewer
              fileUrl={fileUrl}
              plugins={[defaultLayoutPluginInstance, searchPluginInstance, highlightPluginInstance]}
              onDocumentLoad={(e) => {
                setNumPages(e.doc.numPages);
                setIsDocumentLoaded(true);
                if (onNumPagesChange) {
                  onNumPagesChange(e.doc.numPages);
                }
                if (onPdfLoadSuccess) {
                  onPdfLoadSuccess();
                }
              }}
              renderLoader={(props: any) => (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Loading PDF...</p>
                </div>
              )}
            />
          </div>
        </Worker>
      </div>
    </div>
  );
}