'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, Send, MessageSquare, Bot, User, RotateCcw, LogOut } from 'lucide-react'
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
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-full mx-auto px-4 md:px-6">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                <Bot className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl font-bold text-gray-900">LawFirm AI</span>
            </div>
            <div className="flex items-center space-x-4">
              {isAuthenticated ? (
                <button
                  onClick={logout}
                  className="inline-flex items-center space-x-2 px-3 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              ) : (
                <span className="text-gray-500 italic">Demo Mode - No Login Required</span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Top CTA */}
      <div className="max-w-full mx-auto px-4 md:px-6 pt-6">
        <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-purple-600 p-5 text-white flex items-center justify-between shadow-lg">
          <div>
            <h2 className="text-lg font-semibold">{
              `Welcome back${user?.firstName ? `, ${user.firstName}` : ''}`
            }</h2>
            <p className="text-sm opacity-90">Chat with your documents using the assistant below.</p>
          </div>
        </div>
      </div>

      <div className="max-w-full mx-auto px-4 md:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Sidebar - Upload CTA only */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl shadow-soft p-5 sticky top-24">
              <div className="p-4 bg-blue-50 rounded-lg">
                <h3 className="text-sm font-medium text-blue-900 mb-1">Upload documents</h3>
                <p className="text-xs text-blue-700 mb-3">Use the upload page for fast, parallel uploads.</p>
                <button onClick={() => router.push('/upload')} className="inline-flex items-center gap-2 text-xs px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors">
                  <Upload className="h-3 w-3" /> Open Uploads
                </button>
              </div>
            </div>
          </div>

          {/* Main Chat Area */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-soft min-h-[calc(100vh-180px)] flex flex-col">
              {/* Chat Header */}
              <div className="p-5 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                      <Bot className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-gray-900">AI Legal Assistant</h2>
                      <p className="text-sm text-gray-500">
                        {selectedFiles.length > 0 
                          ? `Analyzing ${selectedFiles.length} selected document(s)`
                          : 'Ask questions about your legal documents'
                        }
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => clearChatHistory.mutate()}
                    className="flex items-center space-x-2 text-gray-500 hover:text-gray-700 transition-colors"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span className="text-sm">Clear Chat</span>
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-6 md:p-7 space-y-4">
                {chatLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <MessageSquare className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                    <p>No messages yet</p>
                    <p className="text-sm">Start a conversation with your AI assistant</p>
                  </div>
                ) : (
                  messages.map((message: ChatMessage) => (
                    <div
                      key={message.id}
                      className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`flex items-start space-x-3 max-w-[90%] ${message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                          message.type === 'user' 
                            ? 'bg-primary-600' 
                            : 'bg-gradient-to-r from-blue-600 to-purple-600'
                        }`}>
                          {message.type === 'user' ? (
                            <User className="h-4 w-4 text-white" />
                          ) : (
                            <Bot className="h-4 w-4 text-white" />
                          )}
                        </div>
                        <div className={`rounded-2xl px-4 py-3 ${
                          message.type === 'user'
                            ? 'bg-primary-600 text-white shadow-sm'
                            : 'bg-gray-100 text-gray-900 ring-1 ring-gray-200'
                        }`}>
                          <p className="text-sm leading-relaxed">{message.content}</p>
                          <p className={`text-xs mt-2 ${
                            message.type === 'user' ? 'text-primary-100' : 'text-gray-500'
                          }`}>
                            {formatDate(message.timestamp)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}

                {/* Loading indicator */}
                {sendMessage.isPending && (
                  <div className="flex justify-start">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                        <Bot className="h-4 w-4 text-white" />
                      </div>
                      <div className="bg-gray-100 rounded-2xl px-4 py-3 ring-1 ring-gray-200">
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

              {/* Input Area */}
              <div className="p-5 border-t border-gray-200">
                {/* Suggestions */}
                <div className="mb-3 flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      onClick={() => setQuery(s)}
                      className="text-xs px-3 py-1.5 rounded-full border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="flex space-x-3">
                  <div className="flex-1 relative">
                    <textarea
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder={
                        selectedFiles.length > 0
                          ? `Ask me about ${selectedFiles.length} selected document(s)...`
                          : "Ask me anything about your legal documents..."
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
                      rows={2}
                    />
                    <p className="mt-2 text-xs text-gray-500">Press Enter to send • Shift+Enter for a new line</p>
                  </div>
                  <button
                    onClick={handleSendMessage}
                    disabled={!query.trim() || sendMessage.isPending}
                    className="px-4 py-2 text-sm bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                  >
                    <Send className="h-4 w-4" />
                    <span>Send</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 