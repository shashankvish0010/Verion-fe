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
  ArrowLeft
} from "lucide-react";
import { useChatHistory, useSendMessage, type ChatMessage } from "@/features/ai-chat";
import ChatSidebar from "@/components/ChatSidebar";
import { 
  useSessionMessages,
  useSendMessage as useSessionSendMessage,
  useCreateSession
} from "@/features/chat-sessions";
import { useQueryClient } from "@tanstack/react-query";

const CommandInterface = () => {
  const [prompt, setPrompt] = useState("");
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [hasMessages, setHasMessages] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  
  // Use session-based chat instead of the old chat history
  const { data: messagesData, isLoading: messagesLoading } = useSessionMessages(currentSessionId || '');
  const sendMessage = useSessionSendMessage();
  const createSession = useCreateSession();
  // Direct S3 download function
  const downloadFileFromS3 = (s3Url: string, fileName: string) => {
    try {
      const link = document.createElement('a');
      link.href = s3Url;
      link.download = fileName;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Download failed:', error);
    }
  };
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messages = messagesData?.data || [];
  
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
      icon: Search, 
      label: "Search Documents", 
      description: "Find relevant files instantly",
      color: "secondary"
    },
    { 
      icon: PenTool, 
      label: "Draft Legal Content", 
      description: "Generate complaints & legal docs",
      color: "accent"
    },
    { 
      icon: Scale, 
      label: "Identify Causes", 
      description: "Analyze legal causes of action",
      color: "success"
    },
    { 
      icon: FileSearch, 
      label: "Summarize Cases", 
      description: "Extract key insights efficiently",
      color: "primary"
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    
    console.log('Debug - Before submit:', {
      currentSessionId,
      hasMessages,
      prompt
    });
    
    // Test backend connectivity first
    try {
      const healthCheck = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/health`);
      console.log('Debug - Backend health check:', healthCheck.status);
    } catch (healthErr) {
      console.error('Debug - Backend not accessible:', healthErr);
      alert('Backend server is not accessible. Please check if the server is running.');
      return;
    }
    
    try {
      const response = await sendMessage.mutateAsync({ 
        message: prompt,
        sessionId: currentSessionId || undefined
      });
      
      console.log('Debug - After submit response:', {
        response: response.data,
        currentSessionId,
        hasMessages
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
        // For existing sessions, just set hasMessages
        console.log('Debug - Existing session, setting hasMessages to true');
        setHasMessages(true);
      }
      
      setPrompt("");
    } catch (err: any) {
      console.error('Debug - Submit error:', err);
      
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

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Auto-set hasMessages when messages are loaded
  useEffect(() => {
    if (messages.length > 0 && !hasMessages) {
      console.log('Debug - Auto-setting hasMessages to true because messages exist');
      setHasMessages(true);
    }
  }, [messages.length, hasMessages]);

  return (
    <div className="w-full h-full flex">
      {/* Sidebar - Always Visible */}
      <div className="w-80 flex-shrink-0 h-full">
        <ChatSidebar
          currentSessionId={currentSessionId || undefined}
          onSessionSelect={handleSessionSelect}
          onNewChat={handleNewChat}
        />
      </div>
      
      {/* Main Command Interface */}
      <div className="flex-1 h-full flex flex-col p-6">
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
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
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
                      
                      {/* Display source clauses for assistant messages */}
                      {message.type === 'assistant' && message.sources && message.sources.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-border/30">
                          <div className="flex items-center gap-2 mb-3">
                            <FileText className="w-4 h-4 text-muted-foreground" />
                            <span className="text-xs font-medium text-muted-foreground">Source Documents</span>
                          </div>
                          <div className="space-y-2">
                            {(() => {
                              // Parse source references from the LLM response text
                              const parseSourceReferences = (text: string): number[] => {
                                const references: number[] = [];
                                // Match patterns like [#1], [#2], (Source: [#2], page 1), etc.
                                const patterns = [
                                  /\[#(\d+)\]/g,  // [#1], [#2], etc.
                                  /\(Source:\s*\[#(\d+)\]/g,  // (Source: [#2]
                                  /Source:\s*\[#(\d+)\]/g,  // Source: [#2]
                                ];
                                
                                patterns.forEach(pattern => {
                                  let match;
                                  while ((match = pattern.exec(text)) !== null) {
                                    const sourceNum = parseInt(match[1], 10);
                                    if (!references.includes(sourceNum)) {
                                      references.push(sourceNum);
                                    }
                                  }
                                });
                                
                                return references.sort((a, b) => a - b);
                              };

                              // Get referenced source numbers from the response
                              const referencedSources = parseSourceReferences(message.content);
                              
                              // Filter sources to only include referenced ones, or show all if no references found
                              const sourcesToShow = referencedSources.length > 0 
                                ? message.sources.filter((source: any, index: number) => referencedSources.includes(index + 1))
                                : message.sources.slice(0, 3);

                              // Group sources by file name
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
                              <div className="text-xs text-blue-600 font-medium">
                                          📄 {fileSource.original_file_name}
                              </div>
                                        {fileSource.s3_url && (
                                          <button
                                            onClick={() => downloadFileFromS3(
                                              fileSource.s3_url!, 
                                              fileSource.original_file_name || 'download'
                                            )}
                                            className="text-xs text-blue-600 hover:text-blue-800 hover:underline transition-colors"
                                            title="Download file"
                                          >
                                            ⬇️ Download
                                          </button>
                                        )}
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
                            {message.sources.length > 3 && (
                              <div className="text-xs text-muted-foreground text-center">
                                +{message.sources.length - 3} more sources
                              </div>
                            )}
                          </div>
                        </div>
                      )}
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
              <form onSubmit={handleSubmit} className="relative">
                <div className="flex items-end space-x-2">
                  <div className="flex-1">
                    <Input
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="Ask me to analyze documents, draft legal content, or find specific information..."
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
          <div className="command-interface rounded-2xl p-8 flex flex-col overflow-hidden h-full">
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
          </div>
          
          <form onSubmit={handleSubmit} className="relative">
            <div className="relative">
              <Input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask me to analyze documents, draft legal content, or find specific information..."
                className="w-full h-14 px-6 pr-16 text-base bg-card/60 backdrop-blur-xl border border-border/60 focus:border-primary/60 rounded-xl text-foreground placeholder:text-muted-foreground"
              />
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
        <div className="mt-6 flex-1 overflow-y-auto space-y-8 py-2 pr-2">
              {messages.map((message: any) => (
            <div
              key={message.id}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex items-start space-x-4 max-w-[85%] ${message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                  message.type === 'user' 
                    ? 'bg-primary' 
                    : 'bg-secondary'
                }`}>
                  {message.type === 'user' ? (
                    <User className="h-5 w-5 text-primary-foreground" />
                  ) : (
                    <Bot className="h-5 w-5 text-secondary-foreground" />
                  )}
                </div>
              <div className={`rounded-xl px-6 py-4 shadow-elegant ${
                message.type === 'user'
                  ? 'bg-primary/20 text-foreground border border-primary/30'
                  : 'bg-card text-foreground border border-border/60'
              }`}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                
                {/* Display source clauses for assistant messages */}
                {message.type === 'assistant' && message.sources && message.sources.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-border/30">
                    <div className="flex items-center gap-2 mb-3">
                      <FileText className="w-4 h-4 text-muted-foreground" />
                      <span className="text-xs font-medium text-muted-foreground">Source Clauses</span>
                    </div>
                    <div className="space-y-2">
                            {message.sources.slice(0, 3).map((source: any, index: number) => (
                        <div key={source.chunk_id} className="bg-muted/30 rounded-lg p-3 text-xs">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-foreground">
                                {source.section_title || `Clause ${source.clause_number || index + 1}`}
                              </span>
                              {source.page_number && (
                                <span className="text-muted-foreground">Page {source.page_number}</span>
                              )}
                            </div>
                            <span className="text-muted-foreground">
                              {Math.round(source.score * 100)}% match
                            </span>
                          </div>
                          {source.original_file_name && (
                            <div className="mb-2 flex items-center justify-between">
                              <div className="text-xs text-blue-600 font-medium">
                                📄 {source.original_file_name}
                              </div>
                              {source.s3_url && (
                                <button
                                  onClick={() => downloadFileFromS3(
                                    source.s3_url!, 
                                    source.original_file_name || 'download'
                                  )}
                                  className="text-xs text-blue-600 hover:text-blue-800 hover:underline transition-colors"
                                  title="Download file"
                                >
                                  ⬇️ Download
                                </button>
                              )}
                            </div>
                          )}
                          <p className="text-muted-foreground leading-relaxed line-clamp-2">
                            {source.text.substring(0, 200)}...
                          </p>
                          {source.source_context && (
                            <div className="mt-2 text-xs text-muted-foreground">
                              {source.source_context}
                            </div>
                          )}
                        </div>
                      ))}
                      {message.sources.length > 3 && (
                        <div className="text-xs text-muted-foreground text-center">
                          +{message.sources.length - 3} more sources
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {sendMessage.isPending && (
            <div className="flex justify-start">
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                  <Bot className="h-5 w-5 text-secondary-foreground" />
                </div>
                <div className="bg-card rounded-xl px-6 py-4 border border-border/60">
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
      </div>
    </div>
  );
};

export default CommandInterface;