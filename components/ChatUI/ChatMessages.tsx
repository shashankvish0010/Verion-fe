'use client';

import React from 'react';
import { Bot, User, File, FileText, FileBarChart, Download, X, ChevronDown, ChevronUp, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ChatMessagesProps {
  messages: any[];
  expandedSources: { [messageId: string]: boolean };
  onToggleSourceExpansion: (messageId: string) => void;
  onSummarizeDocument: (s3Url: string, fileName: string) => void;
  onDownloadFile: (s3Url: string, fileName: string) => void;
  processingDocuments: { [s3Key: string]: boolean };
  documentSummaries: { [s3Key: string]: string };
  summarizeDocumentPending: boolean;
  downloadFilePending: boolean;
  isPending: boolean;
  extractS3KeyFromUrl: (url: string) => string;
}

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
  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {messages.map((message: any) => (
        <div
          key={message.id}
          className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div className={`flex items-start space-x-4 max-w-[85%] ${message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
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
            <div className={`rounded-xl px-4 py-3 shadow-sm ${
              message.type === 'user'
                ? 'bg-primary text-primary-foreground'
                : 'bg-card text-foreground border border-border'
            }`}>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
              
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
              {message.type === 'assistant' && message.sources && message.sources.length > 0 && (
                <div className="mt-4 pt-4 border-t border-border/30">
                  <div className="flex items-center gap-2 mb-3">
                    <FileText className="w-4 h-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">Source Documents</span>
                  </div>
                  <div className="space-y-2">
                    {(() => {
                      const isExpanded = expandedSources[message.id] || false;
                      
                      const uniqueSources = message.sources.filter((source: any, index: number, self: any[]) => 
                        index === self.findIndex((s: any) => s.chunk_id === source.chunk_id)
                      );
                      
                      const sourcesToShow = isExpanded ? uniqueSources : uniqueSources.slice(0, 3);

                      const groupedSources = sourcesToShow.reduce((acc: any, source: any) => {
                        const fileName = source.original_file_name || 'Unknown Document';
                        if (!acc[fileName]) {
                          acc[fileName] = {
                            file: source,
                            sources: []
                          };
                        }
                        acc[fileName].sources.push(source);
                        return acc;
                      }, {});

                      return Object.entries(groupedSources).map(([fileName, group]: [string, any]) => {
                        const fileSource = group.file;
                        const pages = group.sources
                          .map((s: any) => s.page_number)
                          .filter((page: number) => page !== null && page !== undefined)
                          .sort((a: number, b: number) => a - b);
                        
                        return (
                          <div key={fileName} className="bg-muted/30 rounded-lg p-3 text-xs">
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-foreground">
                                  {fileSource.section_title || `Section`}
                                </span>
                                {pages.length > 0 && (
                                  <span className="text-muted-foreground">
                                    Pages {pages.join(', ')}
                                  </span>
                                )}
                              </div>
                              <span className="text-muted-foreground">
                                {Math.round(fileSource.score * 100)}% match
                              </span>
                            </div>
                            
                            {fileSource.original_file_name && (
                              <div className="mb-2 flex items-center justify-between">
                                <div className="text-xs text-primary font-medium">
                                  📄 {fileSource.original_file_name}
                                </div>
                                {fileSource.s3_url && (
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => onSummarizeDocument(
                                        fileSource.s3_url!, 
                                        fileSource.original_file_name || 'download'
                                      )}
                                      disabled={processingDocuments[extractS3KeyFromUrl(fileSource.s3_url!) || ''] || summarizeDocumentPending}
                                      className="text-xs text-green-600 hover:text-green-800 hover:underline transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                      title={processingDocuments[extractS3KeyFromUrl(fileSource.s3_url!) || ''] ? "Processing document... This may take up to 5 minutes for large documents." : "Summarize document"}
                                    >
                                      <FileBarChart className="w-3 h-3" />
                                      {processingDocuments[extractS3KeyFromUrl(fileSource.s3_url!) || ''] ? "⏳ Processing..." : "📊 Summarize"}
                                    </button>
                                    <button
                                      onClick={() => onDownloadFile(
                                        fileSource.s3_url!, 
                                        fileSource.original_file_name || 'download'
                                      )}
                                      disabled={downloadFilePending}
                                      className="text-xs text-primary hover:text-primary/80 hover:underline transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                      title={downloadFilePending ? "Generating download link..." : "Download file"}
                                    >
                                      {downloadFilePending ? "⏳ Generating..." : "⬇️ Download"}
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                            
                            {/* Document Summary */}
                            {fileSource.s3_url && documentSummaries[extractS3KeyFromUrl(fileSource.s3_url) || ''] && (
                              <div className="mb-3 p-3 bg-green-900/20 border border-green-800 rounded-lg">
                                <div className="flex items-center gap-2 mb-2">
                                  <FileBarChart className="w-4 h-4 text-green-400" />
                                  <span className="text-sm font-medium text-green-300">Document Summary</span>
                                </div>
                                <p className="text-sm text-green-200 leading-relaxed">
                                  {documentSummaries[extractS3KeyFromUrl(fileSource.s3_url) || '']}
                                </p>
                              </div>
                            )}

                            {/* Processing Indicator */}
                            {fileSource.s3_url && processingDocuments[extractS3KeyFromUrl(fileSource.s3_url) || ''] && (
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
                              {group.sources.map((source: any, index: number) => (
                                <p key={source.chunk_id} className="text-muted-foreground leading-relaxed">
                                  {source.text.substring(0, 200)}...
                                </p>
                              ))}
                            </div>
                          </div>
                        );
                      });
                    })()}
                    {(() => {
                      const uniqueSources = message.sources.filter((source: any, index: number, self: any[]) => 
                        index === self.findIndex((s: any) => s.chunk_id === source.chunk_id)
                      );
                      const isExpanded = expandedSources[message.id] || false;
                      const hasMoreSources = uniqueSources.length > 3;
                      
                      if (!hasMoreSources) return null;
                      
                      return (
                        <>
                          {!isExpanded && (
                            <button
                              onClick={() => onToggleSourceExpansion(message.id)}
                              className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1 py-2 px-3 rounded-md hover:bg-muted/50"
                              title="Click to show all sources"
                            >
                              <ChevronDown className="w-3 h-3" />
                              +{uniqueSources.length - 3} more sources
                            </button>
                          )}
                          {isExpanded && (
                            <button
                              onClick={() => onToggleSourceExpansion(message.id)}
                              className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1 py-2 px-3 rounded-md hover:bg-muted/50"
                              title="Click to hide additional sources"
                            >
                              <ChevronUp className="w-3 h-3" />
                              Show less
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}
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
  );
}
