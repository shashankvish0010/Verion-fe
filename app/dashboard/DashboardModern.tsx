'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Upload, 
  FileBarChart, 
  PenTool, 
  Languages, 
  Mic, 
  Video,
  Sparkles,
  Paperclip,
  LogOut,
  History,
  X,
  Files
} from 'lucide-react';
import { useLogout } from '@/features/auth';
import { useRouter } from 'next/navigation';
import ProcessingProgressBar from '@/components/ProcessingProgressBar';

export default function DashboardModern() {
  const { logout } = useLogout();
  const router = useRouter();
  const [showChatHistory, setShowChatHistory] = useState(false);

  const quickActions = [
    { 
      icon: Upload, 
      label: "Upload Docs", 
      description: "Process up to 400k files",
      href: "/upload"
    },
    { 
      icon: FileBarChart, 
      label: "Summarize", 
      description: "AI summaries",
      href: "/document-summarizer"
    },
    { 
      icon: PenTool, 
      label: "Draft", 
      description: "Legal content",
      href: "/draft-document"
    },
    { 
      icon: Languages, 
      label: "Translate", 
      description: "Korean ↔ English",
      href: "/translate"
    },
    { 
      icon: Mic, 
      label: "Audio", 
      description: "Transcribe audio",
      href: "/transcribe-audio"
    },
    { 
      icon: Video, 
      label: "Video", 
      description: "Transcribe video",
      href: "/transcribe-video"
    },
    {
      icon: Files,
      label: "Files",
      description: "Browse & manage files",
      href: "/files"
    }
  ];

  return (
    <div className="relative min-h-screen bg-background">
      {/* Background accents */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 right-0 h-80 w-80 rounded-full blur-3xl opacity-30 bg-gradient-accent" />
        <div className="absolute -bottom-24 left-0 h-72 w-72 rounded-full blur-3xl opacity-20 bg-gradient-primary" />
      </div>

      {/* Top-right buttons */}
      <div className="absolute right-6 top-6 z-20 flex items-center gap-2">
        <Button 
          variant="glass" 
          size="sm" 
          onClick={() => setShowChatHistory(true)}
          className="gap-2"
        >
          <History className="h-4 w-4" />
          History
        </Button>
        <Button variant="glass" size="sm" onClick={logout} className="gap-2">
          <LogOut className="h-4 w-4" />
          Logout
        </Button>
      </div>

      {/* Main Content */}
      <div className="w-full min-h-screen pt-16 px-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center space-y-4 mb-8">
            <div className="flex items-center justify-center">
              <img 
                src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/images-12.jpeg" 
                alt="K&B Legal AI Logo"
                className="w-16 h-16 object-contain"
              />
            </div>
            <h1 className="text-3xl font-semibold text-foreground">Legal AI Command Center</h1>
            <p className="text-sm text-muted-foreground">Process, analyze, and work with your legal documents using AI</p>
          </div>

          {/* Processing Progress Bar */}
          <div className="mb-6">
            <ProcessingProgressBar />
          </div>

          {/* Quick Actions - Compact Sidebar */}
          <div className="grid grid-cols-7 gap-3 mb-6">
            {quickActions.map((action, index) => {
              const Icon = action.icon;
              return (
                <Button
                  key={index}
                  variant="glass"
                  className="h-auto p-4 flex flex-col items-center space-y-2 hover:scale-105 transition-all duration-300"
                  onClick={() => { if ((action as any).href) router.push((action as any).href); }}
                >
                  <div className="w-10 h-10 rounded-lg bg-primary/15 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="text-center space-y-1">
                    <div className="font-medium text-xs text-foreground">{action.label}</div>
                    <div className="text-xs text-muted-foreground leading-tight">
                      {action.description}
                    </div>
                  </div>
                </Button>
              );
            })}
          </div>

          {/* Chat Area Placeholder */}
          <div className="command-interface rounded-2xl p-8 flex flex-col overflow-hidden h-[600px]">
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-4">
                <Sparkles className="w-12 h-12 text-primary mx-auto" />
                <p className="text-lg font-medium text-foreground">Start a conversation</p>
                <p className="text-sm text-muted-foreground">Type a message or select an action above</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chat History Sidebar */}
      {showChatHistory && (
        <div className="fixed inset-0 bg-black/50 z-50 flex justify-end">
          <div className="w-96 bg-background border-l border-border h-full overflow-hidden flex flex-col">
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
            <div className="flex-1 overflow-y-auto p-4">
              <p className="text-center text-muted-foreground py-8">
                Chat history will appear here
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
