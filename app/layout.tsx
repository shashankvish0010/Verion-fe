'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { Toaster } from 'react-hot-toast'
import IconSidebar from '@/components/IconSidebar'
import './globals.css'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 minutes
        gcTime: 10 * 60 * 1000, // 10 minutes
        retry: 2,
      },
    },
  }))

  const pathname = usePathname()
  const showSidebar = pathname !== '/login' && pathname !== '/signup' && pathname !== '/maintenance'

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-background min-h-screen">
        <QueryClientProvider client={queryClient}>
          <div className="flex min-h-screen">
            {/* Global Icon Sidebar */}
            {showSidebar && (
              <div className="w-16 flex-shrink-0 border-r border-border/30 relative bg-background">
                <IconSidebar />
              </div>
            )}
            
            {/* Main Content */}
            <div className="flex-1">
              {children}
            </div>
          </div>
          <Toaster 
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#363636',
                color: '#fff',
              },
            }}
          />
        </QueryClientProvider>
      </body>
    </html>
  )
} 