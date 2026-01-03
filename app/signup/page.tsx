"use client"

import type React from "react"
import { useState } from "react"
import { Eye, EyeOff, AlertCircle } from "lucide-react"
import { useSignup } from '@/features/auth/hooks'
import Link from 'next/link'

export default function SignupPage() {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tenantId, setTenantId] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const signup = useSignup()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password.trim() || !tenantId.trim()) {
      return
    }
    try {
      await signup.mutateAsync({ firstName, lastName, email, password, tenantId: tenantId.trim(), role: 'client' })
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
                src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/verionlogo.png"
                alt="K3 Law Firm Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-2xl font-semibold mb-2" style={{ color: 'var(--foreground)' }}>Join Our Platform</h1>
            <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Create your account to get started</p>
          </div>

          {/* Signup Form */}
          <div className="rounded-lg shadow-lg border p-6" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="space-y-1 pb-4">
              <h2 className="text-xl text-center font-semibold" style={{ color: 'var(--foreground)' }}>Create Account</h2>
              <p className="text-center text-sm" style={{ color: 'var(--muted-foreground)' }}>
                Fill in your details to get started
              </p>
            </div>

            {/* Error Message Display */}
            {signup.error && (
              <div className="mb-4 p-3 rounded-md border flex items-center space-x-2" style={{ 
                backgroundColor: 'rgba(239, 68, 68, 0.1)', 
                borderColor: 'rgba(239, 68, 68, 0.3)',
                color: 'rgb(239, 68, 68)'
              }}>
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span className="text-sm font-medium">
                  {signup.error?.response?.data?.message || signup.error?.message || 'Failed to create account. Please try again.'}
                </span>
              </div>
            )}

            <div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="firstName" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    First Name *
                  </label>
                  <input
                    id="firstName"
                    type="text"
                    placeholder="Enter your first name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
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
                  <label htmlFor="lastName" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    Last Name *
                  </label>
                  <input
                    id="lastName"
                    type="text"
                    placeholder="Enter your last name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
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
                  <label htmlFor="email" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    Email Address *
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
                  <label htmlFor="tenantId" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    Tenant ID *
                  </label>
                  <input
                    id="tenantId"
                    type="text"
                    placeholder="Enter your tenant ID"
                    value={tenantId}
                    onChange={(e) => setTenantId(e.target.value)}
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
                    Password *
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

                <button
                  type="submit"
                  disabled={signup.isPending}
                  className="w-full disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold py-3 rounded-md shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]"
                  style={{ 
                    backgroundColor: 'hsl(var(--primary))', 
                    color: 'hsl(var(--primary-foreground))',
                  }}
                >
                  {signup.isPending ? 'Creating Account...' : 'Create Account'}
                </button>
              </form>

              <div className="mt-6 text-center space-y-2">
                <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                  Already have an account?{" "}
                  <Link href="/login" className="transition-colors font-medium" style={{ color: 'var(--primary)' }}>
                    Sign in
                  </Link>
                </p>
                <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                  Register your firm instead?{" "}
                  <Link href="/tenant-signup" className="transition-colors font-medium" style={{ color: 'var(--primary)' }}>
                    Tenant Signup
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}