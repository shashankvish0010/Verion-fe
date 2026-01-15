import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  FileText, 
  Search, 
  PenTool, 
  Scale, 
  FileSearch, 
  Languages, 
  Mic, 
  Video,
  Upload,
  Sparkles,
  Bot,
  User,
  Send,
  ArrowLeft,
  FileBarChart,
  ChevronDown,
  ChevronUp,
  Paperclip,
  X,
  Globe,
  File,
  Eye,
  MoreHorizontal,
  Download
} from "lucide-react";
import { useChatHistory, useSendMessage, type ChatMessage, useDownloadFile, useSummarizeDocument } from "@/features/ai-chat";
import type { DocumentMatch, DocumentSnippet } from "@/features/chat-sessions/calls";
import ChatSidebar from "@/components/ChatSidebar";
import { 
  useSessionMessages,
  useSendMessage as useSessionSendMessage,
  useCreateSession,
  useAttachDocument,
  useDetachDocument,
  useDetachAllDocuments,
  useAttachDocuments,
  useChatSessions
} from "@/features/chat-sessions";
import { useQueryClient } from "@tanstack/react-query";
import { extractS3KeyFromUrl, getFilenameFromS3Key } from "@/lib/s3-utils";
import DocumentPreview from "@/components/DocumentPreview";

// Utility function to truncate file names
const truncateFileName = (fileName: string, maxLength: number): string => {
  if (fileName.length <= maxLength) return fileName;
  
  const extension = fileName.split('.').pop();
  const nameWithoutExt = fileName.substring(0, fileName.lastIndexOf('.'));
  const truncatedName = nameWithoutExt.substring(0, maxLength - 4); // -4 for "..."
  
  return `${truncatedName}...${extension ? `.${extension}` : ''}`;
};

