'use client'

import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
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
  const pathname = usePathname()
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
    <div className="h-full flex flex-col items-center pt-4 pb-4 overflow-y-auto">
      {/* Logo at the top */}
      <div className="mb-6 flex-shrink-0">
        <img 
          src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/Verion11.png" 
          alt="Company Logo"
          className="w-10 h-10 object-contain rounded-lg transition-transform hover:scale-105"
        />
      </div>
      
      {/* Icons */}
      <div className="flex flex-col items-center flex-1 w-full px-2">
        {sidebarItems.map((item, index) => {
          const Icon = item.icon
          const isHovered = hoveredItem === item.label
          const isActive = activeFeature === item.label
          
          // Check if current path matches the item href (SSR-safe)
          const isCurrentPage = pathname === item.href
          
          return (
            <div
              key={item.label}
              className="relative w-full flex justify-center mb-2 last:mb-0"
              onMouseEnter={() => setHoveredItem(item.label)}
              onMouseLeave={() => setHoveredItem(null)}
            >
              {/* Hover expanded card - Only show on larger screens */}
              <div 
                className={`
                  absolute left-full ml-2 top-0 z-50 transition-all duration-200 ease-out
                  ${isHovered ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2 pointer-events-none'}
                  hidden md:block
                `}
              >
                <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg min-w-[160px] whitespace-nowrap">
                  <div className="font-medium text-sm text-foreground">
                    {item.label}
                  </div>
                  {item.description && (
                    <div className="text-xs text-muted-foreground mt-0.5">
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
                  transition-all duration-200 ease-out
                  ${isActive || isCurrentPage
                    ? 'bg-primary text-primary-foreground shadow-md scale-105' 
                    : 'bg-card border border-border hover:bg-primary/10 hover:border-primary/50 hover:scale-105 active:scale-95'
                  }
                  focus:outline-none focus:ring-2 focus:ring-primary/50
                `}
                aria-label={item.label}
                title={item.label}
              >
                <Icon className="w-5 h-5" />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
