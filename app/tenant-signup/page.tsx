"use client"

import type React from "react"
import { useState } from "react"
import { Eye, EyeOff, AlertCircle, Building2, MapPin, Mail, Lock } from "lucide-react"
import { useTenantSignup } from '@/features/auth'
import Link from 'next/link'

export default function TenantSignupPage() {
  const [firmName, setFirmName] = useState('')
  const [address, setAddress] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const tenantSignup = useTenantSignup()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!firmName.trim() || !email.trim() || !password.trim()) {
      return
    }
    try {
      await tenantSignup.mutateAsync({ 
        firmName: firmName.trim(), 
        email: email.trim(), 
        password,
        address: address.trim() || undefined
      })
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
                alt="Verion Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-2xl font-semibold mb-2" style={{ color: 'var(--foreground)' }}>Register Your Firm</h1>
            <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Create a tenant account for your organization</p>
          </div>

          {/* Tenant Signup Form */}
          <div className="rounded-lg shadow-lg border p-6" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="space-y-1 pb-4">
              <h2 className="text-xl text-center font-semibold" style={{ color: 'var(--foreground)' }}>Tenant Registration</h2>
              <p className="text-center text-sm" style={{ color: 'var(--muted-foreground)' }}>
                Set up your organization account
              </p>
            </div>

            {/* Error Message Display */}
            {tenantSignup.error && (
              <div className="mb-4 p-3 rounded-md border flex items-center space-x-2" style={{ 
                backgroundColor: 'rgba(239, 68, 68, 0.1)', 
                borderColor: 'rgba(239, 68, 68, 0.3)',
                color: 'rgb(239, 68, 68)'
              }}>
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span className="text-sm font-medium">
                  {tenantSignup.error?.response?.data?.message || tenantSignup.error?.message || 'Failed to register tenant. Please try again.'}
                </span>
              </div>
            )}

            <div>
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Firm Name */}
                <div className="space-y-2">
                  <label htmlFor="firmName" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    Firm Name *
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--muted-foreground)' }} />
                    <input
                      id="firmName"
                      type="text"
                      placeholder="Enter your firm name"
                      value={firmName}
                      onChange={(e) => setFirmName(e.target.value)}
                      className="w-full pl-10 pr-3 py-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all duration-200"
                      style={{ 
                        backgroundColor: 'var(--input)', 
                        borderColor: 'var(--border)', 
                        color: 'var(--foreground)'
                      }}
                      required
                    />
                  </div>
                </div>

                {/* Address (Optional) */}
                <div className="space-y-2">
                  <label htmlFor="address" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    Address (Optional)
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--muted-foreground)' }} />
                    <input
                      id="address"
                      type="text"
                      placeholder="Enter your firm address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full pl-10 pr-3 py-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all duration-200"
                      style={{ 
                        backgroundColor: 'var(--input)', 
                        borderColor: 'var(--border)', 
                        color: 'var(--foreground)'
                      }}
                    />
                  </div>
                </div>

                {/* Email */}
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--muted-foreground)' }} />
                    <input
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-3 py-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all duration-200"
                      style={{ 
                        backgroundColor: 'var(--input)', 
                        borderColor: 'var(--border)', 
                        color: 'var(--foreground)'
                      }}
                      required
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    Password *
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--muted-foreground)' }} />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all duration-200"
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
                  disabled={tenantSignup.isPending}
                  className="w-full disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold py-3 rounded-md shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]"
                  style={{ 
                    backgroundColor: 'hsl(var(--primary))', 
                    color: 'hsl(var(--primary-foreground))',
                  }}
                >
                  {tenantSignup.isPending ? 'Registering Firm...' : 'Register Firm'}
                </button>
              </form>

              <div className="mt-6 text-center space-y-2">
                <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                  Already have a tenant account?{" "}
                  <Link href="/login" className="transition-colors font-medium" style={{ color: 'var(--primary)' }}>
                    Sign in
                  </Link>
                </p>
                <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                  Need to create a user account?{" "}
                  <Link href="/signup" className="transition-colors font-medium" style={{ color: 'var(--primary)' }}>
                    User Signup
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

