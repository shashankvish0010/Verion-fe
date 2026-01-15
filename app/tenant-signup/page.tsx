"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Eye, EyeOff, AlertCircle, Building2, MapPin, Mail, Lock, Package, ChevronDown } from "lucide-react"
import { useTenantSignup, useTenantSignupStatus } from '@/features/auth'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import TenantSignupProgressDialog from '@/components/TenantSignupProgressDialog'
import toast from 'react-hot-toast'

export default function TenantSignupPage() {
  const [firmName, setFirmName] = useState('')
  const [address, setAddress] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [size, setSize] = useState<'small' | 'medium' | 'large'>('medium')
  const [showPassword, setShowPassword] = useState(false)
  const [jobId, setJobId] = useState<string | null>(null)
  const [showProgressDialog, setShowProgressDialog] = useState(false)
  
  const router = useRouter()
  const queryClient = useQueryClient()
  const tenantSignup = useTenantSignup()
  
  // Poll for status when jobId is available
  const { data: statusData, error: statusError } = useTenantSignupStatus(
    jobId,
    !!jobId && showProgressDialog
  )

  // Handle status updates
  useEffect(() => {
    if (statusData?.data) {
      const { status, result, error } = statusData.data

      if (status === 'completed' && result) {
        // Store token and tenant data
        if (typeof window !== 'undefined') {
          localStorage.setItem('token', result.token)
          localStorage.setItem('user', JSON.stringify(result.user))
          localStorage.setItem('tenant', JSON.stringify(result.tenant))
        }

        // Update auth state
        queryClient.invalidateQueries({ queryKey: ['auth'] })

        // Show success and redirect
        toast.success('Tenant registered successfully!')
        setTimeout(() => {
          setShowProgressDialog(false)
          router.push('/dashboard')
        }, 1500)
      } else if (status === 'failed') {
        toast.error(error || 'Tenant registration failed. Please try again.')
        // Keep dialog open to show error
      }
    }
  }, [statusData, queryClient, router])

  // Handle status polling errors
  useEffect(() => {
    if (statusError) {
      toast.error('Failed to check registration status. Please refresh the page.')
    }
  }, [statusError])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!firmName.trim() || !email.trim() || !password.trim()) {
      return
    }
    try {
      const response = await tenantSignup.mutateAsync({ 
        firmName: firmName.trim(), 
        email: email.trim(), 
        password,
        address: address.trim() || undefined,
        size: size
      })
      
      // Get jobId from response and start polling
      if (response?.data?.jobId) {
        setJobId(response.data.jobId)
        setShowProgressDialog(true)
      } else {
        toast.error('Failed to start registration. Please try again.')
      }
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
            <h1 className="text-xl sm:text-2xl font-semibold mb-2" style={{ color: 'var(--foreground)' }}>Register Your Firm</h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--muted-foreground)' }}>Create a tenant account for your organization</p>
          </div>

          {/* Tenant Signup Form */}
          <div className="rounded-lg shadow-lg border p-5 sm:p-6" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="space-y-1 pb-4 sm:pb-6">
              <h2 className="text-lg sm:text-xl text-center font-semibold" style={{ color: 'var(--foreground)' }}>Tenant Registration</h2>
              <p className="text-center text-xs sm:text-sm" style={{ color: 'var(--muted-foreground)' }}>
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
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
                {/* Firm Name */}
                <div className="space-y-2">
                  <label htmlFor="firmName" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    Firm Name *
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: 'var(--muted-foreground)' }} />
                    <input
                      id="firmName"
                      type="text"
                      placeholder="Enter your firm name"
                      value={firmName}
                      onChange={(e) => setFirmName(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 text-sm sm:text-base"
                      style={{ 
                        backgroundColor: 'var(--input)', 
                        borderColor: 'var(--border)', 
                        color: 'var(--foreground)'
                      }}
                      required
                      autoComplete="organization"
                      aria-required="true"
                    />
                  </div>
                </div>

                {/* Address (Optional) */}
                <div className="space-y-2">
                  <label htmlFor="address" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    Address (Optional)
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: 'var(--muted-foreground)' }} />
                    <input
                      id="address"
                      type="text"
                      placeholder="Enter your firm address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 text-sm sm:text-base"
                      style={{ 
                        backgroundColor: 'var(--input)', 
                        borderColor: 'var(--border)', 
                        color: 'var(--foreground)'
                      }}
                      autoComplete="street-address"
                    />
                  </div>
                </div>

                {/* Size Dropdown */}
                <div className="space-y-2">
                  <label htmlFor="size" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    Firm Size *
                  </label>
                  <div className="relative">
                    <Package className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: 'var(--muted-foreground)' }} />
                    <select
                      id="size"
                      value={size}
                      onChange={(e) => setSize(e.target.value as 'small' | 'medium' | 'large')}
                      className="w-full pl-10 pr-10 py-2.5 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 appearance-none cursor-pointer text-sm sm:text-base"
                      style={{ 
                        backgroundColor: 'var(--input)', 
                        borderColor: 'var(--border)', 
                        color: 'var(--foreground)'
                      }}
                      required
                      aria-required="true"
                    >
                      <option value="small">Small (1-10 employees)</option>
                      <option value="medium">Medium (11-50 employees)</option>
                      <option value="large">Large (50+ employees)</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: 'var(--muted-foreground)' }} />
                  </div>
                </div>

                {/* Email */}
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: 'var(--muted-foreground)' }} />
                    <input
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 text-sm sm:text-base"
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
                </div>

                {/* Password */}
                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium block" style={{ color: 'var(--foreground)' }}>
                    Password *
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: 'var(--muted-foreground)' }} />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2.5 rounded-md border focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all duration-200 text-sm sm:text-base"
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
                  disabled={tenantSignup.isPending}
                  className="w-full disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold py-3 rounded-md shadow-lg hover:shadow-xl hover:scale-[1.01] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm sm:text-base"
                  style={{ 
                    backgroundColor: 'hsl(var(--primary))', 
                    color: 'hsl(var(--primary-foreground))',
                  }}
                >
                  {tenantSignup.isPending ? 'Registering Firm...' : 'Register Firm'}
                </button>
              </form>

              <div className="mt-6 text-center space-y-2 sm:space-y-3">
                <p className="text-xs sm:text-sm" style={{ color: 'var(--muted-foreground)' }}>
                  Already have a tenant account?{" "}
                  <Link href="/login" className="transition-colors font-medium hover:underline focus:outline-none focus:ring-2 focus:ring-primary/30 rounded" style={{ color: 'var(--primary)' }}>
                    Sign in
                  </Link>
                </p>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--muted-foreground)' }}>
                  Need to create a user account?{" "}
                  <Link href="/signup" className="transition-colors font-medium hover:underline focus:outline-none focus:ring-2 focus:ring-primary/30 rounded" style={{ color: 'var(--primary)' }}>
                    User Signup
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Dialog */}
      <TenantSignupProgressDialog
        isOpen={showProgressDialog}
        status={statusData?.data?.status || 'queued'}
        progress={statusData?.data?.progress || 0}
        message={statusData?.data?.message || 'Initializing registration...'}
        error={statusData?.data?.error}
        onClose={() => {
          // Only allow closing if not processing
          if (statusData?.data?.status !== 'processing' && statusData?.data?.status !== 'queued') {
            setShowProgressDialog(false)
            setJobId(null)
          }
        }}
      />
    </div>
  )
}

