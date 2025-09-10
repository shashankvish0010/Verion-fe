'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, Send, Bot, User, RotateCcw, LogOut, Plus } from 'lucide-react'
import { useIsAuthenticated, useLogout } from '@/features/auth'
import { useSendMessage, useChatHistory, useClearChatHistory, type ChatMessage } from '@/features/ai-chat'

export default function DashboardPage() {
  // Call ALL hooks unconditionally at the top level
  const { user, isAuthenticated, isLoading: authLoading } = useIsAuthenticated()
  const { logout } = useLogout()
  const [query, setQuery] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<string[]>([])

  const router = useRouter()
  
  // Removed user documents hooks and API calls
  
  // Chat hooks - call these unconditionally
  const { data: chatHistoryData, isLoading: chatLoading } = useChatHistory()
  const sendMessage = useSendMessage()
  const clearChatHistory = useClearChatHistory()
  
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const messages = chatHistoryData?.data || []

  // Remove authentication redirect - allow access to all users
  // useEffect(() => {
  //   if (!authLoading && !isAuthenticated) {
  //     window.location.href = '/'
  //   }
  // }, [authLoading, isAuthenticated])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSendMessage = async () => {
    if (!query.trim()) return

    try {
      await sendMessage.mutateAsync({
        message: query,
        documentIds: selectedFiles.length > 0 ? selectedFiles : undefined,
      })
      setQuery('')
      setSelectedFiles([])
    } catch (error) {
      // Error is already handled by the hook
      console.error('Failed to send message:', error)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  // Auto-resize textarea
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  
  const adjustTextareaHeight = () => {
    const textarea = textareaRef.current
    if (textarea) {
      // Reset height to auto to get the correct scrollHeight
      textarea.style.height = 'auto'
      // Calculate new height with constraints
      const newHeight = Math.min(Math.max(textarea.scrollHeight, 56), 200)
      textarea.style.height = `${newHeight}px`
    }
  }

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setQuery(e.target.value)
    adjustTextareaHeight()
  }

  useEffect(() => {
    adjustTextareaHeight()
  }, [query])

  // Removed document actions and helpers (download/delete/list formatting)

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString()
  }

  const suggestions = [
    'Summarize the latest contract',
    'Find key dates and deadlines',
    'Draft a termination clause',
    'Compare two uploaded documents',
  ]

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
      {/* Header */}
      <header className="sticky top-0 z-50 border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 flex items-center justify-center">
                <img
                  src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/images-12.jpeg"
                  alt="Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <h1 className="text-xl font-semibold" style={{ color: 'var(--foreground)' }}>AI Assistant</h1>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/upload')}
                className="inline-flex items-center space-x-2 px-6 py-3 rounded-xl font-medium transition-all duration-200 hover:scale-105 hover:shadow-lg active:scale-95"
                style={{ 
                  backgroundColor: '#ffffff',
                  color: '#1f2937',
                  border: '1px solid #e5e7eb',
                  boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f9fafb'
                  e.currentTarget.style.borderColor = '#d1d5db'
                  e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#ffffff'
                  e.currentTarget.style.borderColor = '#e5e7eb'
                  e.currentTarget.style.boxShadow = '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)'
                }}
              >
                <Upload className="h-5 w-5" />
                <span>Upload Documents</span>
              </button>
              {isAuthenticated ? (
                <button
                  onClick={logout}
                  className="inline-flex items-center space-x-2 px-3 py-2 rounded-lg border transition-colors"
                  style={{ 
                    borderColor: 'var(--border)', 
                    color: 'var(--foreground)',
                    backgroundColor: 'var(--card)'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--accent)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--card)'
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              ) : (
                <span className="italic" style={{ color: 'var(--muted-foreground)' }}>Demo Mode</span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Chat Interface */}
      <div className="flex-1 flex flex-col max-w-4xl mx-auto w-full px-4 py-6">
        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-4 py-12">
              <div className="w-20 h-20 mb-8 flex items-center justify-center">
                <img
                  src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/images-12.jpeg"
                  alt="Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <h1 className="text-3xl font-semibold mb-3" style={{ color: 'var(--foreground)' }}>How can I help you today?</h1>
              <p className="text-lg mb-10" style={{ color: 'var(--muted-foreground)' }}>Ask me anything about your legal documents</p>
              
              {/* Quick suggestions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl w-full">
                {suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    onClick={() => setQuery(suggestion)}
                    className="p-6 text-left rounded-xl border transition-all duration-200 hover:scale-105"
                    style={{ 
                      backgroundColor: 'var(--card)', 
                      borderColor: 'var(--border)',
                      color: 'var(--foreground)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--accent)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--card)'
                    }}
                  >
                    <p className="text-sm leading-relaxed">{suggestion}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-8 py-6">
              {messages.map((message: ChatMessage) => (
                <div
                  key={message.id}
                  className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`flex items-start space-x-4 max-w-[85%] ${message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      message.type === 'user' 
                        ? 'bg-gray-600' 
                        : 'bg-gray-800'
                    }`}>
                      {message.type === 'user' ? (
                        <User className="h-5 w-5 text-white" />
                      ) : (
                        <Bot className="h-5 w-5 text-white" />
                      )}
                    </div>
                    <div className={`rounded-xl px-6 py-4 shadow-sm ${
                      message.type === 'user'
                        ? 'bg-gray-700 text-white'
                        : 'bg-gray-800 text-gray-100'
                    }`}>
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                    </div>
                  </div>
                </div>
              ))}

              {/* Loading indicator */}
              {sendMessage.isPending && (
                <div className="flex justify-start">
                  <div className="flex items-start space-x-4">
                    <div className="w-10 h-10 bg-gray-800 rounded-full flex items-center justify-center">
                      <Bot className="h-5 w-5 text-white" />
                    </div>
                    <div className="bg-gray-800 rounded-xl px-6 py-4">
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="border-t py-6" style={{ borderColor: 'var(--border)' }}>
          <div className="max-w-4xl mx-auto px-4">
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={query}
                onChange={handleTextareaChange}
                onKeyPress={handleKeyPress}
                placeholder="Message AI Assistant..."
                className="w-full px-6 py-4 pr-14 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-white/30 focus:border-transparent transition-all duration-200 scrollbar-hide"
                style={{ 
                  backgroundColor: 'var(--input)', 
                  borderColor: 'var(--border)', 
                  color: 'var(--foreground)',
                  minHeight: '56px', 
                  maxHeight: '200px',
                  height: '56px'
                }}
                rows={1}
              />
              <button
                onClick={handleSendMessage}
                disabled={!query.trim() || sendMessage.isPending}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-3 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ 
                  backgroundColor: 'var(--primary)', 
                  color: 'var(--primary-foreground)' 
                }}
                onMouseEnter={(e) => {
                  if (!e.currentTarget.disabled) {
                    e.currentTarget.style.opacity = '0.9'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!e.currentTarget.disabled) {
                    e.currentTarget.style.opacity = '1'
                  }
                }}
              >
                <Send className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs mt-3 text-center" style={{ color: 'var(--muted-foreground)' }}>
              Press Enter to send • Shift+Enter for a new line
            </p>
          </div>
        </div>
      </div>
    </div>
  )
} 