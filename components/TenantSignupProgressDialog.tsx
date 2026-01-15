'use client';

import React from 'react';
import { 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Building2, 
  Database, 
  UserCog, 
  Sparkles,
  Check
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export type TenantSignupStatus = 'queued' | 'processing' | 'completed' | 'failed';

interface TenantSignupProgressDialogProps {
  isOpen: boolean;
  status: TenantSignupStatus;
  progress: number;
  message: string;
  error?: string;
  onClose?: () => void;
}

interface Step {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  threshold: number;
}

const STEPS: Step[] = [
  { id: 'tenant', label: 'Creating tenant account', icon: Building2, threshold: 25 },
  { id: 'indexes', label: 'Setting up search indexes', icon: Database, threshold: 50 },
  { id: 'admin', label: 'Configuring admin user', icon: UserCog, threshold: 75 },
  { id: 'finalize', label: 'Finalizing setup', icon: Sparkles, threshold: 100 },
];

/**
 * Production-grade SaaS-style progress dialog for tenant signup
 * Features smooth animations, professional design, and clear status indicators
 */
export const TenantSignupProgressDialog: React.FC<TenantSignupProgressDialogProps> = ({
  isOpen,
  status,
  progress,
  message,
  error,
  onClose,
}) => {
  const isCompleted = status === 'completed';
  const isFailed = status === 'failed';
  const isProcessing = status === 'processing' || status === 'queued';

  // Get status configuration
  const getStatusConfig = () => {
    if (isCompleted) {
      return {
        icon: CheckCircle2,
        iconColor: 'text-emerald-500',
        iconBg: 'bg-emerald-50 dark:bg-emerald-950/20',
        title: 'Registration Complete',
        description: 'Your tenant account has been successfully created',
        progressColor: 'from-emerald-500 to-emerald-600',
        borderColor: 'border-emerald-200 dark:border-emerald-800',
      };
    }
    if (isFailed) {
      return {
        icon: AlertCircle,
        iconColor: 'text-red-500',
        iconBg: 'bg-red-50 dark:bg-red-950/20',
        title: 'Registration Failed',
        description: 'We encountered an issue setting up your account',
        progressColor: 'from-red-500 to-red-600',
        borderColor: 'border-red-200 dark:border-red-800',
      };
    }
    return {
      icon: Loader2,
      iconColor: 'text-blue-500',
      iconBg: 'bg-blue-50 dark:bg-blue-950/20',
      title: 'Setting Up Your Account',
      description: 'This will only take a few moments',
      progressColor: 'from-blue-500 via-blue-600 to-blue-500',
      borderColor: 'border-blue-200 dark:border-blue-800',
    };
  };

  const statusConfig = getStatusConfig();
  const StatusIcon = statusConfig.icon;

  return (
    <Dialog open={isOpen} onOpenChange={!isProcessing ? onClose : undefined}>
      <DialogContent className="sm:max-w-[540px] p-0 gap-0 overflow-hidden">
        {/* Header Section */}
        <div className={`px-6 py-5 border-b ${statusConfig.borderColor} ${statusConfig.iconBg} transition-colors duration-300`}>
          <DialogHeader className="space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-4 flex-1">
                <div className={`flex-shrink-0 p-3 rounded-xl ${statusConfig.iconBg} border ${statusConfig.borderColor} transition-all duration-300`}>
                  <StatusIcon
                    className={`w-6 h-6 ${statusConfig.iconColor} ${
                      isProcessing ? 'animate-spin' : ''
                    } transition-all duration-300`}
                  />
                </div>
                <div className="flex-1 min-w-0 pt-1">
                  <DialogTitle className="text-xl font-semibold text-foreground mb-1.5">
                    {statusConfig.title}
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
                    {statusConfig.description}
                  </DialogDescription>
                </div>
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* Content Section */}
        <div className="px-6 py-6 space-y-6 bg-background">
          {/* Progress Bar */}
          {isProcessing && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Progress</span>
                <span className="text-sm font-semibold text-foreground tabular-nums">
                  {Math.round(progress)}%
                </span>
              </div>
              <div className="relative w-full h-3 bg-muted rounded-full overflow-hidden">
                <div
                  style={{ width: `${progress}%` }}
                  className={`absolute inset-y-0 left-0 rounded-full bg-gradient-to-r ${statusConfig.progressColor} transition-all duration-500 ease-out shadow-sm`}
                >
                  <div className="absolute inset-0 bg-white/20 animate-pulse" />
                </div>
              </div>
            </div>
          )}

          {/* Status Message */}
          <div className="space-y-2">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50 border border-border">
              <div className="flex-shrink-0 mt-0.5">
                {isProcessing ? (
                  <Loader2 className="w-4 h-4 text-primary animate-spin" />
                ) : isCompleted ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-500" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground leading-relaxed">
                  {message}
                </p>
                {error && (
                  <div className="mt-3 p-3 rounded-md bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
                    <p className="text-sm text-red-700 dark:text-red-400 font-medium">
                      {error}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Step Indicators */}
          {isProcessing && (
            <div className="space-y-3 pt-2">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                Setup Steps
              </div>
              {STEPS.map((step, index) => {
                const StepIcon = step.icon;
                const isActive = progress >= step.threshold;
                const isCurrent = progress >= step.threshold - 10 && progress < step.threshold + 10;
                
                return (
                  <div
                    key={step.id}
                    className={`flex items-center gap-4 p-3 rounded-lg transition-all duration-300 ${
                      isActive
                        ? 'bg-primary/5 border border-primary/20'
                        : 'bg-muted/30 border border-transparent'
                    }`}
                  >
                    <div className="flex-shrink-0">
                      {isActive ? (
                        <div className="p-2 rounded-lg bg-primary/10">
                          <Check className="w-4 h-4 text-primary" />
                        </div>
                      ) : (
                        <div className={`p-2 rounded-lg ${
                          isCurrent ? 'bg-primary/5' : 'bg-muted'
                        }`}>
                          <StepIcon className={`w-4 h-4 ${
                            isCurrent ? 'text-primary' : 'text-muted-foreground'
                          }`} />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium transition-colors duration-300 ${
                          isActive
                            ? 'text-foreground'
                            : isCurrent
                            ? 'text-foreground/70'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {step.label}
                      </p>
                    </div>
                    {isCurrent && (
                      <div className="flex-shrink-0">
                        <Loader2 className="w-4 h-4 text-primary animate-spin" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Success State */}
          {isCompleted && (
            <div className="pt-4">
              <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-emerald-900 dark:text-emerald-100 mb-1">
                      All set! Your account is ready to use.
                    </p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      You'll be redirected to your dashboard shortly.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {!isProcessing && (
          <div className="px-6 py-4 border-t border-border bg-muted/30">
            <div className="flex justify-end">
              {isFailed ? (
                <Button
                  variant="default"
                  onClick={onClose}
                  className="min-w-[100px]"
                >
                  Close
                </Button>
              ) : (
                <Button
                  variant="default"
                  onClick={onClose}
                  className="min-w-[100px] bg-primary hover:bg-primary/90"
                >
                  Continue
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TenantSignupProgressDialog;
