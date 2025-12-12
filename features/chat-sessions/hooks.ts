import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { chatSessionCalls, ChatSession, CreateSessionRequest, UpdateSessionRequest, SendMessageRequest, AttachDocumentRequest, AttachDocumentsRequest, ProcessingStatusResponse } from './calls';
import { useEffect, useRef } from 'react';

// Query keys
export const chatSessionKeys = {
  all: ['chat-sessions'] as const,
  sessions: () => [...chatSessionKeys.all, 'sessions'] as const,
  session: (id: string) => [...chatSessionKeys.all, 'session', id] as const,
  messages: (id: string) => [...chatSessionKeys.all, 'messages', id] as const,
  processingStatus: (jobId: string) => [...chatSessionKeys.all, 'job-status', jobId] as const,
};

// Hook to get all chat sessions with pagination
export const useChatSessions = (page: number = 1, limit: number = 10) => {
  return useQuery({
    queryKey: [...chatSessionKeys.sessions(), page, limit],
    queryFn: () => chatSessionCalls.getSessions(page, limit),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false, // ✅ Disable refetch on window focus
    refetchOnReconnect: false, 
  });
};

// Local storage helpers for pending messages (survive refresh)
const PENDING_STORAGE_KEY = 'chatSessionPendingMessages';

const getPendingMessagesFromStorage = (): Record<string, any[]> => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PENDING_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
};

const setPendingMessagesToStorage = (data: Record<string, any[]>) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
};

const addPendingMessageToStorage = (sessionId: string, message: any) => {
  if (!sessionId) return;
  const existing = getPendingMessagesFromStorage();
  const list = existing[sessionId] ?? [];
  setPendingMessagesToStorage({
    ...existing,
    [sessionId]: [...list, message],
  });
};

const clearPendingMessagesForSession = (sessionId: string) => {
  if (!sessionId) return;
  const existing = getPendingMessagesFromStorage();
  if (!existing[sessionId]) return;
  delete existing[sessionId];
  setPendingMessagesToStorage(existing);
};

// Hook to get messages for a specific session
export const useSessionMessages = (sessionId: string, options?: { enabled?: boolean }) => {
  const queryClient = useQueryClient();

  const mergeWithPendingMessages = (incoming: any) => {
    if (!sessionId) return incoming;

    // Get pending messages from both cache (current session) and localStorage (survives refresh)
    const cached = queryClient.getQueryData(chatSessionKeys.messages(sessionId)) as any;
    const cachedPending = cached?.data?.messages?.filter((m: any) => m?.id?.startsWith('temp-')) ?? [];
    const storedPending = getPendingMessagesFromStorage()?.[sessionId] ?? [];
    
    // Combine and deduplicate by message ID
    const allPending = [...cachedPending, ...storedPending];
    const pendingMap = new Map<string, any>();
    allPending.forEach((msg: any) => {
      if (msg?.id && msg.id.startsWith('temp-')) {
        pendingMap.set(msg.id, msg);
      }
    });
    const pendingMessages = Array.from(pendingMap.values());
    
    if (!pendingMessages.length) return incoming;

    const serverMessages = incoming?.data?.messages ?? [];
    const hasAssistantMessage = serverMessages.some((m: any) => m?.type === 'assistant');

    // Once an assistant message arrives, prefer the server truth and drop optimistic copies.
    if (hasAssistantMessage) {
      clearPendingMessagesForSession(sessionId);
      return incoming;
    }

    // Check if any server user messages match our pending messages by content
    // If a server message matches a pending one, the real message has arrived - remove the optimistic copy
    const serverUserMessages = serverMessages.filter((m: any) => m?.type === 'user');
    const serverContents = new Set(serverUserMessages.map((m: any) => m?.content).filter(Boolean));
    
    const pendingToKeep = pendingMessages.filter((pending: any) => {
      // Keep pending message if no server message matches its content
      return !serverContents.has(pending.content);
    });
    
    // Update storage if we removed any pending messages
    if (pendingToKeep.length !== pendingMessages.length) {
      if (pendingToKeep.length === 0) {
        clearPendingMessagesForSession(sessionId);
      } else {
        const existing = getPendingMessagesFromStorage();
        setPendingMessagesToStorage({
          ...existing,
          [sessionId]: pendingToKeep,
        });
      }
    }

    const existingIds = new Set(serverMessages.map((m: any) => m?.id));
    const mergedMessages = [
      ...serverMessages,
      ...pendingToKeep.filter((m: any) => m?.id && !existingIds.has(m.id)),
    ].sort((a: any, b: any) => {
      const toTime = (msg: any) => {
        const value = msg?.createdAt || msg?.timestamp;
        const time = value ? new Date(value).getTime() : 0;
        return Number.isFinite(time) ? time : 0;
      };
      return toTime(a) - toTime(b);
    });

    return {
      ...incoming,
      data: {
        ...incoming?.data,
        messages: mergedMessages,
      },
    };
  };

  return useQuery({
    queryKey: chatSessionKeys.messages(sessionId),
    queryFn: async () => {
      const result = await chatSessionCalls.getSessionMessages(sessionId);
      return mergeWithPendingMessages(result);
    },
    enabled: options?.enabled ?? !!sessionId,
    staleTime: 0, // Always refetch on mount to ensure fresh data after refresh
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false, // ✅ Disable refetch on window focus
    refetchOnReconnect: false, // ✅ Disable refetch on reconnect
    refetchOnMount: true, // ✅ Always refetch on mount to ensure messages are loaded after refresh
  });
};

