'use client';

import React, { useState } from 'react';
import { Bot, User, File, FileText, FileBarChart, Download, Eye, X, ChevronDown, ChevronUp, MoreHorizontal } from 'lucide-react';
import type { DocumentMatch, DocumentSnippet } from '@/features/chat-sessions/calls';
import { Button } from '@/components/ui/button';
import DocumentPreview from '@/components/DocumentPreview';

interface ChatMessagesProps {
  messages: any[];
  expandedSources: { [messageId: string]: boolean };
  onToggleSourceExpansion: (messageId: string) => void;
  onSummarizeDocument: (s3Url: string, fileName: string) => void;
  onDownloadFile: (s3Url: string, fileName: string, docId?: string) => void;
  processingDocuments: { [s3Key: string]: boolean };
  documentSummaries: { [s3Key: string]: string };
  summarizeDocumentPending: boolean;
  downloadFilePending: boolean;
  isPending: boolean;
  extractS3KeyFromUrl: (url: string) => string;
}

const buildDocumentMatchesFromSources = (sources: any[] = []): DocumentMatch[] => {
  const matchesMap = new Map<string, {
    doc_id?: string;
    original_file_name?: string;
    s3_url?: string;
    s3_key?: string;
    bestScore: number;
    totalMatches: number;
    pageNumbersSet: Set<number>;
    topSnippets: DocumentSnippet[];
  }>();

  sources.forEach((source: any) => {
    const docKey = source?.doc_id || source?.s3_key || source?.original_file_name || source?.chunk_id;
    if (!docKey) return;

    const entry = matchesMap.get(docKey) ?? {
      doc_id: source?.doc_id,
      original_file_name: source?.original_file_name,
      s3_url: source?.s3_url,
      s3_key: source?.s3_key,
      bestScore: typeof source?.score === 'number' && Number.isFinite(source.score) ? source.score : 0,
      totalMatches: 0,
      pageNumbersSet: new Set<number>(),
      topSnippets: [] as DocumentSnippet[]
    };

    entry.totalMatches += 1;

    if (typeof source?.score === 'number' && Number.isFinite(source.score) && source.score > entry.bestScore) {
      entry.bestScore = source.score;
    }

    // Always preserve s3_url and s3_key from sources that have them
    if (source?.s3_url) {
      entry.s3_url = source.s3_url;
    }

    if (source?.s3_key) {
      entry.s3_key = source.s3_key;
    }

    if (source?.page_number !== undefined && source?.page_number !== null) {
      entry.pageNumbersSet.add(source.page_number);
    }

    if (entry.topSnippets.length < 3 && typeof source?.text === 'string' && source.text.length > 0) {
      entry.topSnippets.push({
        chunk_id: source.chunk_id,
        text: source.text,
        score: source.score,
        page_number: source.page_number,
        section_title: source.section_title,
        clause_number: source.clause_number
      });
    }

    matchesMap.set(docKey, entry);
  });

  return Array.from(matchesMap.values())
    .map(entry => ({
      doc_id: entry.doc_id,
      original_file_name: entry.original_file_name,
      s3_url: entry.s3_url,
      s3_key: entry.s3_key,
      bestScore: entry.bestScore,
      totalMatches: entry.totalMatches,
      pageNumbers: Array.from(entry.pageNumbersSet).sort((a, b) => a - b),
      topSnippets: entry.topSnippets
    }))
    .sort((a, b) => (b.totalMatches ?? 0) - (a.totalMatches ?? 0));
};

const getDocumentMatches = (message: any): DocumentMatch[] => {
  if (Array.isArray(message?.metadata?.documentMatches) && message.metadata.documentMatches.length > 0) {
    // Filter out duplicate documents based on doc_id or s3_key
    const seen = new Set<string>();
    const uniqueMatches = message.metadata.documentMatches.filter((match: any) => {
      const key = match?.doc_id || match?.s3_key || match?.original_file_name;
      if (!key) return false; // Skip entries without identifier
      if (seen.has(key)) return false; // Skip duplicates
      seen.add(key);
      return true;
    });
    return uniqueMatches;
  }
  if (Array.isArray(message?.sources) && message.sources.length > 0) {
    return buildDocumentMatchesFromSources(message.sources);
  }
  return [];
};

