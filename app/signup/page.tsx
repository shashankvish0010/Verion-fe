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
      await signup.mutateAsync({ firstName, lastName, email, password, tenantId: tenantId.trim(), role: 'employee' })
    } catch (error) {
      // Error is already handled by the hook with toast
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-8 px-4 sm:py-12" style={{ backgroundColor: 'var(--background)' }}>
      <div className="w-full max-w-md">
        <div className="space-y-6 sm:space-y-8">
          {/* Logo Section */}
          <div className="text-center">
            <div className="mx-auto w-24 h-24 sm:w-32 sm:h-32 mb-4 sm:mb-6 flex items-center justify-center">
              <img
                src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/Verion11.png"
                alt="Verion Logo"
                className="w-full h-full object-contain"
                loading="eager"
              />
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold mb-2" style={{ color: 'var(--foreground)' }}>Join Our Platform</h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--muted-foreground)' }}>Create your account to get started</p>
          </div>

          {/* Signup Form */}
          <div className="rounded-lg shadow-lg border p-5 sm:p-6" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="space-y-1 pb-4 sm:pb-6">
              <h2 className="text-lg sm:text-xl text-center font-semibold" style={{ color: 'var(--foreground)' }}>Create Account</h2>
              <p className="text-center text-xs sm:text-sm" style={{ color: 'var(--muted-foreground)' }}>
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
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
                <div className="space-y-2">
                  <label htmlFor="firstName" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    First Name *
                  </label>
                  <input
                    id="firstName"
                    type="text"
                    placeholder="Enter your first name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 text-sm sm:text-base"
                    style={{ 
                      backgroundColor: 'var(--input)', 
                      borderColor: 'var(--border)', 
                      color: 'var(--foreground)'
                    }}
                    required
                    autoComplete="given-name"
                    aria-required="true"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="lastName" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    Last Name *
                  </label>
                  <input
                    id="lastName"
                    type="text"
                    placeholder="Enter your last name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 text-sm sm:text-base"
                    style={{ 
                      backgroundColor: 'var(--input)', 
                      borderColor: 'var(--border)', 
                      color: 'var(--foreground)'
                    }}
                    required
                    autoComplete="family-name"
                    aria-required="true"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    Email Address *
                  </label>
                  <input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 text-sm sm:text-base"
                    style={{ 
                      backgroundColor: 'var(--input)', 
                      borderColor: 'var(--border)', 
                      color: 'var(--foreground)'
                    }}
                    required
                    autoComplete="email"
                    aria-required="true"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="tenantId" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    Tenant ID *
                  </label>
                  <input
                    id="tenantId"
                    type="text"
                    placeholder="Enter your tenant ID"
                    value={tenantId}
                    onChange={(e) => setTenantId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 text-sm sm:text-base"
                    style={{ 
                      backgroundColor: 'var(--input)', 
                      borderColor: 'var(--border)', 
                      color: 'var(--foreground)'
                    }}
                    required
                    autoComplete="off"
                    aria-required="true"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3 py-2.5 pr-10 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 text-sm sm:text-base"
                      style={{ 
                        backgroundColor: 'var(--input)', 
                        borderColor: 'var(--border)', 
                        color: 'var(--foreground)'
                      }}
                      required
                      autoComplete="new-password"
                      aria-required="true"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors hover:opacity-70 focus:outline-none focus:ring-2 focus:ring-primary/30 rounded"
                      style={{ color: 'var(--muted-foreground)' }}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={signup.isPending}
                  className="w-full disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold py-3 rounded-md shadow-lg hover:shadow-xl hover:scale-[1.01] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm sm:text-base"
                  style={{ 
                    backgroundColor: 'hsl(var(--primary))', 
                    color: 'hsl(var(--primary-foreground))',
                  }}
                >
                  {signup.isPending ? 'Creating Account...' : 'Create Account'}
                </button>
              </form>

              <div className="mt-6 text-center space-y-2 sm:space-y-3">
                <p className="text-xs sm:text-sm" style={{ color: 'var(--muted-foreground)' }}>
                  Already have an account?{" "}
                  <Link href="/login" className="transition-colors font-medium hover:underline focus:outline-none focus:ring-2 focus:ring-primary/30 rounded" style={{ color: 'var(--primary)' }}>
                    Sign in
                  </Link>
                </p>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--muted-foreground)' }}>
                  Register your firm instead?{" "}
                  <Link href="/tenant-signup" className="transition-colors font-medium hover:underline focus:outline-none focus:ring-2 focus:ring-primary/30 rounded" style={{ color: 'var(--primary)' }}>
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