const CommandInterface = () => {
  const [prompt, setPrompt] = useState("");
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [hasMessages, setHasMessages] = useState(false);
  const [expandedSources, setExpandedSources] = useState<{ [messageId: string]: boolean }>({});
  const [documentSummaries, setDocumentSummaries] = useState<{ [s3Key: string]: string }>({});
  const [processingDocuments, setProcessingDocuments] = useState<{ [s3Key: string]: boolean }>({});
  const [searchMode, setSearchMode] = useState<'all' | 'document'>('all');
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
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [showDocumentsModal, setShowDocumentsModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const queryClient = useQueryClient();
  
  // Use session-based chat instead of the old chat history
  const { data: messagesData, isLoading: messagesLoading } = useSessionMessages(currentSessionId || '');
  const { data: sessionsData } = useChatSessions();
  const sendMessage = useSessionSendMessage();
  const createSession = useCreateSession();
  const downloadFile = useDownloadFile();
  const summarizeDocument = useSummarizeDocument();
  const attachDocument = useAttachDocument();
  const detachDocument = useDetachDocument();
  const detachAllDocuments = useDetachAllDocuments();
  const attachDocuments = useAttachDocuments();
  
  // Get current session data
  const currentSession = sessionsData?.data?.find(s => s.id === currentSessionId);

  // Handle document preview
  const handlePreviewFile = (s3Url: string, fileName: string, docId?: string, match?: DocumentMatch) => {
    const s3Key = extractS3KeyFromUrl(s3Url);
    setPreviewState({
      open: true,
      s3Key: s3Key ?? undefined, // Convert null to undefined
      s3Url,
      fileName,
      docId,
      topSnippets: match?.topSnippets || [],
      pageNumbers: match?.pageNumbers || [],
    });
  };

  // Enhanced download function using presigned URLs
  const handleDownloadFile = async (s3Url: string, fileName: string, docId?: string) => {
    const s3Key = extractS3KeyFromUrl(s3Url);
    
    if (!s3Key) {
      console.error('Could not extract S3 key from URL:', s3Url);
      return;
    }

    try {
      await downloadFile.mutateAsync({ 
        s3Key, 
        fileName: fileName || getFilenameFromS3Key(s3Key),
        docId,
      });
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  // Toggle source expansion for a specific message
  const toggleSourceExpansion = (messageId: string) => {
    setExpandedSources(prev => ({
      ...prev,
      [messageId]: !prev[messageId]
    }));
  };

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

  // Handle document summarization
  const handleSummarizeDocument = async (s3Url: string, fileName: string) => {
    const s3Key = extractS3KeyFromUrl(s3Url);
    
    if (!s3Key) {
      console.error('Could not extract S3 key from URL:', s3Url);
      return;
    }

    // Check if we already have a summary for this document
    if (documentSummaries[s3Key]) {
      // Show existing summary in a modal or expandable section
      console.log('Summary already exists for this document');
      return;
    }

    // Check if this document is already being processed
    if (processingDocuments[s3Key]) {
      console.log('Document is already being processed');
      return;
    }

    try {
      // Mark this document as being processed
      setProcessingDocuments(prev => ({
        ...prev,
        [s3Key]: true
      }));

      // Show processing message
      console.log('Processing document summarization...');

      // Call the summarization API
      const result = await summarizeDocument.mutateAsync({ 
        s3Key, 
        fileName 
      });
      
      // Store the summary in state
      setDocumentSummaries(prev => ({
        ...prev,
        [s3Key]: result.summary
      }));
    } catch (error: any) {
      console.error('Summarization failed:', error);
      
      // Check if it's a timeout error and show appropriate message
      const isTimeout = error?.code === 'ECONNABORTED' || 
                       error?.message?.includes('timeout') || 
                       error?.message?.includes('socket hang up') ||
                       error?.message?.includes('Network Error');
      
      if (isTimeout) {
        console.log('Summarization is taking longer than expected. The process may still be running in the background.');
      }
    } finally {
      // Mark this document as no longer being processed
      setProcessingDocuments(prev => ({
        ...prev,
        [s3Key]: false
      }));
    }
  };
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messages = messagesData?.data?.messages || [];
  
  // Debug logging
  console.log('Debug - Current state:', {
    currentSessionId,
    hasMessages,
    messagesLength: messages.length,
    messagesData: messagesData,
    showChatView: currentSessionId || hasMessages
  });

  const quickActions = [
    { 
      icon: Upload, 
      label: "Upload Documents", 
      description: "Process up to 400,000 files",
      color: "primary",
      href: "/upload"
    },
    { 
      icon: FileBarChart, 
      label: "Document Summarizer", 
      description: "Get AI summaries of documents",
      color: "secondary",
      href: "/document-summarizer"
    },
    { 
      icon: PenTool, 
      label: "Draft Legal Content", 
      description: "Generate complaints & legal docs",
      color: "accent",
      href: "/draft-document"
    },
    { 
      icon: Languages, 
      label: "Translate", 
      description: "Korean ↔ English translation",
      color: "accent",
      href: "/translate"
    },
    { 
      icon: Mic, 
      label: "Transcribe Audio", 
      description: "Convert audio to text",
      color: "secondary",
      href: "/transcribe-audio"
    },
    { 
      icon: Video, 
      label: "Transcribe Video", 
      description: "Extract text from video files",
      color: "secondary",
      href: "/transcribe-video"
    },
  ];

  // Handle document upload (single or multiple files)
  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    
    setIsUploadingDoc(true);
    try {
      let sessionId = currentSessionId;
      
      // If no current session (main dashboard), create a new one
      if (!sessionId) {
        const newSession = await createSession.mutateAsync({
          title: `Chat with ${files.length} document${files.length > 1 ? 's' : ''}`,
          description: `Document-focused chat session`
        });
        sessionId = newSession.data.id;
        setCurrentSessionId(sessionId);
        setHasMessages(true);
        
        // Invalidate sessions list to show the new session
        queryClient.invalidateQueries({ queryKey: ['chat-sessions', 'sessions'] });
      }
      
      // Process each file individually to allow partial success
      const uploadResults = await Promise.allSettled(
        files.map(async (file) => {
          try {
            const formData = new FormData();
            formData.append('document', file);
            
            const uploadResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/v1/documents/upload-and-process`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`,
              },
              body: formData,
            });
            
            if (!uploadResponse.ok) {
              throw new Error(`HTTP ${uploadResponse.status}: Failed to upload ${file.name}`);
            }
            
            const uploadData = await uploadResponse.json();
            
            if (!uploadData.success) {
              throw new Error(uploadData.message || `Upload failed for ${file.name}`);
            }
            
            return {
              success: true,
              data: {
                docId: uploadData.data.docId,
                docName: uploadData.data.fileName,
                s3Key: uploadData.data.s3Key
              },
              fileName: file.name
            };
          } catch (error: any) {
            console.error(`Upload failed for ${file.name}:`, error);
            return {
              success: false,
              error: error.message,
              fileName: file.name
            };
          }
        })
      );
      
      // Separate successful and failed uploads
      const successfulUploads = uploadResults
        .filter((result): result is PromiseFulfilledResult<{ success: true; data: any; fileName: string }> => 
          result.status === 'fulfilled' && result.value.success
        )
        .map(result => result.value.data);
      
      const failedUploads = uploadResults
        .filter((result): result is PromiseFulfilledResult<{ success: false; error: string; fileName: string }> => 
          result.status === 'fulfilled' && !result.value.success
        )
        .map(result => ({ fileName: result.value.fileName, error: result.value.error }));
      
      // If we have successful uploads, attach them to the session
      if (successfulUploads.length > 0) {
        if (successfulUploads.length === 1) {
          await attachDocument.mutateAsync({
            sessionId: sessionId,
            request: successfulUploads[0]
          });
        } else {
          await attachDocuments.mutateAsync({
            sessionId: sessionId,
            request: { documents: successfulUploads }
          });
        }
        
        // Automatically switch to document mode
        setSearchMode('document');
      }
      
      // Show results to user
      if (successfulUploads.length > 0 && failedUploads.length === 0) {
        // All successful
        alert(`✅ All ${successfulUploads.length} document${successfulUploads.length > 1 ? 's' : ''} attached successfully! Chat is now searching within these documents.`);
      } else if (successfulUploads.length > 0 && failedUploads.length > 0) {
        // Partial success
        const failedList = failedUploads.map(f => `• ${f.fileName}: ${f.error}`).join('\n');
        alert(`⚠️ Partial success!\n\n✅ ${successfulUploads.length} document${successfulUploads.length > 1 ? 's' : ''} attached successfully\n❌ ${failedUploads.length} failed:\n${failedList}\n\nChat is now searching within the successfully attached documents.`);
      } else {
        // All failed
        const failedList = failedUploads.map(f => `• ${f.fileName}: ${f.error}`).join('\n');
        throw new Error(`All uploads failed:\n${failedList}`);
      }
      
    } catch (error: any) {
      console.error('Document upload error:', error);
      alert(`❌ Failed to attach documents:\n\n${error.message}`);
    } finally {
      setIsUploadingDoc(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Handle document detachment
  const handleDetachDocument = async (docId: string) => {
    if (!currentSessionId) return;
    
    try {
      await detachDocument.mutateAsync({ sessionId: currentSessionId, docId });
      // If this was the last document, switch to all documents mode
      if (currentSession?.attachedDocuments?.length === 1) {
        setSearchMode('all');
      }
    } catch (error: any) {
      console.error('Document detach error:', error);
      alert(`Failed to detach document: ${error.message}`);
    }
  };

  // Handle detaching all documents
  const handleDetachAllDocuments = async () => {
    if (!currentSessionId) return;
    
    try {
      await detachAllDocuments.mutateAsync(currentSessionId);
      setSearchMode('all');
      alert('All documents detached from chat. Now searching across all documents.');
    } catch (error: any) {
      console.error('Detach all documents error:', error);
      alert(`Failed to detach all documents: ${error.message}`);
    }
  };

  // Handle document download
  const handleDocumentDownload = async (s3Key: string, fileName: string, docId?: string) => {
    try {
      // Generate a presigned URL for download
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/v1/documents/download-url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ s3Key, fileName, docId }),
      });

      if (!response.ok) {
        throw new Error('Failed to get download URL');
      }

      const data = await response.json();
      
      if (data.success && data.data.downloadUrl) {
        // Create a temporary link and trigger download
        const link = document.createElement('a');
        link.href = data.data.downloadUrl;
        link.download = fileName;
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        throw new Error(data.message || 'Failed to get download URL');
      }
    } catch (error: any) {
      console.error('Document download error:', error);
      alert(`Failed to download document: ${error.message}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    
    // Clear the input immediately for better UX
    const messageToSend = prompt;
    setPrompt("");
    
    // Open chat view immediately when sending first message
    if (!hasMessages && !currentSessionId) {
      setHasMessages(true);
    }
    
    console.log('Debug - Before submit:', {
      currentSessionId,
      hasMessages,
      prompt: messageToSend,
      searchMode
    });
    
    // Test backend connectivity first
    try {
      const healthCheck = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/health`);
      console.log('Debug - Backend health check:', healthCheck.status);
    } catch (healthErr) {
      console.error('Debug - Backend not accessible:', healthErr);
      alert('Backend server is not accessible. Please check if the server is running.');
      // Restore prompt on connectivity error
      setPrompt(messageToSend);
      // Reset hasMessages if it was the first message
      if (!currentSessionId) {
        setHasMessages(false);
      }
      return;
    }
    
    try {
      const response = await sendMessage.mutateAsync({ 
        message: messageToSend,
        sessionId: currentSessionId || undefined,
        searchMode: searchMode
      });
      
      console.log('Debug - After submit response:', {
        response: response.data,
        currentSessionId,
        hasMessages,
        searchMode
      });
      
      // If this was a new chat, navigate to the created session
      if (!currentSessionId && response.data.sessionId) {
        console.log('Debug - Creating new session, setting sessionId to:', response.data.sessionId);
        setCurrentSessionId(response.data.sessionId);
        setHasMessages(true);
        
        // Invalidate sessions list to show the new session
        queryClient.invalidateQueries({ queryKey: ['chat-sessions', 'sessions'] });
        // Invalidate messages for the new session
        queryClient.invalidateQueries({ queryKey: ['chat-sessions', 'messages', response.data.sessionId] });
      } else {
        // For existing sessions, ensure hasMessages is set
        if (!hasMessages) {
          console.log('Debug - Existing session, setting hasMessages to true');
          setHasMessages(true);
        }
      }
    } catch (err: any) {
      console.error('Debug - Submit error:', err);
      
      // Restore prompt on error so user can retry
      setPrompt(messageToSend);
      
      // Reset hasMessages if it was the first message and there's an error
      if (!currentSessionId && !messages.length) {
        setHasMessages(false);
      }
      
      // Show user-friendly error message
      if (err.code === 'ECONNABORTED') {
        alert('Request timed out. The AI is taking longer than expected to respond. Please try again.');
      } else if (err.response?.status === 401) {
        alert('Authentication failed. Please log in again.');
      } else {
        alert('Failed to send message. Please try again.');
      }
    }
  };

  const handleBackToDashboard = () => {
    setCurrentSessionId(null);
    setHasMessages(false);
    setPrompt('');
    // Clear messages by invalidating the query
    queryClient.removeQueries({ queryKey: ['chat-sessions', 'messages', ''] });
  };

  const handleNewChat = () => {
    setCurrentSessionId(null);
    setHasMessages(false);
    setPrompt('');
    // Don't create session immediately - wait for first message
  };

  const handleSessionSelect = (sessionId: string | null) => {
    setCurrentSessionId(sessionId);
    setHasMessages(!!sessionId); // Set hasMessages to true if selecting a session
    setPrompt('');
    
    // If selecting a session, invalidate messages to load them
    if (sessionId) {
      queryClient.invalidateQueries({ queryKey: ['chat-sessions', 'messages', sessionId] });
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Only auto-scroll when new messages are added, not on initial load
  useEffect(() => {
    // Only scroll if we have messages and we're in chat view
    if (messages.length > 0 && (currentSessionId || hasMessages)) {
      // Add a small delay to ensure DOM is updated
      setTimeout(() => {
    scrollToBottom();
      }, 100);
    }
  }, [messages.length, currentSessionId, hasMessages]);

  // Auto-set hasMessages when messages are loaded
  useEffect(() => {
    if (messages.length > 0 && !hasMessages) {
      console.log('Debug - Auto-setting hasMessages to true because messages exist');
      setHasMessages(true);
    }
  }, [messages.length, hasMessages]);

  // Maintain hasMessages state even during refetches when session exists
  useEffect(() => {
    if (currentSessionId && !hasMessages) {
      setHasMessages(true);
    }
  }, [currentSessionId, hasMessages]);

  return (
    <div className="w-full min-h-screen flex">
      {/* Sidebar - Always Visible and Sticky */}
      <div className="w-80 flex-shrink-0 h-screen sticky top-0">
        <ChatSidebar
          currentSessionId={currentSessionId || undefined}
          onSessionSelect={handleSessionSelect}
          onNewChat={handleNewChat}
        />
      </div>
      
      {/* Main Command Interface */}
      <div className="flex-1 min-h-screen flex flex-col p-6">
        {currentSessionId || hasMessages || messages.length > 0 ? (
          /* Chat View - Full Height */
          <div className="flex flex-col h-full">
            {/* Header */}
            <div className="flex-shrink-0 p-4 border-b border-border/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img 
                    src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/images-12.jpeg" 
                    alt="K&B Legal AI Logo"
                    className="w-8 h-8 object-contain"
                  />
                  <div>
                    <h1 className="text-lg font-semibold text-foreground">Legal AI Assistant</h1>
                    <p className="text-xs text-muted-foreground">Active conversation</p>
                  </div>
                </div>
                <Button
                  variant="glass"
                  size="sm"
                  onClick={handleBackToDashboard}
                  className="gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Dashboard
                </Button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6 min-h-0">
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
                        : 'bg-card text-foreground border border-border/60'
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
                                      <div className="flex items-center gap-2">
                                        {s3Url && (
                                          <button
                                            onClick={() => handleSummarizeDocument(
                                              s3Url,
                                              docName
                                            )}
                                            disabled={isProcessing || summarizeDocument.isPending}
                                            className="text-xs text-green-600 hover:text-green-800 hover:underline transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                            title={isProcessing ? "Processing document... This may take up to 5 minutes for large documents." : "Summarize document"}
                                          >
                                            <FileBarChart className="w-3 h-3" />
                                            {isProcessing ? "⏳ Processing..." : "📊 Summarize"}
                                          </button>
                                        )}
                                        {s3Url && (
                                          <div className="flex items-center gap-2">
                                            <button
                                              onClick={() => handlePreviewFile(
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
                                              onClick={() => handleDownloadFile(
                                                s3Url,
                                                docName,
                                                match.doc_id
                                              )}
                                              disabled={downloadFile.isPending}
                                              className="text-xs text-primary hover:text-primary/80 hover:underline transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                              title={downloadFile.isPending ? "Generating download link..." : "Download file"}
                                            >
                                              <Download className="w-3 h-3" />
                                              {downloadFile.isPending ? "⏳ Generating..." : "⬇️ Download"}
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {s3Url && s3Key && hasSummary && (
                                      <div className="mb-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                                        <div className="flex items-center gap-2 mb-2">
                                          <FileBarChart className="w-4 h-4 text-green-600" />
                                          <span className="text-sm font-medium text-green-800 dark:text-green-200">Document Summary</span>
                                        </div>
                                        <p className="text-sm text-green-700 dark:text-green-300 leading-relaxed">
                                          {documentSummaries[s3Key]}
                                        </p>
                                      </div>
                                    )}

                                    {s3Url && s3Key && isProcessing && (
                                      <div className="mb-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                                        <div className="flex items-center gap-2 mb-2">
                                          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                                          <span className="text-sm font-medium text-blue-800 dark:text-blue-200">Processing Document</span>
                                        </div>
                                        <p className="text-sm text-blue-700 dark:text-blue-300 leading-relaxed">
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
                                  onClick={() => toggleSourceExpansion(message.id)}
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
              {sendMessage.isPending && (
                <div className="flex justify-start">
                  <div className="flex items-start space-x-4">
                    <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center">
                      <Bot className="h-4 w-4 text-secondary-foreground" />
                    </div>
                    <div className="bg-card rounded-xl px-4 py-3 border border-border/60">
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="flex-shrink-0 border-t border-border/30 p-4">
              {/* Document Upload and Toggle */}
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Attached Documents Display - Compact View */}
                  {currentSession?.attachedDocuments && currentSession.attachedDocuments.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Show first 2 documents */}
                      {currentSession.attachedDocuments.slice(0, 2).map((doc, index) => (
                        <div key={doc.docId} className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/20 rounded-lg text-sm">
                          <File className="w-4 h-4 text-primary" />
                          <span 
                            className="text-foreground font-medium truncate max-w-[120px]" 
                            title={doc.docName}
                          >
                            {truncateFileName(doc.docName, 15)}
                          </span>
                          <button
                            onClick={() => handleDetachDocument(doc.docId)}
                            className="ml-2 text-muted-foreground hover:text-destructive transition-colors"
                            title="Remove this document"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      
                      {/* Show "+X more" button if there are more than 2 documents */}
                      {currentSession.attachedDocuments.length > 2 && (
                        <Button
                          type="button"
                          variant="glass"
                          size="sm"
                          onClick={() => setShowDocumentsModal(true)}
                          className="gap-2 px-3 py-2 bg-muted/50 hover:bg-muted/70 text-foreground"
                          title={`View all ${currentSession.attachedDocuments.length} documents`}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                          +{currentSession.attachedDocuments.length - 2} more
                        </Button>
                      )}
                      
                      {/* Detach All Button */}
                      {currentSession.attachedDocuments.length > 1 && (
                        <Button
                          type="button"
                          variant="glass"
                          size="sm"
                          onClick={handleDetachAllDocuments}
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
                  {currentSessionId && (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.ics,.txt,.csv,.tif,.tiff,.jpg,.jpeg,.png"
                        multiple
                        onChange={handleDocumentUpload}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        variant="glass"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingDoc}
                        className="gap-2"
                        title="Attach documents to chat with them"
                      >
                        <Paperclip className="w-4 h-4" />
                        {isUploadingDoc ? 'Uploading...' : 'Attach Documents'}
                      </Button>
                    </>
                  )}
                </div>
                
                {/* Search Mode Toggle */}
                {currentSession?.attachedDocuments && currentSession.attachedDocuments.length > 0 && (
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
                          Documents ({currentSession.attachedDocuments.length})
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
              
              <form onSubmit={handleSubmit} className="relative">
                <div className="flex items-end space-x-2">
                  <div className="flex-1">
                    <Input
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder={
                        currentSession?.attachedDocuments && currentSession.attachedDocuments.length > 0 && searchMode === 'document'
                          ? `Ask questions about the ${currentSession.attachedDocuments.length} attached document${currentSession.attachedDocuments.length > 1 ? 's' : ''} (persistent for this chat)...`
                          : "Ask me to analyze documents, draft legal content, or find specific information..."
                      }
                      className="min-h-[44px] pr-12 resize-none"
                      disabled={sendMessage.isPending}
                    />
                  </div>
                   <Button 
                     type="submit"
                     size="sm"
                     disabled={!prompt.trim() || sendMessage.isPending}
                     className="h-11 px-4"
                   >
                     {sendMessage.isPending ? (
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
            </div>
          </div>
        ) : (
          /* Welcome View - Original Command Interface */
          <div className="command-interface rounded-2xl p-8 flex flex-col overflow-hidden h-max">
        <div className="space-y-6 flex-shrink-0">
          <div className="text-center space-y-4">
                <div className="flex items-center justify-center">
            <img 
              src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/images-12.jpeg" 
              alt="K&B Legal AI Logo"
                    className="w-16 h-16 object-contain"
            />
                </div>
            <h2 className="text-2xl font-semibold text-foreground">Legal AI Command Center</h2>
            <p className="text-sm text-muted-foreground">Process, analyze, and work with your legal documents using AI</p>
            <p className="text-xs text-muted-foreground mt-1">
              💡 Tip: Click the <Paperclip className="w-3 h-3 inline mx-1" /> button to attach a document for focused chat
            </p>
          </div>
          
          <form onSubmit={handleSubmit} className="relative">
            <div className="relative">
              <Input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask me to analyze documents, draft legal content, or attach documents to chat with them..."
                className="w-full h-14 px-6 pr-20 text-base bg-card/60 backdrop-blur-xl border border-border/60 focus:border-primary/60 rounded-xl text-foreground placeholder:text-muted-foreground"
              />
              
              {/* Hidden file input for document upload */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ics,.txt,.csv,.tif,.tiff,.jpg,.jpeg,.png"
                multiple
                onChange={handleDocumentUpload}
                className="hidden"
              />
              
              {/* Document Upload Button */}
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingDoc}
                className="absolute right-16 top-2 h-10 px-3"
                title="Attach documents to start a focused chat"
              >
                {isUploadingDoc ? (
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Paperclip className="w-4 h-4" />
                )}
              </Button>
              
              {/* Submit Button */}
               <Button 
                 type="submit"
                 size="sm"
                 variant="hero"
                 className="absolute right-2 top-2 h-10"
                 disabled={!prompt.trim() || sendMessage.isPending}
               >
                 {sendMessage.isPending ? (
                   <div className="flex space-x-1">
                     <div className="w-2 h-2 bg-current rounded-full animate-bounce"></div>
                     <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                     <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                   </div>
                 ) : (
                   <Sparkles className="w-4 h-4" />
                 )}
               </Button>
            </div>
          </form>
        </div>

        {/* Chat area inside the command center */}
       

      {/* Quick Actions Grid */}
            <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
        {quickActions.map((action, index) => {
          const Icon = action.icon;
          return (
            <Button
              key={index}
              variant="glass"
              className="h-auto p-4 flex flex-col items-center space-y-3 hover:scale-105 transition-all duration-300"
              onClick={() => { if ((action as any).href) router.push((action as any).href); }}
            >
              <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <div className="text-center space-y-1">
                <div className="font-medium text-sm text-foreground">{action.label}</div>
                <div className="text-xs text-muted-foreground leading-tight">
                  {action.description}
                </div>
              </div>
            </Button>
          );
        })}
            </div>
          </div>
        )}

      {/* Documents Modal */}
      {showDocumentsModal && currentSession?.attachedDocuments && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-lg shadow-xl max-w-3xl w-full max-h-[80vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-border">
              <div className="flex items-center gap-3">
                <File className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold text-foreground">
                  Attached Documents ({currentSession.attachedDocuments.length})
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
                {currentSession.attachedDocuments.map((doc, index) => (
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
                      <Button
                        variant="glass"
                        size="sm"
                        onClick={() => handleDocumentDownload(doc.s3Key, doc.docName, doc.docId)}
                        className="gap-2 text-primary hover:text-primary/80"
                        title="Download document"
                      >
                        <Download className="w-4 h-4" />
                        <span className="hidden sm:inline">Download</span>
                      </Button>
                      <Button
                        variant="glass"
                        size="sm"
                        onClick={() => handleDetachDocument(doc.docId)}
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
                {currentSession.attachedDocuments.length > 1 && (
                  <Button
                    variant="glass"
                    onClick={() => {
                      handleDetachAllDocuments();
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
    </div>
  );
};

export default CommandInterface;