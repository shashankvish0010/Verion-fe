'use client';

import React from 'react';
import { Paperclip, Send, File, X, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ChatInputProps {
  prompt: string;
  setPrompt: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  isPending: boolean;
  isUploadingDoc: boolean;
  onUploadClick: () => void;
  showDocumentsModal: boolean;
  setShowDocumentsModal: (show: boolean) => void;
  attachedDocuments?: any[];
  onDetachDocument: (docId: string) => void;
  onDetachAllDocuments: () => void;
  searchMode: 'all' | 'document';
  setSearchMode: (mode: 'all' | 'document') => void;
  onDownloadDocument?: (s3Key: string, fileName: string) => void;
}

const truncateFileName = (fileName: string, maxLength: number): string => {
  if (fileName.length <= maxLength) return fileName;
  
  const extension = fileName.split('.').pop();
  const nameWithoutExt = fileName.substring(0, fileName.lastIndexOf('.'));
  const truncatedName = nameWithoutExt.substring(0, maxLength - 4);
  
  return `${truncatedName}...${extension ? `.${extension}` : ''}`;
};

export default function ChatInput({
  prompt,
  setPrompt,
  onSubmit,
  isPending,
  isUploadingDoc,
  onUploadClick,
  showDocumentsModal,
  setShowDocumentsModal,
  attachedDocuments = [],
  onDetachDocument,
  onDetachAllDocuments,
  searchMode,
  setSearchMode,
  onDownloadDocument,
}: ChatInputProps) {
  return (
    <div className="border-t border-border bg-background">
      {/* Document Upload and Toggle */}
      <div className="mb-3 flex items-center justify-between gap-3 px-4 pt-4">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Attached Documents Display - Compact View */}
          {attachedDocuments && attachedDocuments.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              {/* Show first 2 documents */}
              {attachedDocuments.slice(0, 2).map((doc, index) => (
                <div key={doc.docId} className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/20 rounded-lg text-sm">
                  <File className="w-4 h-4 text-primary" />
                  <span 
                    className="text-foreground font-medium truncate max-w-[120px]" 
                    title={doc.docName}
                  >
                    {truncateFileName(doc.docName, 15)}
                  </span>
                  <button
                    onClick={() => onDetachDocument(doc.docId)}
                    className="ml-2 text-muted-foreground hover:text-destructive transition-colors"
                    title="Remove this document"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              
              {/* Show "+X more" button if there are more than 2 documents */}
              {attachedDocuments.length > 2 && (
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  onClick={() => setShowDocumentsModal(true)}
                  className="gap-2 px-3 py-2 bg-muted/50 hover:bg-muted/70 text-foreground"
                  title={`View all ${attachedDocuments.length} documents`}
                >
                  +{attachedDocuments.length - 2} more
                </Button>
              )}
              
              {/* Detach All Button */}
              {attachedDocuments.length > 1 && (
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  onClick={onDetachAllDocuments}
                  className="gap-2 text-destructive hover:text-destructive"
                  title="Remove all documents"
                >
                  <X className="w-4 h-4" />
                  Remove All
                </Button>
              )}
            </div>
          )}
          
          {/* Document Upload Button */}
          <Button
            type="button"
            variant="glass"
            size="sm"
            onClick={onUploadClick}
            disabled={isUploadingDoc}
            className="gap-2"
            title="Attach documents to chat with them"
          >
            <Paperclip className="w-4 h-4" />
            {isUploadingDoc ? 'Uploading...' : 'Attach Documents'}
          </Button>
        </div>
        
        {/* Search Mode Toggle */}
        {attachedDocuments && attachedDocuments.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 bg-muted/30 rounded-lg">
            <span className="text-xs text-muted-foreground font-medium">Search in:</span>
            <div className="flex items-center gap-1 bg-background rounded-md p-1">
              <button
                onClick={() => setSearchMode('document')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  searchMode === 'document'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Search only in attached documents"
              >
                <div className="flex items-center gap-1">
                  <File className="w-3 h-3" />
                  Documents ({attachedDocuments.length})
                </div>
              </button>
              <button
                onClick={() => setSearchMode('all')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  searchMode === 'all'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Search across all documents"
              >
                <div className="flex items-center gap-1">
                  <Globe className="w-3 h-3" />
                  All Docs
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
      
      {/* Input Form */}
      <form onSubmit={onSubmit} className="px-4 pb-4">
        <div className="flex items-end space-x-2">
          <div className="flex-1">
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                attachedDocuments && attachedDocuments.length > 0 && searchMode === 'document'
                  ? `Ask questions about the ${attachedDocuments.length} attached document${attachedDocuments.length > 1 ? 's' : ''}...`
                  : "Ask me to analyze documents, draft legal content, or find specific information..."
              }
              className="min-h-[44px] pr-12 resize-none"
              disabled={isPending}
            />
          </div>
          <Button 
            type="submit"
            size="sm"
            disabled={!prompt.trim() || isPending}
            className="h-11 px-4"
          >
            {isPending ? (
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-current rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
      </form>

      {/* Documents Modal */}
      {showDocumentsModal && attachedDocuments && attachedDocuments.length > 0 && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-lg shadow-xl max-w-3xl w-full max-h-[80vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-border">
              <div className="flex items-center gap-3">
                <File className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold text-foreground">
                  Attached Documents ({attachedDocuments.length})
                </h2>
              </div>
              <button
                onClick={() => setShowDocumentsModal(false)}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto max-h-[60vh]">
              <div className="grid gap-3">
                {attachedDocuments.map((doc, index) => (
                  <div key={doc.docId} className="flex items-start justify-between p-4 bg-muted/30 rounded-lg border border-border/50 gap-4">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0 mt-1">
                        <File className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 
                          className="font-medium text-foreground break-words leading-tight" 
                          title={doc.docName}
                        >
                          {truncateFileName(doc.docName, 30)}
                        </h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          Uploaded {new Date(doc.uploadedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {onDownloadDocument && (
                        <Button
                          variant="glass"
                          size="sm"
                          onClick={() => onDownloadDocument(doc.s3Key, doc.docName)}
                          className="gap-2 text-primary hover:text-primary/80"
                          title="Download document"
                        >
                          Download
                        </Button>
                      )}
                      <Button
                        variant="glass"
                        size="sm"
                        onClick={() => onDetachDocument(doc.docId)}
                        className="gap-2 text-destructive hover:text-destructive/80"
                        title="Remove document"
                      >
                        <X className="w-4 h-4" />
                        <span className="hidden sm:inline">Remove</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between p-6 border-t border-border bg-muted/20">
              <div className="text-sm text-muted-foreground">
                Documents are persistent for this chat session
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="glass"
                  onClick={() => setShowDocumentsModal(false)}
                >
                  Close
                </Button>
                {attachedDocuments.length > 1 && (
                  <Button
                    variant="glass"
                    onClick={() => {
                      onDetachAllDocuments();
                      setShowDocumentsModal(false);
                    }}
                    className="gap-2 text-destructive hover:text-destructive"
                  >
                    <X className="w-4 h-4" />
                    Remove All
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
