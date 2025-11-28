import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { chatSessionCalls, ChatSession, CreateSessionRequest, UpdateSessionRequest, SendMessageRequest, AttachDocumentRequest, AttachDocumentsRequest } from './calls';

// Query keys
export const chatSessionKeys = {
  all: ['chat-sessions'] as const,
  sessions: () => [...chatSessionKeys.all, 'sessions'] as const,
  session: (id: string) => [...chatSessionKeys.all, 'session', id] as const,
  messages: (id: string) => [...chatSessionKeys.all, 'messages', id] as const,
};

// Hook to get all chat sessions with pagination
export const useChatSessions = (page: number = 1, limit: number = 10) => {
  return useQuery({
    queryKey: [...chatSessionKeys.sessions(), page, limit],
    queryFn: () => chatSessionCalls.getSessions(page, limit),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  });
};

// Hook to get messages for a specific session
export const useSessionMessages = (sessionId: string) => {
  return useQuery({
    queryKey: chatSessionKeys.messages(sessionId),
    queryFn: () => chatSessionCalls.getSessionMessages(sessionId),
    enabled: !!sessionId,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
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

// Hook to send a message
export const useSendMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: SendMessageRequest) => chatSessionCalls.sendMessage(request),
    onSuccess: (data, variables) => {
      // If this is a new session, invalidate sessions list
      if (!variables.sessionId) {
        queryClient.invalidateQueries({ queryKey: chatSessionKeys.sessions() });
      }
      
      // Invalidate messages for the session
      if (data.data.sessionId) {
        queryClient.invalidateQueries({ queryKey: chatSessionKeys.messages(data.data.sessionId) });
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
