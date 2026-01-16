'use client'

import { useState, useRef, useEffect, useCallback, Suspense } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLogout, useCurrentUser } from '@/features/auth'
import { 
  useSessionMessages,
  useChatSessions,
  useCreateSession,
  useSendMessage as useSessionSendMessage,
  useAttachDocuments,
  useDetachDocument,
  useProcessingStatus
} from '@/features/chat-sessions'
import type { DocumentMatch, DocumentSnippet } from '@/features/chat-sessions/calls'
import { documentCalls } from '@/features/documents/calls'
import { 
  LogOut, 
  History, 
  X, 
  Search,
  Globe,
  Database,
  BookOpen,
  ChevronDown,
  Settings,
  Send,
  Sparkles,
  Paperclip,
  ChevronLeft,
  Eye,
  ExternalLink,
  Download,
  Copy,
  Check
} from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { 
  FaFilePdf, 
  FaFileWord, 
  FaFileExcel, 
  FaFileImage, 
  FaFileAlt 
} from 'react-icons/fa'
import ChatSidebar from '@/components/ChatSidebar'
import FileBrowserTree from '@/components/FileBrowser/FileBrowserTree'
import { useFileBrowser } from '@/features/file-browser/fileBrowserHooks'
import { fileBrowserApi } from '@/features/file-browser/fileBrowserApi'
import { FileItem } from '@/features/file-browser/types'
import DocumentPreview from '@/components/DocumentPreview'
import { ChainOfThought } from '@/components/ChainOfThought'
import FileUploadProgressWithPolling from '@/components/FileUploadProgressWithPolling'

