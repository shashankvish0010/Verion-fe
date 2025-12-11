'use client';

import { useState, useEffect } from 'react';
import { 
  Plus, 
  MessageSquare, 
  MoreHorizontal, 
  Trash2, 
  Edit3,
  Check,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { 
  useChatSessions, 
  useCreateSession, 
  useDeleteSession, 
  useUpdateSession,
  ChatSession 
} from '@/features/chat-sessions';

interface ChatSidebarProps {
  currentSessionId?: string;
  onSessionSelect: (sessionId: string | null) => void;
  onNewChat: () => void;
}

export default function ChatSidebar({ currentSessionId, onSessionSelect, onNewChat }: ChatSidebarProps) {
  const [editingSession, setEditingSession] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [hoveredSession, setHoveredSession] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);
  const [completedPage, setCompletedPage] = useState(1);
  const [processingPage, setProcessingPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'completed' | 'processing'>('completed');
  const sessionsPerPage = 10;
  const fetchLimit = 50; // grab enough sessions to paginate client-side per tab

  const { data: sessionsData, isLoading } = useChatSessions(1, fetchLimit);
  const createSession = useCreateSession();
  const deleteSession = useDeleteSession();
  const updateSession = useUpdateSession();

  const sessions = sessionsData?.data || [];
  const completedSessions = sessions.filter((s) => (s.messageCount ?? 0) > 0);
  const processingSessions = sessions.filter((s) => (s.messageCount ?? 0) === 0);

  const completedTotalPages = Math.max(1, Math.ceil(completedSessions.length / sessionsPerPage));
  const processingTotalPages = Math.max(1, Math.ceil(processingSessions.length / sessionsPerPage));

  const paginatedCompleted = completedSessions.slice(
    (completedPage - 1) * sessionsPerPage,
    completedPage * sessionsPerPage
  );
  const paginatedProcessing = processingSessions.slice(
    (processingPage - 1) * sessionsPerPage,
    processingPage * sessionsPerPage
  );

  const activeSessions = activeTab === 'completed' ? paginatedCompleted : paginatedProcessing;
  const activeTotalSessions = activeTab === 'completed' ? completedSessions.length : processingSessions.length;
  const activePage = activeTab === 'completed' ? completedPage : processingPage;
  const activeTotalPages = activeTab === 'completed' ? completedTotalPages : processingTotalPages;
  const hasPreviousPage = activePage > 1;
  const hasNextPage = activePage < activeTotalPages;

  // Reset to page 1 when a new session is created
  useEffect(() => {
    if (createSession.isSuccess) {
      setCompletedPage(1);
      setProcessingPage(1);
    }
  }, [createSession.isSuccess]);

  // Keep page numbers in range when data changes (deletions/refetches)
  useEffect(() => {
    if (completedPage > completedTotalPages) {
      setCompletedPage(completedTotalPages);
    }
    if (processingPage > processingTotalPages) {
      setProcessingPage(processingTotalPages);
    }
  }, [deleteSession.isSuccess, completedPage, completedTotalPages, processingPage, processingTotalPages, sessions.length]);

  const handleNewChat = () => {
    onNewChat();
    // Just clear current session - don't create empty session
  };

  const handleSessionClick = (sessionId: string) => {
    onSessionSelect(sessionId);
  };

  const handleEditStart = (session: ChatSession) => {
    setEditingSession(session.id);
    setEditTitle(session.title);
  };

  const handleEditSave = (sessionId: string) => {
    if (editTitle.trim()) {
      updateSession.mutate({
        sessionId,
        request: { title: editTitle.trim() }
      });
    }
    setEditingSession(null);
    setEditTitle('');
  };

  const handleEditCancel = () => {
    setEditingSession(null);
    setEditTitle('');
  };

  const handleDelete = (sessionId: string) => {
    setSessionToDelete(sessionId);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = () => {
    if (sessionToDelete) {
      deleteSession.mutate(sessionToDelete);
      if (currentSessionId === sessionToDelete) {
        onSessionSelect(null);
      }
      setSessionToDelete(null);
    }
  };

  const handlePreviousPage = () => {
    if (activeTab === 'completed' && hasPreviousPage) {
      setCompletedPage(prev => Math.max(1, prev - 1));
    } else if (activeTab === 'processing' && hasPreviousPage) {
      setProcessingPage(prev => Math.max(1, prev - 1));
    }
  };

  const handleNextPage = () => {
    if (activeTab === 'completed' && hasNextPage) {
      setCompletedPage(prev => prev + 1);
    } else if (activeTab === 'processing' && hasNextPage) {
      setProcessingPage(prev => prev + 1);
    }
  };

  // Clear, locale-aware date/time display with ISO tooltip
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) {
      return { display: '', title: '' }
    }
    return {
      display: date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      title: date.toISOString(),
    }
  };

  return (
    <div className="w-80 bg-muted/30 border-r border-border/30 flex flex-col h-screen">
      {/* Header */}
      <div className="p-4 border-b border-border/30">
        <Button 
          onClick={handleNewChat}
          className="w-full justify-start gap-2"
          disabled={createSession.isPending}
        >
          <Plus className="w-4 h-4" />
          New Chat
        </Button>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(['completed', 'processing'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`
                text-xs font-medium px-3 py-2 rounded-md border transition-colors
                ${activeTab === tab
                  ? 'bg-primary text-primary-foreground border-primary/60'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground'}
              `}
            >
              {tab === 'completed' ? 'Completed' : 'Processing'}
            </button>
          ))}
        </div>
      </div>

      {/* Chat History */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-4 text-center text-muted-foreground">
            Loading chats...
          </div>
        ) : activeSessions.length === 0 ? (
          <div className="p-4 text-center text-muted-foreground">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">
              {activeTab === 'completed' ? 'No completed chats yet' : 'No chats currently processing'}
            </p>
            <p className="text-xs">
              {activeTab === 'completed' ? 'Start a new conversation' : 'Send a message to start processing'}
            </p>
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {activeSessions.map((session) => (
              <div
                key={session.id}
                className={`group relative rounded-lg p-3 cursor-pointer transition-colors ${
                  currentSessionId === session.id
                    ? 'bg-primary/10 border border-primary/20'
                    : 'hover:bg-muted/50'
                }`}
                onClick={() => handleSessionClick(session.id)}
                onMouseEnter={() => setHoveredSession(session.id)}
                onMouseLeave={() => setHoveredSession(null)}
              >
                {editingSession === session.id ? (
                  <div className="space-y-2">
                    <Input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="h-8 text-sm"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleEditSave(session.id);
                        if (e.key === 'Escape') handleEditCancel();
                      }}
                    />
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="glass"
                        className="h-6 px-2"
                        onClick={() => handleEditSave(session.id)}
                      >
                        <Check className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="glass"
                        className="h-6 px-2"
                        onClick={handleEditCancel}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium text-foreground truncate">
                          {session.title}
                        </h3>
                        {session.description && (
                          <p className="text-xs text-muted-foreground truncate mt-1">
                            {session.description}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                          <span>{session.messageCount} messages</span>
                        {session.lastMessageAt && (() => {
                          const dateInfo = formatDate(session.lastMessageAt)
                          if (!dateInfo.display) return null
                          return (
                            <>
                              <span>•</span>
                              <span title={dateInfo.title}>{dateInfo.display}</span>
                            </>
                          )
                        })()}
                        </div>
                      </div>
                      
                      {hoveredSession === session.id && (
                        <div className="flex items-center gap-1 ml-2">
                          <Button
                            size="sm"
                            variant="glass"
                            className="h-6 w-6 p-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditStart(session);
                            }}
                          >
                            <Edit3 className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="glass"
                            className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(session.id);
                            }}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer with Pagination */}
      <div className="p-4 border-t border-border/30 space-y-3">
        {/* Pagination Info */}
        <div className="text-xs text-muted-foreground text-center">
          {`Showing ${activeSessions.length} of ${activeTotalSessions} ${activeTab === 'completed' ? 'completed' : 'processing'} chats`}
        </div>
        
        {/* Pagination Controls */}
        {(hasPreviousPage || hasNextPage) && (
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="glass"
              size="sm"
              onClick={handlePreviousPage}
              disabled={!hasPreviousPage || isLoading}
              className="flex-1"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>
            <div className="text-xs text-muted-foreground px-2">
              Page {activePage} of {activeTotalPages}
            </div>
            <Button
              variant="glass"
              size="sm"
              onClick={handleNextPage}
              disabled={!hasNextPage || isLoading}
              className="flex-1"
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Chat"
        description="Are you sure you want to delete this chat? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        isLoading={deleteSession.isPending}
      />
    </div>
  );
}
