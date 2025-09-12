'use client'

import CommandInterface from './CommandInterface'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/features/auth'
import { LogOut } from 'lucide-react'

export default function DashboardPage() {
  const { logout } = useLogout()
  return (
    <div className="relative min-h-screen bg-background">
      {/* Top-right actions */}
      <div className="absolute right-6 top-6 z-20">
        <Button variant="glass" size="sm" onClick={logout} className="gap-2">
          <LogOut className="h-4 w-4" />
          Logout
        </Button>
      </div>
      {/* Subtle background accents */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 right-0 h-80 w-80 rounded-full blur-3xl opacity-30 bg-gradient-accent" />
        <div className="absolute -bottom-24 left-0 h-72 w-72 rounded-full blur-3xl opacity-20 bg-gradient-primary" />
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-6 md:px-8 pt-12 md:pt-16">
        <div className="flex justify-center">
          <CommandInterface />
        </div>
      </div>
    </div>
  )
}