function DashboardPage() {
  const { logout } = useLogout()
  const [showChatHistory, setShowChatHistory] = useState(false)
  const [copiedTenantId, setCopiedTenantId] = useState(false)
  
  // Get user and tenant data - memoized to avoid unnecessary re-renders
  const [user, setUser] = useState<any>(null)
  const [tenant, setTenant] = useState<any>(null)
  
  // Fetch fresh user data from API (includes tenant data if available)
  const { data: currentUserData } = useCurrentUser()
  
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const storedUser = localStorage.getItem('user')
        const storedTenant = localStorage.getItem('tenant')
        const parsedUser = storedUser ? JSON.parse(storedUser) : null
        const parsedTenant = storedTenant ? JSON.parse(storedTenant) : null
        
        setUser(parsedUser)
        
        // If we have a stored tenant, use it
        if (parsedTenant) {
          setTenant(parsedTenant)
        } else if (parsedUser) {
          // If no stored tenant but we have user, try to extract from user object
          if (parsedUser.tenant) {
            localStorage.setItem('tenant', JSON.stringify(parsedUser.tenant))
            setTenant(parsedUser.tenant)
          } else if (parsedUser.tenantId) {
            // Create minimal tenant object from tenantId
            const minimalTenant = { id: parsedUser.tenantId }
            localStorage.setItem('tenant', JSON.stringify(minimalTenant))
            setTenant(minimalTenant)
          }
        }
      } catch (err) {
        console.error('Error parsing stored user/tenant data:', err)
      }
    }
  }, [])
  
  // Update user and tenant state when API data is fetched
  useEffect(() => {
    if (currentUserData?.user) {
      const apiUser = currentUserData.user
      setUser(apiUser)
      
      // Update localStorage with fresh user data
      if (typeof window !== 'undefined') {
        localStorage.setItem('user', JSON.stringify(apiUser))
        
        // Extract and store tenant data if present
        if (apiUser.tenant) {
          localStorage.setItem('tenant', JSON.stringify(apiUser.tenant))
          setTenant(apiUser.tenant)
        } else if (apiUser.tenantId) {
          // If we have tenantId but no tenant object, create a minimal tenant object
          const minimalTenant = { id: apiUser.tenantId }
          localStorage.setItem('tenant', JSON.stringify(minimalTenant))
          setTenant(minimalTenant)
        }
      }
    }
  }, [currentUserData])
  
  // Also check localStorage user data for tenant info (fallback if API hasn't loaded yet)
  useEffect(() => {
    if (!tenant && user && typeof window !== 'undefined') {
      // If we have user but no tenant, try to extract from user object
      if (user.tenant) {
        localStorage.setItem('tenant', JSON.stringify(user.tenant))
        setTenant(user.tenant)
      } else if (user.tenantId) {
        // Create minimal tenant object from tenantId
        const minimalTenant = { id: user.tenantId }
        localStorage.setItem('tenant', JSON.stringify(minimalTenant))
        setTenant(minimalTenant)
      }
    }
  }, [user, tenant])
  
  // Extract tenantId from multiple possible sources
  // Priority: tenant object > user.tenantId > user.tenant.id
  const tenantId = tenant?.id || user?.tenantId || user?.tenant?.id
  
  // Debug logging (only in development)
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.log('Dashboard tenant data:', {
        userRole: user?.role,
        tenantId,
        hasTenant: !!tenant,
        userTenantId: user?.tenantId,
        userTenant: user?.tenant,
        currentUserData: currentUserData?.user
      })
    }
  }, [user, tenant, tenantId, currentUserData])
  
  const handleCopyTenantId = useCallback(async () => {
    if (tenantId) {
      try {
        await navigator.clipboard.writeText(tenantId)
        setCopiedTenantId(true)
        setTimeout(() => setCopiedTenantId(false), 2000)
      } catch (err) {
        console.error('Failed to copy:', err)
      }
    }
  }, [tenantId])
  // Initialize sessionId as null to avoid hydration mismatch (will be set in useEffect)
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<FileItem[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [activeSearchMode, setActiveSearchMode] = useState<'web' | 'database' | 'docs'>('database')
  const [isUploadingDoc, setIsUploadingDoc] = useState(false)
  const [prompt, setPrompt] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [attachedFiles, setAttachedFiles] = useState<File[]>([])
  // Track upload progress per file: { fileName: { docId, progress, status, error? } }
  const [uploadProgress, setUploadProgress] = useState<Record<string, {
    docId: string;
    progress: number;
    status: 'initializing' | 'processing' | 'completed';
    error?: string;
  }>>({})
  const [isSourcesCollapsed, setIsSourcesCollapsed] = useState(false)
  const [hasAutoClosedSidebar, setHasAutoClosedSidebar] = useState(false)
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [expandedSourceGroups, setExpandedSourceGroups] = useState<Record<string, { exact: boolean; relevant: boolean; less: boolean }>>({})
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
  })
  // Track jobIds per session to support multiple concurrent sessions
  // Format: { [sessionId]: jobId }
  const [sessionJobIds, setSessionJobIds] = useState<Record<string, string>>({})
  const hasHydratedRef = useRef(false)
  
  // Get current session's jobId
  const currentJobId = currentSessionId ? sessionJobIds[currentSessionId as string] || null : null
  
  const { state, toggleFolder, treeData, isLoading: treeLoading } = useFileBrowser()

  // Hydrate session/job from URL or localStorage (runs only on client to avoid hydration mismatch)
  useEffect(() => {
    if (hasHydratedRef.current) return
    if (typeof window === 'undefined') return // Only run on client
    
    const paramsSessionId = searchParams.get('sessionId')
    const storedSessionId = localStorage.getItem('sessionId')
    const paramsJobId = searchParams.get('jobId')
    
    // Restore all session jobIds from localStorage
    const storedSessionJobIds = localStorage.getItem('sessionJobIds')
    if (storedSessionJobIds) {
      try {
        const parsed = JSON.parse(storedSessionJobIds)
        setSessionJobIds(parsed)
      } catch (e) {
        console.error('Failed to parse sessionJobIds from localStorage', e)
      }
    }

    // Set sessionId from URL or localStorage
    if (paramsSessionId || storedSessionId) {
      setCurrentSessionId(paramsSessionId || storedSessionId)
    }
    
    // If URL has a jobId, associate it with the current session
    if (paramsJobId && (paramsSessionId || storedSessionId)) {
      const sessionId = paramsSessionId || storedSessionId
      if (sessionId) {
        setSessionJobIds(prev => ({ ...prev, [sessionId as string]: paramsJobId }))
      }
    }

    hasHydratedRef.current = true
  }, [searchParams])

  // Persist session/job to URL and storage
  useEffect(() => {
    if (!hasHydratedRef.current) return
    const sp = new URLSearchParams(searchParams.toString())

    if (currentSessionId) {
      sp.set('sessionId', currentSessionId)
      if (typeof window !== 'undefined') {
        localStorage.setItem('sessionId', currentSessionId)
      }
    } else {
      sp.delete('sessionId')
      if (typeof window !== 'undefined') {
        localStorage.removeItem('sessionId')
      }
    }

    // Persist current session's jobId to URL
    if (currentJobId) {
      sp.set('jobId', currentJobId)
    } else {
      sp.delete('jobId')
    }
    
    // Persist all session jobIds to localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('sessionJobIds', JSON.stringify(sessionJobIds))
    }

    const query = sp.toString()
    router.replace(`${pathname}${query ? `?${query}` : ''}`, { scroll: false })
  }, [currentSessionId, sessionJobIds, pathname, router, searchParams])
  
  // Helper function to get file type icon and color
  const getFileTypeIcon = (fileName: string): { Icon: React.ComponentType<{ className?: string }>, color: string } => {
    const ext = fileName.split('.').pop()?.toLowerCase() || ''
    
    if (ext === 'pdf') {
      return { Icon: FaFilePdf, color: 'text-red-600' }
    } else if (['doc', 'docx'].includes(ext)) {
      return { Icon: FaFileWord, color: 'text-blue-600' }
    } else if (['xls', 'xlsx', 'csv'].includes(ext)) {
      return { Icon: FaFileExcel, color: 'text-green-600' }
    } else if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'tif', 'tiff', 'webp'].includes(ext)) {
      return { Icon: FaFileImage, color: 'text-purple-600' }
    } else if (['txt', 'md', 'rtf'].includes(ext)) {
      return { Icon: FaFileAlt, color: 'text-gray-600' }
    }
    return { Icon: FaFileAlt, color: 'text-gray-600' }
  }
  
  // Helper function to render markdown-like formatting (mainly for **bold**)
  const renderMarkdown = (text: string) => {
    // Simple regex to convert **text** to <strong>text</strong>
    const parts = text.split(/(\*\*.*?\*\*)/g)
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        const boldText = part.slice(2, -2)
        return <strong key={index}>{boldText}</strong>
      }
      return <span key={index}>{part}</span>
    })
  }
  
  const toggleSourceGroup = (messageId: string, group: 'exact' | 'relevant' | 'less') => {
    setExpandedSourceGroups(prev => {
      const current = prev[messageId] ?? { exact: true, relevant: false, less: false }
      return {
        ...prev,
        [messageId]: {
          ...current,
          [group]: !current[group],
        },
      }
    })
  }

  const buildDocumentMatchesFromSources = (sources: any[] = []): DocumentMatch[] => {
    const matchesMap = new Map<string, {
      doc_id?: string
      original_file_name?: string
      s3_url?: string
      s3_key?: string
      bestScore: number
      totalMatches: number
      pageNumbersSet: Set<number>
      topSnippets: DocumentSnippet[]
    }>()

    sources.forEach((source: any) => {
      const docKey = source?.doc_id || source?.s3_key || source?.original_file_name || source?.chunk_id
      if (!docKey) return

      const entry = matchesMap.get(docKey) ?? {
        doc_id: source?.doc_id,
        original_file_name: source?.original_file_name,
        s3_url: source?.s3_url,
        s3_key: source?.s3_key,
        bestScore: typeof source?.score === 'number' && Number.isFinite(source.score) ? source.score : 0,
        totalMatches: 0,
        pageNumbersSet: new Set<number>(),
        topSnippets: [] as DocumentSnippet[]
      }

      entry.totalMatches += 1

      if (typeof source?.score === 'number' && Number.isFinite(source.score) && source.score > entry.bestScore) {
        entry.bestScore = source.score
      }

      // Always preserve s3_url and s3_key from sources that have them
      if (source?.s3_url) {
        entry.s3_url = source.s3_url
      }

      if (source?.s3_key) {
        entry.s3_key = source.s3_key
      }

      if (source?.page_number !== undefined && source?.page_number !== null) {
        entry.pageNumbersSet.add(source.page_number)
      }

      if (entry.topSnippets.length < 3 && typeof source?.text === 'string' && source.text.length > 0) {
        entry.topSnippets.push({
          chunk_id: source.chunk_id,
          text: source.text,
          score: source.score,
          page_number: source.page_number,
          section_title: source.section_title,
          clause_number: source.clause_number
        })
      }

      matchesMap.set(docKey, entry)
    })

    const matches = Array.from(matchesMap.values())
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
      .sort((a, b) => (b.totalMatches ?? 0) - (a.totalMatches ?? 0))
    
    return matches
  }

  const getDocumentMatches = (message: any): DocumentMatch[] => {
    // Build a map of sources by doc_id to enrich documentMatches if needed
    const sourcesByDocId = new Map<string, any>()
    if (Array.isArray(message?.sources)) {
      message.sources.forEach((source: any) => {
        const docId = source?.doc_id
        if (docId && !sourcesByDocId.has(docId)) {
          sourcesByDocId.set(docId, source)
        }
      })
    }
    
    if (Array.isArray(message?.metadata?.documentMatches) && message.metadata.documentMatches.length > 0) {
      // Filter out duplicate documents and enrich with s3_key/s3_url from sources if missing
      const seen = new Set<string>()
      const uniqueMatches = message.metadata.documentMatches.map((match: any) => {
        const key = match?.doc_id || match?.s3_key || match?.original_file_name
        if (!key) return null // Skip entries without identifier
        if (seen.has(key)) return null // Skip duplicates
        seen.add(key)
        
        // Enrich with s3_key and s3_url from sources if missing
        const source = sourcesByDocId.get(match.doc_id)
        if (source) {
          return {
            ...match,
            s3_key: match.s3_key || source.s3_key,
            s3_url: match.s3_url || source.s3_url
          }
        }
        return match
      }).filter((m: any) => m !== null)
      
      return uniqueMatches
    }
    if (Array.isArray(message?.sources) && message.sources.length > 0) {
      return buildDocumentMatchesFromSources(message.sources)
    }
    return []
  }

  // Handle search in legal sources sidebar
  const handleSearch = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([])
      return
    }

    setIsSearching(true)
    try {
      const searchResult = await fileBrowserApi.searchFiles(query, {}, 20)
      setSearchResults(searchResult.results)
    } catch (error) {
      console.error('Search error:', error)
      setSearchResults([])
    } finally {
      setIsSearching(false)
    }
  }

  // Debounced search
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      handleSearch(searchQuery)
    }, 300)

    return () => clearTimeout(timeoutId)
  }, [searchQuery])

  // Generate fresh presigned URL for document viewing
  const generateViewUrl = async (s3Key?: string, fileName?: string, docId?: string) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/v1/documents/download-url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ s3Key, fileName, docId }),
      })

      if (!response.ok) {
        throw new Error('Failed to generate view URL')
      }

      const data = await response.json()
      
      if (data.success && data.data.downloadUrl) {
        return data.data.downloadUrl
      } else {
        throw new Error(data.message || 'Failed to generate view URL')
      }
    } catch (error: any) {
      console.error('Document view URL generation error:', error)
      throw error
    }
  }

  const handleViewDocument = async (source: any) => {
    try {
      const s3Key = source?.s3_key || source?.s3Key || source?.objectKey

      if (!s3Key) {
        alert('Document key not available for download')
        return
      }

      const fileName = source?.original_file_name || source?.fileName || 'document'
      const downloadUrl = await generateViewUrl(s3Key, fileName, source?.doc_id)

      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = fileName
      link.rel = 'noopener'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (error: any) {
      console.error('Failed to download document:', error)
      alert(`Failed to download document: ${error.message}`)
    }
  }

  const handlePreviewDocument = (source: any) => {
    const s3Key = source?.s3_key || source?.s3Key || source?.objectKey
    const s3Url = source?.s3_url || source?.s3Url
    const fileName = source?.original_file_name || source?.fileName || source?.name || 'document'
    const docId = source?.doc_id
    // Extract topSnippets and pageNumbers from DocumentMatch if available
    const topSnippets = source?.topSnippets || []
    const pageNumbers = source?.pageNumbers || []

    if (!s3Key && !s3Url) {
      alert('Document key not available for preview')
      return
    }

    setPreviewState({
      open: true,
      s3Key,
      s3Url,
      fileName,
      docId,
      topSnippets,
      pageNumbers,
    })
  }
  const sendMessage = useSessionSendMessage()
  const { data: sessionsData } = useChatSessions()
  const createSession = useCreateSession()
  const { data: sessionMessagesData, isLoading: messagesLoading, refetch: refetchMessages } = useSessionMessages(currentSessionId || '')
  const attachDocuments = useAttachDocuments()
  const detachDocument = useDetachDocument()
  
  // Poll for job status when we have a jobId
  const { data: processingStatus } = useProcessingStatus(
    currentJobId,
    !!currentJobId
  )
  
  // Use session messages if we have a session
  const messages = sessionMessagesData?.data?.messages || []
  
  const currentSession = sessionsData?.data?.find(s => s.id === currentSessionId)
  const attachedDocuments = currentSession?.attachedDocuments || []
  
  // Determine if we should show chat view - persist even during loading
  const shouldShowChatView = currentSessionId || attachedDocuments.length > 0 || messages.length > 0 || messagesLoading

  // Persist currentSessionId - don't let it be cleared during refetches
  useEffect(() => {
    // If we have messages but no sessionId, try to find the session from messages
    if (messages.length > 0 && !currentSessionId && sessionMessagesData?.data?.messages) {
      // Session ID should be set from the query, but if it's not, we'll keep the view open
      // This is a safety check to prevent the view from switching back
    }
  }, [messages.length, currentSessionId, sessionMessagesData])

  // Auto-close sidebar when entering chat mode (only once when messages go from 0 to >0)
  useEffect(() => {
    if (messages.length > 0 && !hasAutoClosedSidebar) {
      setIsSourcesCollapsed(true)
      setHasAutoClosedSidebar(true)
    } else if (messages.length === 0 && !currentSessionId) {
      // Reset the flag when chat is cleared and no session exists
      setHasAutoClosedSidebar(false)
    }
  }, [messages.length, hasAutoClosedSidebar, currentSessionId])

  // Handle job completion (queue-based API)
  useEffect(() => {
    if (processingStatus?.data?.status === 'completed') {
      // Job completed, refresh messages to get the new assistant response
      if (currentSessionId) {
        // Clear job ID immediately to hide progress indicator
        setSessionJobIds(prev => {
          const updated = { ...prev }
          delete updated[currentSessionId as string]
          return updated
        })
        // Then refresh messages to show the response
        refetchMessages()
      }
    } else if (processingStatus?.data?.status === 'failed') {
      // Job failed, show error and clear job ID for this specific session
      console.error('Job failed:', processingStatus.data.error)
      if (currentSessionId) {
        setSessionJobIds(prev => {
          const updated = { ...prev }
          delete updated[currentSessionId as string]
          return updated
        })
      }
    }
  }, [processingStatus?.data?.status, currentSessionId, refetchMessages])

  // Stop polling when session changes or is deleted (but only if job is completed/failed)
  useEffect(() => {
    // Only clear job ID when session changes if the job is already completed/failed
    // Don't clear it if the job is still processing - we want to continue polling
    if (!currentSessionId && currentJobId) {
      // Check if job is still active before clearing
      // We'll let the job completion handler clear it instead
      // This prevents losing polling state when sessionId temporarily becomes null
    }
  }, [currentSessionId, currentJobId])
  
  const handleFolderClick = (path: string) => {
    window.location.href = `/files?path=${path}`
  }

  const handleFolderExpand = (path: string, expanded: boolean) => {
    if (expanded) {
      toggleFolder(path)
    } else {
      toggleFolder(path)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!prompt.trim()) return
    
    // Store message before clearing input
    const messageToSend = prompt
    
    let wasNewSession = false
    let sessionId = currentSessionId
    
    try {
      // If no session, create one immediately to open chat view
      if (!sessionId) {
        const newSession = await createSession.mutateAsync({
          title: messageToSend.substring(0, 50),
          description: 'Chat session'
        })
        sessionId = newSession.data.id
        setCurrentSessionId(sessionId)
        wasNewSession = true
        
        // Wait a moment for React Query to initialize the messages query for the new session
        // This ensures the optimistic update will work properly
        await new Promise(resolve => setTimeout(resolve, 50))
      }
      
      // Clear the input AFTER session is created so user sees their message immediately
      // The optimistic update in the mutation will add it to the messages list
      setPrompt('')
      
      const response = await sendMessage.mutateAsync({ 
        message: messageToSend,
        sessionId: sessionId || undefined,
        searchMode: activeSearchMode === 'docs' ? 'document' : activeSearchMode === 'web' ? 'web' : 'all'
      })
      
      // Start tracking job status (queue-based API returns jobId)
      // Store jobId per session to support multiple concurrent sessions
      if (response.data.jobId && sessionId) {
        const sessionIdKey: string = sessionId
        setSessionJobIds(prev => ({ ...prev, [sessionIdKey]: response.data.jobId }))
      }
    } catch (error) {
      console.error('Failed to send message:', error)
      // Restore prompt on error so user can retry
      setPrompt(messageToSend)
      // Only reset session if it was just created AND the message sending failed
      // AND we have no messages yet. Keep the session if it already had messages.
      // This prevents the chat view from closing when there's a transient error.
      const hasExistingMessages = messages.length > 0
      if (wasNewSession && !hasExistingMessages) {
        // Only reset if this was a brand new session with no messages
        // This way, if the user retries, they'll create a new session
        setCurrentSessionId(null)
      }
      // Otherwise, keep the sessionId so the chat view stays open
    }
  }

  const handleSessionSelect = (sessionId: string | null) => {
    setCurrentSessionId(sessionId)
    setShowChatHistory(false)
    // JobId for the selected session will be automatically restored via currentJobId computed value
    // No need to clear - we track jobIds per session now
  }

  const handleNewChat = () => {
    setCurrentSessionId(null)
    setAttachedFiles([])
    setHasAutoClosedSidebar(false) // Reset auto-close flag when starting new chat
    // Don't clear sessionJobIds - they're tracked per session
  }

  const handleFileAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const fileArray = Array.from(files)
    
    try {
      // Step 1: Create a session first if we don't have one
      let sessionId = currentSessionId
      if (!sessionId) {
        const firstFileName = fileArray[0]?.name || 'Document'
        const newSession = await createSession.mutateAsync({
          title: `Chat with ${firstFileName}`,
          description: 'Chat session with attached documents'
        })
        sessionId = newSession.data.id
        setCurrentSessionId(sessionId)
        
        // Give React time to update the UI and show the chat window
        await new Promise(resolve => setTimeout(resolve, 100))
      }

      // Step 2: Now start uploading with loading state
      setIsUploadingDoc(true)
      const uploadedDocuments = []

      // Initialize progress tracking for all files
      const initialProgress: typeof uploadProgress = {}
      fileArray.forEach(file => {
        initialProgress[file.name] = {
          docId: '',
          progress: 0,
          status: 'initializing'
        }
      })
      setUploadProgress(initialProgress)

      // Upload and process each file for chat search
      for (const file of fileArray) {
        try {
          // Update progress to show upload starting
          setUploadProgress(prev => ({
            ...prev,
            [file.name]: {
              ...prev[file.name],
              progress: 5,
              status: 'processing'
            }
          }))

          const uploadData = await documentCalls.uploadAndProcess(file)
          
          if (uploadData.success && uploadData.data) {
            const { docId, s3Key, fileName } = uploadData.data
            
            // Store docId mapping for files page (s3Key is the objectKey)
            if (s3Key && docId) {
              const { storeDocIdMapping } = require('@/shared/utils/docIdStorage');
              storeDocIdMapping(s3Key, docId);
            }
            
            // Update progress with docId to start polling
            setUploadProgress(prev => ({
              ...prev,
              [file.name]: {
                docId: docId,
                progress: 20, // S3 upload complete
                status: 'processing'
              }
            }))
            
            uploadedDocuments.push({
              docId: docId,
              docName: fileName,
              s3Key: s3Key
            })
          }
        } catch (uploadError: any) {
          console.error('Failed to upload file:', file.name, uploadError)
          const errorMsg = uploadError?.response?.data?.message || uploadError?.message || 'Upload failed'
          setUploadProgress(prev => ({
            ...prev,
            [file.name]: {
              ...prev[file.name],
              progress: 0,
              status: 'processing',
              error: errorMsg
            }
          }))
        }
      }

      // Step 3: Attach uploaded documents to the session
      if (uploadedDocuments.length > 0 && sessionId) {
        try {
          await attachDocuments.mutateAsync({
            sessionId: sessionId,
            request: { documents: uploadedDocuments }
          })
          // Update UI to show attached documents
          setAttachedFiles(prev => [...prev, ...fileArray])
        } catch (attachError: any) {
          console.error('Failed to attach documents to session:', attachError)
          alert(`Documents uploaded but failed to attach: ${attachError.message}`)
        }
      }
    } catch (error: any) {
      console.error('Failed to attach documents:', error)
      const errorMsg = error?.response?.data?.message || error?.message || 'Failed to attach documents'
      alert(`Failed to attach documents: ${errorMsg}`)
    } finally {
      setIsUploadingDoc(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      // Note: uploadProgress will be cleaned up automatically when files complete
    }
  }

  const searchModes = [
    {
      id: 'web',
      title: 'Web search',
      description: 'Leverage the web to perform deep research on any topic',
      icon: Globe,
      active: activeSearchMode === 'web'
    },
    {
      id: 'database',
      title: 'Database search',
      description: "Search your project or organization's databases",
      icon: Database,
      active: activeSearchMode === 'database'
    },
    {
      id: 'docs',
      title: 'Chat with docs',
      description: 'Chat with your uploaded documents',
      icon: BookOpen,
      active: activeSearchMode === 'docs'
    }
  ]

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden relative">
      {/* Top Navbar - Full Width */}
      <div className="w-full border-b border-border bg-background flex items-center justify-between px-6 py-4">
        <h1 className="text-lg font-semibold text-foreground">Verion</h1>
        
        <div className="flex items-center gap-2">
          {/* Tenant ID Clipboard - Show if user role is tenant */}
          {user?.role === 'tenant' && tenantId && (
            <Button 
              variant="glass" 
              size="sm" 
              onClick={handleCopyTenantId}
              className="gap-2 text-xs font-semibold"
              title="Copy Tenant ID"
            >
              {copiedTenantId ? (
                <>
                  <Check className="h-4 w-4" />
                  <span className="hidden sm:inline">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span className="hidden sm:inline">Copy Tenant ID: {tenantId.slice(0, 8)}...</span>
                </>
              )}
            </Button>
          )}
          <Button 
            variant="glass" 
            size="sm" 
            onClick={() => setShowChatHistory(true)}
            className="gap-2"
          >
            <History className="h-4 w-4" />
            <span className="hidden sm:inline">Chat history</span>
          </Button>
          <Button variant="glass" size="sm" onClick={logout} className="gap-2">
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden min-w-0">
        {/* Left Sidebar - Folder Tree */}
        <div className="relative">
          <div className={`${isSourcesCollapsed ? 'w-0' : 'w-[350px]'} flex-shrink-0 border-r border-border flex flex-col h-full transition-all duration-300 overflow-hidden`}>
            {/* Collapse Toggle Button */}
            <button
              onClick={() => setIsSourcesCollapsed(!isSourcesCollapsed)}
              className={`absolute z-10 top-1/2 -translate-y-1/2 w-8 h-12 bg-background border border-border rounded-r-lg flex items-center justify-center hover:bg-muted transition-all duration-300 ${isSourcesCollapsed ? 'left-0' : 'left-[350px]'}`}
              title={isSourcesCollapsed ? 'Show legal sources' : 'Hide legal sources'}
              style={{ transform: isSourcesCollapsed ? 'translateY(-50%)' : 'translate(-50%, -50%)' }}
            >
              <ChevronLeft className={`w-4 h-4 text-muted-foreground transition-transform ${isSourcesCollapsed ? 'rotate-180' : ''}`} />
            </button>

          <div className="flex flex-col h-full" style={{ display: isSourcesCollapsed ? 'none' : 'flex' }}>
            {/* Header */}
            <div className="p-4 border-b border-border">
              <h2 className="text-lg font-semibold text-foreground mb-4">Legal sources</h2>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search documents..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-2 text-sm"
              />
            </div>
          </div>

          {/* Search Results or Folder Tree */}
          <div className="flex-1 overflow-y-auto">
            {searchQuery.trim() ? (
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-medium text-foreground">Search Results</h3>
                  {isSearching && (
                    <div className="text-xs text-muted-foreground">Searching...</div>
                  )}
                </div>
                
                {searchResults.length > 0 ? (
                  <div className="space-y-2">
                    {searchResults.map((file) => (
                      <div
                        key={file.id}
                        className="p-3 border border-border rounded-lg hover:bg-muted/30 transition-colors cursor-pointer"
                        onClick={() => {
                          // Handle file click - could open document or add to chat
                          console.log('File clicked:', file.name)
                        }}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <h4 className="text-sm font-medium text-foreground truncate">
                              {file.name}
                            </h4>
                            <p className="text-xs text-muted-foreground mt-1">
                              {file.folderPath || 'Root'}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-xs text-muted-foreground">
                                {fileBrowserApi.formatFileSize(file.size)}
                              </span>
                              <span className="text-xs text-muted-foreground">•</span>
                              <span className="text-xs text-muted-foreground">
                                {(() => {
                                  try {
                                    const date = new Date(file.lastModified)
                                    return isNaN(date.getTime()) ? 'Unknown date' : fileBrowserApi.formatDate(date)
                                  } catch {
                                    return 'Unknown date'
                                  }
                                })()}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              className="p-1 text-muted-foreground hover:text-foreground"
                              onClick={(e) => {
                                e.stopPropagation()
                                handlePreviewDocument(file)
                              }}
                              title="Preview document"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              className="p-1 text-muted-foreground hover:text-foreground"
                              onClick={async (e) => {
                                e.stopPropagation()
                                try {
                                  const downloadUrl = await generateViewUrl(file.objectKey, file.name)
                                  const link = document.createElement('a')
                                  link.href = downloadUrl
                                  link.download = file.name || 'document'
                                  link.rel = 'noopener'
                                  document.body.appendChild(link)
                                  link.click()
                                  document.body.removeChild(link)
                                } catch (error: any) {
                                  console.error('Failed to download document:', error)
                                  alert(`Failed to download document: ${error.message}`)
                                }
                              }}
                              title="Download document"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : !isSearching ? (
                  <div className="text-center py-8">
                    <p className="text-sm text-muted-foreground">No documents found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Try a different search term
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
            <FileBrowserTree
              folders={treeData}
              expandedFolders={state.expandedFolders}
              onFolderClick={handleFolderClick}
              onFolderExpand={handleFolderExpand}
              loading={treeLoading}
              currentPath={state.currentPath}
            />
            )}
          </div>
          </div>
          </div>
        </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full min-w-0">
        {shouldShowChatView ? (
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 space-y-6 relative">
              {/* Floating New Chat Button */}
              <div className="sticky top-0 z-10 mb-4 flex justify-center">
                <button
                  onClick={handleNewChat}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/80 bg-background/80 backdrop-blur-sm border border-border rounded-lg transition-all shadow-sm"
                  title="Start new chat"
                >
                  <ChevronLeft className="w-4 h-4" />
                  New Chat
                </button>
              </div>
              
              {messages.length === 0 && attachedDocuments.length > 0 && (
                <div className="text-center py-8">
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-lg">
                    <Paperclip className="w-4 h-4 text-primary" />
                    <span className="text-sm text-foreground">
                      {attachedDocuments.length} document{attachedDocuments.length !== 1 ? 's' : ''} attached. Start chatting to ask questions about them.
                    </span>
                  </div>
                </div>
              )}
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
                        <span className="text-sm font-semibold text-primary-foreground">A</span>
                      ) : (
                        <span className="text-sm font-semibold text-secondary-foreground">K</span>
                      )}
                    </div>
                    <div className={`rounded-lg px-4 py-3 min-w-0 break-words ${
                      message.type === 'user'
                        ? 'bg-primary/10 text-foreground'
                        : 'bg-card text-foreground border border-border'
                    }`}>
                      <div className="text-sm leading-relaxed whitespace-pre-wrap break-words overflow-wrap-anywhere">
                        {renderMarkdown(message.content)}
                      </div>
                      
                      {/* Display source documents for assistant messages */}
                      {message.type === 'assistant' && (() => {
                        const matches = getDocumentMatches(message)
                        if (!matches.length) {
                          return null
                        }

                        // Group by absolute chunk counts (not relative position)
                        const groupedMatches = matches.reduce((acc, match) => {
                          const chunkCount = match.totalMatches ?? 0
                          if (chunkCount >= 5) {
                            acc.exact.push(match)
                          } else if (chunkCount >= 2) {
                            acc.relevant.push(match)
                          } else {
                            acc.less.push(match)
                          }
                          return acc
                        }, {
                          exact: [] as DocumentMatch[],
                          relevant: [] as DocumentMatch[],
                          less: [] as DocumentMatch[],
                        })

                        const groupState = expandedSourceGroups[message.id] ?? { exact: true, relevant: false, less: false }
                        const groupOrder: Array<{ key: 'exact' | 'relevant' | 'less'; label: string; description: string }> = [
                          { key: 'exact', label: 'Exact Matches', description: 'High-confidence matches' },
                          { key: 'relevant', label: 'Relevant', description: 'Likely helpful references' },
                          { key: 'less', label: 'Less Relevant', description: 'Lower-confidence matches' },
                        ]

                        return (
                          <div className="mt-4 pt-4 border-t border-border/30">
                            <div className="flex items-center gap-2 mb-3">
                              <BookOpen className="w-4 h-4 text-muted-foreground" />
                              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Source Documents</span>
                            </div>
                            <div className="space-y-3">
                              {groupOrder.map(({ key, label, description }) => {
                                const group = groupedMatches[key]
                                if (!group.length) return null
                                const isGroupOpen = groupState[key]

                                return (
                                  <div key={key} className="border border-border/60 rounded-lg bg-muted/20">
                                    <button
                                      type="button"
                                      className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/40 transition-colors"
                                      onClick={() => toggleSourceGroup(message.id, key)}
                                    >
                                      <div className="flex flex-col items-start">
                                        <span className="text-xs font-semibold text-foreground">{label}</span>
                                        <span className="text-[11px] text-muted-foreground">{description}</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-[11px] text-muted-foreground bg-background px-2 py-0.5 rounded-full border border-border">
                                          {group.length} doc{group.length === 1 ? '' : 's'}
                                        </span>
                                        <ChevronDown
                                          className={`w-4 h-4 text-muted-foreground transition-transform ${isGroupOpen ? 'rotate-180' : ''}`}
                                        />
                                      </div>
                                    </button>

                                    {isGroupOpen && (
                                      <div className="px-3 pb-3 pt-1 space-y-2">
                                        {group.map((match, index) => {
                                const docKey = match.doc_id || match.s3_key || `${match.original_file_name || 'document'}-${index}`
                                let docName = match.original_file_name
                                if (!docName && match.s3_key) {
                                  const keyParts = match.s3_key.split('/')
                                  const fileNameFromKey = keyParts[keyParts.length - 1]
                                  if (fileNameFromKey && fileNameFromKey !== match.s3_key) {
                                    const uuidMatch = fileNameFromKey.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-(.+)$/i)
                                    if (uuidMatch && uuidMatch[1]) {
                                      docName = uuidMatch[1]
                                    } else if (fileNameFromKey.includes('.')) {
                                      docName = fileNameFromKey
                                    }
                                  }
                                }
                                if (!docName) {
                                  docName = 'Unknown Document'
                                }
                                
                                // Format page numbers
                                const pageNumbers = match.pageNumbers && match.pageNumbers.length > 0
                                  ? match.pageNumbers
                                  : []
                                const pageLabel = pageNumbers.length > 0
                                  ? pageNumbers.length === 1
                                    ? `Match found on page ${pageNumbers[0]}`
                                    : `Matches found on pages ${pageNumbers.join(', ')}`
                                  : null
                                
                                // Get file type icon and color
                                const { Icon: FileIcon, color: iconColor } = getFileTypeIcon(docName)
                                
                                          return (
                                            <div key={docKey} className="bg-muted/30 rounded-lg p-3 hover:bg-muted/50 transition-colors">
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                          <FileIcon className={`w-4 h-4 ${iconColor} flex-shrink-0`} />
                                          <span className="text-xs font-medium text-foreground truncate" title={docName}>
                                            {docName}
                                          </span>
                                        </div>
                                        {pageLabel && (
                                          <div className="mt-1 text-[11px] text-muted-foreground">
                                            {pageLabel}
                                          </div>
                                        )}
                                      </div>
                                      {(match.s3_key || match.doc_id) && (
                                        <div className="flex items-center gap-1 flex-shrink-0">
                                          <button
                                            onClick={() => handlePreviewDocument(match)}
                                            className="flex items-center gap-1 px-2 py-1 text-xs bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 rounded-md transition-colors"
                                            title="Preview document"
                                          >
                                            <Eye className="w-3 h-3" />
                                            Preview
                                          </button>
                                          <button
                                            onClick={() => handleViewDocument(match)}
                                            className="flex items-center gap-1 px-2 py-1 text-xs bg-primary/10 hover:bg-primary/20 text-primary rounded-md transition-colors"
                                            title="Download document"
                                          >
                                            <Download className="w-3 h-3" />
                                            Download
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                            </div>
                                          )
                                        })}
                                      </div>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                  </div>
                </div>
              ))}
              
              {/* Processing status indicator with Chain of Thoughts - ChatGPT Thinking Mode Style */}
              {(sendMessage.isPending || (currentJobId && processingStatus?.data?.status !== 'completed' && processingStatus?.data?.status !== 'failed')) && (
                <div className="flex justify-start w-full">
                  <div className="flex items-start gap-3 w-full max-w-full sm:max-w-[90%] md:max-w-[75%] lg:max-w-[65%] xl:max-w-[60%] min-w-0">
                    <div className="flex-shrink-0 w-8 h-8 bg-secondary rounded-full flex items-center justify-center relative mt-0.5">
                      <span className="text-sm font-semibold text-secondary-foreground">K</span>
                      {/* Pulsing ring animation */}
                      <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping"></div>
                    </div>
                    <div className="flex-1 min-w-0">
                      {/* Chain of Thoughts component - Direct in chat flow, aligned with avatar */}
                      <ChainOfThought
                        progress={processingStatus?.data?.progress}
                        status={processingStatus?.data?.status}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* Upload Progress Display */}
            {Object.keys(uploadProgress).length > 0 && (
              <div className="border-t border-border bg-muted/30 px-4 py-3 space-y-2">
                <div className="max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto">
                  <p className="text-xs font-medium text-muted-foreground mb-2">Uploading files...</p>
                  {Object.entries(uploadProgress).map(([fileName, progressData]) => (
                    <FileUploadProgressWithPolling
                      key={fileName}
                      fileName={fileName}
                      docId={progressData.docId}
                      initialProgress={progressData.progress}
                      initialStatus={progressData.status}
                      error={progressData.error}
                      onProgressUpdate={(progress, status) => {
                        setUploadProgress(prev => ({
                          ...prev,
                          [fileName]: {
                            ...prev[fileName],
                            progress,
                            status
                          }
                        }))
                      }}
                      onComplete={() => {
                        // Remove from progress tracking after 3 seconds
                        setTimeout(() => {
                          setUploadProgress(prev => {
                            const newState = { ...prev }
                            const progressData = prev[fileName]
                            // Remove from localStorage if we have s3Key
                            if (progressData?.docId) {
                              // Try to find s3Key from uploadedDocuments or use fileName as fallback
                              const { removeDocIdMapping } = require('@/shared/utils/docIdStorage');
                              // Note: Dashboard uses fileName as key, but we need objectKey
                              // This will be handled when file appears in files page with actual objectKey
                            }
                            delete newState[fileName]
                            return newState
                          })
                        }, 3000)
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Attached Documents Display - ChatGPT Style */}
            {attachedDocuments.length > 0 && (
              <div className="border-t border-border bg-muted/30 px-4 py-3">
                <div className="max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto">
                  <div className="flex items-start gap-3">
                    <div className="flex gap-2 flex-wrap">
                      {attachedDocuments.map((doc: any) => (
                        <div 
                          key={doc.docId} 
                          className="group relative flex flex-col items-center justify-center w-20 h-20 bg-background border border-border rounded-lg hover:bg-muted/50 transition-colors"
                          title={doc.docName || doc.fileName}
                        >
                          {/* Remove button */}
                          <button
                            onClick={async () => {
                              if (currentSessionId && doc.docId) {
                                try {
                                  await detachDocument.mutateAsync({
                                    sessionId: currentSessionId,
                                    docId: doc.docId
                                  })
                                } catch (error) {
                                  console.error('Failed to remove document:', error)
                                }
                              }
                            }}
                            className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/90"
                            title="Remove this document"
                          >
                            <X className="w-3 h-3" />
                          </button>
                          {/* File icon */}
                          <div className="flex items-center justify-center w-8 h-8 mb-1">
                            <svg className="w-6 h-6 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                            </svg>
                          </div>
                          {/* File name */}
                          <div className="text-xs text-center text-muted-foreground truncate w-full px-1">
                            {(doc.docName || doc.fileName).length > 12 
                              ? `${(doc.docName || doc.fileName).substring(0, 9)}...` 
                              : (doc.docName || doc.fileName)}
                          </div>
                          {/* File type badge */}
                          <div className="absolute top-1 right-1 text-[10px] bg-primary/10 text-primary px-1 rounded uppercase font-medium">
                            {(doc.docName || doc.fileName).split('.').pop()?.substring(0, 3) || 'doc'}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex-1 min-w-0 pt-1">
                      <p className="text-xs text-muted-foreground">
                        {attachedDocuments.length} file{attachedDocuments.length !== 1 ? 's' : ''} attached
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Input Form - Fixed at Bottom */}
            <div className="border-t border-border bg-background p-4">
              <form onSubmit={handleSubmit} className="max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto">
                <div className="relative">
                  <Input
                    type="text"
                    placeholder="Ask a follow-up"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="w-full h-14 px-6 pr-24 text-base rounded-xl"
                    disabled={sendMessage.isPending || !!currentJobId}
                  />
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex items-center gap-2">
                    {/* Attach Documents Button - Only show in docs mode */}
                    {activeSearchMode === 'docs' && (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.ics,.txt,.csv,.tif,.tiff,.jpg,.jpeg,.png"
                          multiple
                          className="hidden"
                          onChange={handleFileAttachment}
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploadingDoc}
                          className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                          title="Attach documents"
                        >
                          {isUploadingDoc ? (
                            <div className="w-5 h-5 border-2 border-muted-foreground border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Paperclip className="w-5 h-5" />
                          )}
                        </button>
                      </>
                    )}
                    {/* Send Button */}
                    <button 
                      type="submit"
                      disabled={!prompt.trim() || sendMessage.isPending}
                      className="p-2 bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {sendMessage.isPending ? (
                        <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Send className="w-5 h-5 text-primary-foreground" />
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        ) : (
          // Welcome View - Only shown when no messages
          <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-hidden">
            <div className="w-full max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-4xl px-4">
              {/* Welcome Message */}
              <div className="text-center mb-8">
                <h1 className="text-4xl font-semibold text-foreground mb-4">
                  How can I assist?
                </h1>
              </div>

            {/* Search Input */}
            <form onSubmit={handleSubmit} className="mb-8">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="Type a question or use a prompt"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="w-full h-14 px-6 pr-24 text-base rounded-xl"
                  disabled={sendMessage.isPending}
                />
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex items-center gap-2">
                  {/* Attach Documents Button - Only show in docs mode */}
                  {activeSearchMode === 'docs' && (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.ics,.txt,.csv,.tif,.tiff,.jpg,.jpeg,.png"
                        multiple
                        className="hidden"
                        onChange={handleFileAttachment}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingDoc}
                        className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                        title="Attach documents"
                      >
                        {isUploadingDoc ? (
                          <div className="w-5 h-5 border-2 border-muted-foreground border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Paperclip className="w-5 h-5" />
                        )}
                      </button>
                    </>
                  )}
                  {/* Send Button */}
                  <button 
                    type="submit"
                    disabled={!prompt.trim() || sendMessage.isPending}
                    className="p-2 bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {sendMessage.isPending ? (
                      <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Send className="w-5 h-5 text-primary-foreground" />
                    )}
                  </button>
                </div>
              </div>
            </form>

            {/* Search Mode Options */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              {searchModes.map((mode) => {
                const Icon = mode.icon
                return (
                  <button
                    key={mode.id}
                    onClick={() => setActiveSearchMode(mode.id as any)}
                    className={`p-6 rounded-xl border transition-all ${
                      mode.active
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-primary/50 hover:bg-muted/30'
                    }`}
                  >
                    <div className="flex flex-col items-center text-center gap-3">
                      <div className={`p-3 rounded-lg ${
                        mode.active ? 'bg-primary/10' : 'bg-muted'
                      }`}>
                        <Icon className={`w-6 h-6 ${
                          mode.active ? 'text-primary' : 'text-muted-foreground'
                        }`} />
                      </div>
                      <div>
                        <h3 className="font-medium text-sm text-foreground mb-1">
                          {mode.title}
                        </h3>
                        <p className="text-xs text-muted-foreground leading-tight">
                          {mode.description}
                        </p>
                      </div>
                      {mode.active && mode.id === 'docs' && (
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-xs text-primary font-medium">📄 Your documents</span>
                          <ChevronDown className="w-3 h-3 text-primary" />
                        </div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Explore Files */}
            <div className="text-center">
              <button 
                onClick={() => window.location.href = '/files'}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                Explore all files
              </button>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Chat History Sidebar */}
      {showChatHistory && (
        <div className="fixed inset-0 bg-black/50 z-50 flex justify-end" onClick={() => setShowChatHistory(false)}>
          <div className="w-96 bg-background border-l border-border h-full overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="p-6 border-b border-border flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Chat History</h2>
              <button
                onClick={() => setShowChatHistory(false)}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              <ChatSidebar
                currentSessionId={currentSessionId || undefined}
                onSessionSelect={handleSessionSelect}
                onNewChat={handleNewChat}
              />
            </div>
          </div>
        </div>
      )}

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
    </div>
  )
}

export default function DashboardPageWithSuspense() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading dashboard...</div>}>
      <DashboardPage />
    </Suspense>
  )
}