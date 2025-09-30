"use client"

import type React from "react"
import { useState } from "react"
import { Eye, EyeOff, AlertCircle } from "lucide-react"
import { useLogin } from '@/features/auth/hooks'

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const login = useLogin()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login.mutateAsync({ email, password })
    } catch (error) {
      // Error is already handled by the hook with toast
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-8 px-4" style={{ backgroundColor: 'var(--background)' }}>
      <div className="w-full max-w-md">
        <div className="space-y-8">
          {/* Logo Section */}
          <div className="text-center">
            <div className="mx-auto w-32 h-32 mb-6 flex items-center justify-center">
              <img
                src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/images-12.jpeg"
                alt="K3 Law Firm Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-2xl font-semibold mb-2" style={{ color: 'var(--foreground)' }}>Welcome Back</h1>
            <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Sign in to your AI document processing system</p>
          </div>

          {/* Login Form */}
          <div className="rounded-lg shadow-lg border p-6" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="space-y-1 pb-4">
              <h2 className="text-xl text-center font-semibold" style={{ color: 'var(--foreground)' }}>Sign In</h2>
              <p className="text-center text-sm" style={{ color: 'var(--muted-foreground)' }}>
                Enter your credentials to continue
              </p>
            </div>

            {/* Error Message Display */}
            {login.error && (
              <div className="mb-4 p-3 rounded-md border flex items-center space-x-2" style={{ 
                backgroundColor: 'rgba(239, 68, 68, 0.1)', 
                borderColor: 'rgba(239, 68, 68, 0.3)',
                color: 'rgb(239, 68, 68)'
              }}>
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span className="text-sm font-medium">
                  {login.error?.response?.data?.message || login.error?.message || 'Invalid email or password'}
                </span>
              </div>
            )}
            <div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                Email Address
              </label>
              <input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all duration-200"
                style={{ 
                  backgroundColor: 'var(--input)', 
                  borderColor: 'var(--border)', 
                  color: 'var(--foreground)'
                }}
                required
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 pr-10 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all duration-200"
                  style={{ 
                    backgroundColor: 'var(--input)', 
                    borderColor: 'var(--border)', 
                    color: 'var(--foreground)'
                  }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                  style={{ color: 'var(--muted-foreground)' }}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input type="checkbox" className="rounded focus:ring-2" style={{ borderColor: 'var(--border)' }} />
                <span style={{ color: 'var(--muted-foreground)' }}>Remember me</span>
              </label>
              <button type="button" className="transition-colors font-medium" style={{ color: 'var(--primary)' }}>
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={login.isPending}
              className="w-full text-black disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium py-2.5 rounded-md border border-white/20 hover:bg-white/10"
              style={{ 
                backgroundColor: 'white', 
                color: 'black',
                borderColor: 'rgba(255, 255, 255, 0.2)'
              }}
            >
              {login.isPending ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
              Need help?{" "}
              <button className="transition-colors font-medium" style={{ color: 'var(--primary)' }}>
                Contact Support
              </button>
            </p>
          </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