// Hook to create a new chat session
export const useCreateSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateSessionRequest) => chatSessionCalls.createSession(request),
    onSuccess: () => {
      // Invalidate and refetch sessions
      queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
    },
  });
};

// Hook to update a chat session
export const useUpdateSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sessionId, request }: { sessionId: string; request: UpdateSessionRequest }) =>
      chatSessionCalls.updateSession(sessionId, request),
    onSuccess: (data, variables) => {
      // Update the specific session in cache
      queryClient.setQueryData(chatSessionKeys.session(variables.sessionId), data);
      // Invalidate sessions list to refetch
      queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
    },
  });
};

// Hook to delete a chat session
export const useDeleteSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) => chatSessionCalls.deleteSession(sessionId),
    onSuccess: (_, sessionId) => {
      // Remove from cache
      queryClient.removeQueries({ queryKey: chatSessionKeys.session(sessionId) });
      queryClient.removeQueries({ queryKey: chatSessionKeys.messages(sessionId) });
      // Invalidate sessions list
      queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
    },
  });
};

// Hook to archive a chat session
export const useArchiveSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) => chatSessionCalls.archiveSession(sessionId),
    onSuccess: (_, sessionId) => {
      // Update the session status in cache
      queryClient.setQueryData(chatSessionKeys.session(sessionId), (old: any) => {
        if (old?.data) {
          return {
            ...old,
            data: { ...old.data, status: 'archived' }
          };
        }
        return old;
      });
      // Invalidate sessions list
      queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
    },
  });
};

// Hook to poll job status (queue-based API)
export const useProcessingStatus = (jobId: string | null, enabled: boolean = true) => {
  return useQuery({
    queryKey: chatSessionKeys.processingStatus(jobId || ''),
    queryFn: () => {
      if (!jobId) {
        throw new Error('Job ID is required');
      }
      return chatSessionCalls.getProcessingStatus(jobId);
    },
    enabled: enabled && !!jobId,
    refetchInterval: (query) => {
      const data = query.state.data as ProcessingStatusResponse | undefined;
      // Stop polling if completed or failed
      if (data?.data?.status === 'completed' || data?.data?.status === 'failed') {
        return false;
      }
      // Poll every 1 second (1000ms) for queue-based API
      return 1000;
    },
    staleTime: 0, // Always consider data stale to ensure fresh polling
  });
};