export default function ChatMessages({
  messages,
  expandedSources,
  onToggleSourceExpansion,
  onSummarizeDocument,
  onDownloadFile,
  processingDocuments,
  documentSummaries,
  summarizeDocumentPending,
  downloadFilePending,
  isPending,
  extractS3KeyFromUrl,
}: ChatMessagesProps) {
  const [previewState, setPreviewState] = useState<{
    open: boolean;
    s3Key?: string;
    s3Url?: string;
    fileName?: string;
    docId?: string;
    topSnippets?: DocumentSnippet[];
    pageNumbers?: number[];
  }>({
    open: false,
  });

  const handlePreview = (s3Url: string, fileName: string, docId?: string, match?: DocumentMatch) => {
    const s3Key = extractS3KeyFromUrl(s3Url);
    setPreviewState({
      open: true,
      s3Key,
      s3Url,
      fileName,
      docId,
      topSnippets: match?.topSnippets || [],
      pageNumbers: match?.pageNumbers || [],
    });
  };

  return (
    <>
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {messages.map((message: any) => (
        <div
          key={message.id}
          className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div className={`flex items-start space-x-4 max-w-full sm:max-w-[90%] md:max-w-[75%] lg:max-w-[65%] xl:max-w-[60%] min-w-0 ${message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
              message.type === 'user' 
                ? 'bg-primary' 
                : 'bg-secondary'
            }`}>
              {message.type === 'user' ? (
                <User className="h-4 w-4 text-primary-foreground" />
              ) : (
                <Bot className="h-4 w-4 text-secondary-foreground" />
              )}
            </div>
            <div className={`rounded-xl px-4 py-3 shadow-sm break-words ${
              message.type === 'user'
                ? 'bg-primary text-primary-foreground'
                : 'bg-card text-foreground border border-border'
            }`}>
              <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{message.content}</p>
              
              {/* Active Documents Indicator */}
              {message.activeDocuments && message.activeDocuments.length > 0 && (
                <div className="mt-3 pt-3 border-t border-border/30">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                    <File className="w-3 h-3" />
                    <span>Active documents when sent:</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {message.activeDocuments.map((doc: any, index: number) => (
                      <span
                        key={doc.docId}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-background/30 rounded text-xs font-medium"
                      >
                        <File className="w-3 h-3" />
                        {doc.docName}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Display source clauses for assistant messages */}
              {message.type === 'assistant' && (() => {
                const matches = getDocumentMatches(message);
                if (!matches.length) {
                  return null;
                }

                const isExpanded = expandedSources[message.id] || false;
                const matchesToShow = isExpanded ? matches : matches.slice(0, 3);

                return (
                  <div className="mt-4 pt-4 border-t border-border/30">
                    <div className="flex items-center gap-2 mb-3">
                      <FileText className="w-4 h-4 text-muted-foreground" />
                      <span className="text-xs font-medium text-muted-foreground">Source Documents</span>
                    </div>
                    <div className="space-y-2">
                      {matchesToShow.map((match, index) => {
                        const docKey = match.doc_id || match.s3_key || `${match.original_file_name || 'document'}-${index}`;
                        let docName = match.original_file_name;
                        if (!docName && match.s3_key) {
                          const keyParts = match.s3_key.split('/');
                          const fileNameFromKey = keyParts[keyParts.length - 1];
                          if (fileNameFromKey && fileNameFromKey !== match.s3_key) {
                            const uuidMatch = fileNameFromKey.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-(.+)$/i);
                            if (uuidMatch && uuidMatch[1]) {
                              docName = uuidMatch[1];
                            } else if (fileNameFromKey.includes('.')) {
                              docName = fileNameFromKey;
                            }
                          }
                        }
                        if (!docName) {
                          docName = 'Unknown Document';
                        }
                        const pageLabel = match.pageNumbers && match.pageNumbers.length > 0
                          ? `Pages ${match.pageNumbers.join(', ')}`
                          : undefined;
                        const bestScore = typeof match.bestScore === 'number' && Number.isFinite(match.bestScore)
                          ? match.bestScore
                          : undefined;
                        const snippets = Array.isArray(match.topSnippets) ? match.topSnippets : [];
                        const primarySnippet = snippets[0];
                        const s3Url = match.s3_url;
                        const s3Key = s3Url ? extractS3KeyFromUrl(s3Url) || '' : '';
                        const isProcessing = s3Key ? !!processingDocuments[s3Key] : false;
                        const hasSummary = s3Key ? !!documentSummaries[s3Key] : false;

                        return (
                          <div key={docKey} className="bg-muted/30 rounded-lg p-3 text-xs">
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-foreground">
                                    {primarySnippet?.section_title || docName}
                                  </span>
                                  {bestScore !== undefined && (
                                    <span className="text-muted-foreground">
                                      {Math.round(bestScore * 100)}% match
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-2 text-muted-foreground">
                                  <span>📄 {docName}</span>
                                  {pageLabel && <span>{pageLabel}</span>}
                                  <span>{match.totalMatches} chunk{match.totalMatches === 1 ? '' : 's'}</span>
                                </div>
                              </div>
                              {s3Url && (
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handlePreview(
                                      s3Url,
                                      docName,
                                      match.doc_id,
                                      match
                                    )}
                                    className="text-xs text-blue-600 hover:text-blue-800 hover:underline transition-colors flex items-center gap-1"
                                    title="Preview document"
                                  >
                                    <Eye className="w-3 h-3" />
                                    👁️ Preview
                                  </button>
                                  <button
                                    onClick={() => onSummarizeDocument(
                                      s3Url,
                                      docName
                                    )}
                                    disabled={isProcessing || summarizeDocumentPending}
                                    className="text-xs text-green-600 hover:text-green-800 hover:underline transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                    title={isProcessing ? "Processing document... This may take up to 5 minutes for large documents." : "Summarize document"}
                                  >
                                    <FileBarChart className="w-3 h-3" />
                                    {isProcessing ? "⏳ Processing..." : "📊 Summarize"}
                                  </button>
                                  <button
                                    onClick={() => onDownloadFile(
                                      s3Url,
                                      docName,
                                      match.doc_id
                                    )}
                                    disabled={downloadFilePending}
                                    className="text-xs text-primary hover:text-primary/80 hover:underline transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                    title={downloadFilePending ? "Generating download link..." : "Download file"}
                                  >
                                    <Download className="w-3 h-3" />
                                    {downloadFilePending ? "⏳ Generating..." : "⬇️ Download"}
                                  </button>
                                </div>
                              )}
                            </div>

                            {s3Url && s3Key && hasSummary && (
                              <div className="mb-3 p-3 bg-green-900/20 border border-green-800 rounded-lg">
                                <div className="flex items-center gap-2 mb-2">
                                  <FileBarChart className="w-4 h-4 text-green-400" />
                                  <span className="text-sm font-medium text-green-300">Document Summary</span>
                                </div>
                                <p className="text-sm text-green-200 leading-relaxed">
                                  {documentSummaries[s3Key]}
                                </p>
                              </div>
                            )}

                            {s3Url && s3Key && isProcessing && (
                              <div className="mb-3 p-3 bg-blue-900/20 border border-blue-800 rounded-lg">
                                <div className="flex items-center gap-2 mb-2">
                                  <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                                  <span className="text-sm font-medium text-blue-300">Processing Document</span>
                                </div>
                                <p className="text-sm text-blue-200 leading-relaxed">
                                  Extracting text and generating summary... This may take a few minutes for large documents.
                                </p>
                              </div>
                            )}

                            <div className="space-y-1">
                              {snippets.map((snippet, snippetIndex) => (
                                <p key={`${snippet.chunk_id}-${snippetIndex}`} className="text-muted-foreground leading-relaxed">
                                  {snippet.text?.substring(0, 200)}
                                  {snippet.text && snippet.text.length > 200 ? '...' : ''}
                                </p>
                              ))}
                            </div>
                          </div>
                        );
                      })}

                      {matches.length > 3 && (
                        <button
                          onClick={() => onToggleSourceExpansion(message.id)}
                          className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1 py-2 px-3 rounded-md hover:bg-muted/50"
                          title={isExpanded ? "Click to hide additional sources" : "Click to show all sources"}
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3 h-3" />
                              Show less
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3 h-3" />
                              +{matches.length - 3} more documents
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      ))}

      {/* Loading indicator */}
      {isPending && (
        <div className="flex justify-start">
          <div className="flex items-start space-x-4">
            <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center">
              <Bot className="h-4 w-4 text-secondary-foreground" />
            </div>
            <div className="bg-card rounded-xl px-4 py-3 border border-border">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>

    {/* Document Preview Modal */}
    <DocumentPreview
      open={previewState.open}
      onOpenChange={(open) => setPreviewState({ ...previewState, open })}
      s3Key={previewState.s3Key}
      s3Url={previewState.s3Url}
      fileName={previewState.fileName}
      docId={previewState.docId}
      topSnippets={previewState.topSnippets}
      pageNumbers={previewState.pageNumbers}
    />
    </>
  );
}