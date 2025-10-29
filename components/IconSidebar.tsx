'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { 
  Upload, 
  FileBarChart, 
  PenTool, 
  Languages, 
  Mic, 
  Video,
  Files,
  FolderTree,
  Sparkles
} from 'lucide-react'

interface SidebarItem {
  icon: React.ComponentType<{ className?: string }>
  label: string
  href: string
  description?: string
}

interface IconSidebarProps {
  activeFeature?: string
}

export default function IconSidebar({ activeFeature }: IconSidebarProps) {
  const router = useRouter()
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)

  const sidebarItems: SidebarItem[] = [
    { 
      icon: Sparkles, 
      label: 'AI Chat', 
      href: '/dashboard',
      description: 'Chat with AI'
    },
    { 
      icon: Upload, 
      label: 'Upload Documents', 
      href: '/upload',
      description: 'Process up to 400k files'
    },
    { 
      icon: FileBarChart, 
      label: 'Document Summarizer', 
      href: '/document-summarizer',
      description: 'AI summaries'
    },
    { 
      icon: PenTool, 
      label: 'Draft Documents', 
      href: '/draft-document',
      description: 'Legal content'
    },
    { 
      icon: Mic, 
      label: 'Transcribe Audio', 
      href: '/transcribe-audio',
      description: 'Convert audio to text'
    },
    { 
      icon: Video, 
      label: 'Transcribe Video', 
      href: '/transcribe-video',
      description: 'Extract text from video'
    },
    { 
      icon: Files, 
      label: 'Files', 
      href: '/files',
      description: 'Browse & manage files'
    }
  ]

  const handleClick = (href: string) => {
    router.push(href)
  }

  return (
    <div className="h-full flex flex-col items-center pt-4">
      {/* Logo at the top */}
      <div className="mb-6">
        <img 
          src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/images-12.jpeg" 
          alt="Company Logo"
          className="w-10 h-10 object-contain rounded-lg"
        />
      </div>
      
      {/* Icons */}
      <div className="flex flex-col items-center">
        <div className="relative">
          {/* Collapsible sidebars */}
        {sidebarItems.map((item, index) => {
          const Icon = item.icon
          const isHovered = hoveredItem === item.label
          const isActive = activeFeature === item.label
          
          // Check if current path matches the item href
          const currentPath = typeof window !== 'undefined' ? window.location.pathname : ''
          const isCurrentPage = currentPath === item.href
          
          return (
            <div
              key={item.label}
              className="relative"
              style={{ marginTop: index === 0 ? '0' : '12px' }}
              onMouseEnter={() => setHoveredItem(item.label)}
              onMouseLeave={() => setHoveredItem(null)}
            >
              {/* Hover expanded card */}
              <div 
                className={`
                  absolute left-14 top-0 z-50 transition-all duration-300 ease-out
                  ${isHovered ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4 pointer-events-none'}
                `}
              >
                <div className="bg-card border border-border rounded-lg px-4 py-3 shadow-lg min-w-[200px]">
                  <div className="font-medium text-sm text-foreground mb-1">
                    {item.label}
                  </div>
                  {item.description && (
                    <div className="text-xs text-muted-foreground">
                      {item.description}
                    </div>
                  )}
                </div>
              </div>

              {/* Icon button */}
              <button
                onClick={() => handleClick(item.href)}
                className={`
                  w-10 h-10 rounded-xl flex items-center justify-center
                  transition-all duration-200
                  ${isActive || isCurrentPage
                    ? 'bg-primary text-primary-foreground shadow-lg' 
                    : 'bg-card border border-border hover:bg-primary/10 hover:border-primary/50'
                  }
                `}
              >
                <Icon className="w-5 h-5" />
              </button>
            </div>
          )
        })}
        </div>
      </div>
    </div>
  )
}