// Hook to send a message
export const useSendMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: SendMessageRequest) => chatSessionCalls.sendMessage(request),
    onMutate: async (variables) => {
      // Cancel any outgoing refetches to avoid overwriting optimistic update
      const sessionId = variables.sessionId;
      if (sessionId) {
        await queryClient.cancelQueries({ queryKey: chatSessionKeys.messages(sessionId) });
      }

      // Snapshot the previous value
      const previousMessages = sessionId 
        ? queryClient.getQueryData(chatSessionKeys.messages(sessionId))
        : null;

      // Optimistically update to add user message immediately
      if (sessionId) {
        const optimisticUserMessage = {
          id: `temp-${Date.now()}`,
          type: 'user' as const,
          content: variables.message,
          createdAt: new Date().toISOString(),
        };

        // Persist optimistic message to localStorage so it survives page refresh
        addPendingMessageToStorage(sessionId, optimisticUserMessage);

        queryClient.setQueryData(
          chatSessionKeys.messages(sessionId),
          (old: any) => {
            if (!old?.data?.messages) {
              return {
                success: true,
                data: {
                  messages: [optimisticUserMessage],
                  pagination: {
                    total: 1,
                    limit: 100,
                    offset: 0,
                    hasMore: false,
                  },
                },
              };
            }
            return {
              ...old,
              data: {
                ...old.data,
                messages: [...old.data.messages, optimisticUserMessage],
                pagination: {
                  ...old.data.pagination,
                  total: old.data.pagination.total + 1,
                },
              },
            };
          }
        );
      }

      // Return context with snapshot
      return { previousMessages, sessionId, message: variables.message };
    },
    onError: (err, variables, context) => {
      // Rollback optimistic update on error
      if (context?.sessionId) {
        // Clear pending messages from localStorage on error
        clearPendingMessagesForSession(context.sessionId);
        if (context.previousMessages) {
          queryClient.setQueryData(
            chatSessionKeys.messages(context.sessionId),
            context.previousMessages
          );
        }
      }
    },
    onSuccess: async (data, variables, context) => {
      // Queue-based API returns jobId instead of processingId
      // The jobId will be used by the polling hook to track status
      
      // Refetch messages to get the real message from backend (replaces optimistic update)
      // This ensures the message persists even after page refresh
      if (context?.sessionId) {
        // Invalidate and refetch messages to get the real message from backend
        await queryClient.invalidateQueries({ queryKey: chatSessionKeys.messages(context.sessionId) });
      }
      
      // If this is a new session, invalidate sessions list
      if (!variables.sessionId) {
        queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
      }
    },
  });
};

// Hook to attach a document to a chat session
export const useAttachDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sessionId, request }: { sessionId: string; request: AttachDocumentRequest }) =>
      chatSessionCalls.attachDocument(sessionId, request),
    onSuccess: (data, variables) => {
      // Update the specific session in cache
      queryClient.setQueryData(chatSessionKeys.session(variables.sessionId), data);
      // Invalidate sessions list to refetch
      queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
    },
  });
};

// Hook to detach a specific document from a chat session
export const useDetachDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sessionId, docId }: { sessionId: string; docId: string }) => 
      chatSessionCalls.detachDocument(sessionId, docId),
    onSuccess: (data, variables) => {
      // Update the specific session in cache
      queryClient.setQueryData(chatSessionKeys.session(variables.sessionId), data);
      // Invalidate sessions list to refetch
      queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
    },
  });
};

// Hook to detach all documents from a chat session
export const useDetachAllDocuments = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) => chatSessionCalls.detachAllDocuments(sessionId),
    onSuccess: (data, variables) => {
      // Update the specific session in cache
      queryClient.setQueryData(chatSessionKeys.session(variables), data);
      // Invalidate sessions list to refetch
      queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
    },
  });
};

// Hook to attach multiple documents to a chat session
export const useAttachDocuments = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sessionId, request }: { sessionId: string; request: AttachDocumentsRequest }) =>
      chatSessionCalls.attachDocuments(sessionId, request),
    onSuccess: (data, variables) => {
      // Update the specific session in cache
      if (data.data?.session) {
        queryClient.setQueryData(chatSessionKeys.session(variables.sessionId), data.data.session);
      }
      // Invalidate sessions list to refetch
      queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
    },
  });
};
