'use client';

import React from 'react';
import { useProcessingStats } from '@/features/dashboard';
import { Clock, FileText } from 'lucide-react';

export default function ProcessingProgressBar() {
  const { data: stats, isLoading, error } = useProcessingStats();

  if (isLoading) {
    return (
      <div className="bg-background/50 backdrop-blur-sm border border-border rounded-lg p-4 animate-pulse">
        <div className="h-4 bg-muted rounded w-1/3 mb-2"></div>
        <div className="h-2 bg-muted rounded"></div>
      </div>
    );
  }

  if (error || !stats) {
    return null; // Don't show anything if there's an error
  }

  const { pendingDocuments } = stats;

  // Don't show if no pending documents
  if (pendingDocuments === 0) {
    return null;
  }

  return (
    <div className="bg-background/50 backdrop-blur-sm border border-border rounded-lg p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-orange-500" />
          <h3 className="text-sm font-semibold text-foreground">Documents Pending Processing</h3>
        </div>
      </div>

      {/* Pending Count */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-lg bg-orange-500/10 flex items-center justify-center">
            <FileText className="w-5 h-5 text-orange-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground">{pendingDocuments}</div>
            <div className="text-xs text-muted-foreground">
              {pendingDocuments === 1 ? 'document' : 'documents'} in queue
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

