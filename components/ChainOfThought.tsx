'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { ChainOfThoughtProgress, MasterAnalysisSummary } from '@/features/ai-chat/calls';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';

interface ChainOfThoughtProps {
  progress: number | ChainOfThoughtProgress | undefined;
  status?: 'waiting' | 'active' | 'completed' | 'failed';
}

/**
 * Type guard to check if progress is structured (new format)
 */
function isStructuredProgress(
  progress: number | ChainOfThoughtProgress | undefined
): progress is ChainOfThoughtProgress {
  if (!progress || typeof progress === 'number') {
    return false;
  }
  
  // Check if it's an object with required fields
  const isObject = typeof progress === 'object' && progress !== null;
  const hasRequiredFields = 
    'percentage' in progress &&
    'step' in progress &&
    'message' in progress;
  
  return isObject && hasRequiredFields;
}

/**
 * ChainOfThought Component - ChatGPT Thinking Mode Style
 * 
 * Displays chain-of-thoughts directly in the chat flow (not in a box)
 * Uses color intensity to create visual hierarchy
 */
export const ChainOfThought: React.FC<ChainOfThoughtProps> = React.memo(({ progress, status }) => {
  // Track history of progress updates
  const [history, setHistory] = useState<ChainOfThoughtProgress[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // Memoize structured progress check
  const structuredProgress = useMemo(() => {
    if (!progress) return null;
    const parsed = isStructuredProgress(progress) ? progress : null;
    
    // Debug logging for master analysis
    if (parsed && parsed.metadata?.masterAnalysis && process.env.NODE_ENV === 'development') {
      console.log('[ChainOfThought] Master analysis detected:', {
        step: parsed.step,
        iteration: parsed.metadata.iteration,
        hasAnalysis: !!parsed.metadata.masterAnalysis,
        confidence: parsed.metadata.masterAnalysis.confidence,
        completeness: parsed.metadata.masterAnalysis.completeness,
        hasReasoning: !!parsed.metadata.masterAnalysis.reasoning
      });
    }
    
    return parsed;
  }, [progress]);

  // Memoize percentage value
  const percentage = useMemo(() => {
    if (!progress) return 0;
    return isStructuredProgress(progress) ? progress : progress;
  }, [progress]);

  // Update history when progress changes
  useEffect(() => {
    if (structuredProgress) {
      setHistory(prev => {
        // Check if this step already exists (same step name)
        const existingIndex = prev.findIndex(h => h.step === structuredProgress.step);
        if (existingIndex >= 0) {
          // Update existing entry
          const updated = [...prev];
          updated[existingIndex] = structuredProgress;
          return updated;
        } else {
          // Add new entry
          return [...prev, structuredProgress];
        }
      });
    }
  }, [structuredProgress]);

  // If no progress, don't render
  if (!progress) {
    return null;
  }

  // Legacy format: just show simple progress
  if (!structuredProgress) {
    return (
      <div className="flex items-center gap-2">
        <div className="text-sm font-medium text-foreground">
          Processing... {typeof progress === 'number' ? progress : 0}%
        </div>
        <div className="flex-1 max-w-xs bg-muted/30 rounded-full h-1.5 ml-2">
          <div
            className="bg-primary/40 h-1.5 rounded-full transition-all duration-500"
            style={{ width: `${typeof progress === 'number' ? progress : 0}%` }}
          />
        </div>
      </div>
    );
  }

  // New structured format: ChatGPT thinking mode style
  return (
    <div className="w-full space-y-3">
      {/* Current step - Aligned with avatar */}
      <div className="space-y-2.5">
        {/* Main message - High intensity, aligned with K avatar center */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-3.5 h-3.5 text-primary/70 animate-pulse flex-shrink-0 mt-0.5" />
            <div className="text-sm font-medium text-foreground leading-tight">
              {structuredProgress.message}
            </div>
          </div>
          {structuredProgress.details && (
            <div className="text-xs text-muted-foreground/75 leading-relaxed pl-6">
              {structuredProgress.details}
            </div>
          )}
        </div>

        {/* Metadata: Documents retrieved - Medium intensity */}
        {structuredProgress.metadata?.documentsRetrieved !== undefined && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground/70 pl-6">
            <span className="text-primary/60">📄</span>
            <span>
              {structuredProgress.metadata.documentsRetrieved} document
              {structuredProgress.metadata.documentsRetrieved !== 1 ? 's' : ''} retrieved
              {structuredProgress.metadata.chunksProcessed !== undefined && (
                <> • {structuredProgress.metadata.chunksProcessed} segments</>
              )}
            </span>
          </div>
        )}

        {/* Master Analysis - High intensity with subtle background - Always show when available */}
        {structuredProgress.metadata?.masterAnalysis && (
          <div className="pl-6 mt-2">
            <MasterAnalysisDisplay
              analysis={structuredProgress.metadata.masterAnalysis}
              iteration={structuredProgress.metadata.iteration}
            />
          </div>
        )}

        {/* Progress bar - Subtle */}
        <div className="w-full bg-muted/20 rounded-full h-1.5 overflow-hidden">
          <div
            className="bg-primary/50 h-1.5 rounded-full transition-all duration-500 ease-out relative overflow-hidden"
            style={{ width: `${structuredProgress.percentage}%` }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" />
          </div>
        </div>

        {/* Percentage - Low intensity */}
        <div className="text-[10px] text-muted-foreground/50 pl-6">
          {structuredProgress.percentage}% complete
        </div>
      </div>

      {/* History section - Collapsible, lower intensity */}
      {history.length > 1 && (
        <div className="pl-6 border-l border-muted/30 ml-2 space-y-2">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="w-full flex items-center justify-between text-xs text-muted-foreground/60 hover:text-muted-foreground/80 transition-colors py-1.5"
          >
            <span className="flex items-center gap-1.5">
              <span>Previous steps</span>
              <span className="text-[10px] bg-muted/30 px-1.5 py-0.5 rounded">
                {history.length - 1}
              </span>
            </span>
            {showHistory ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
          {showHistory && (
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {history.slice(0, -1).reverse().map((item, index) => (
                <div
                  key={`${item.step}-${index}`}
                  className="space-y-1.5 pb-2 border-b border-muted/20 last:border-0"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-primary/30 rounded-full" />
                    <span className="text-xs font-medium text-foreground/70">{item.message}</span>
                    <span className="text-[10px] text-muted-foreground/50">{item.percentage}%</span>
                  </div>
                  {item.details && (
                    <div className="pl-3.5 text-[11px] text-muted-foreground/60">{item.details}</div>
                  )}
                  {item.metadata?.documentsRetrieved !== undefined && (
                    <div className="pl-3.5 text-[11px] text-muted-foreground/60">
                      📄 {item.metadata.documentsRetrieved} document
                      {item.metadata.documentsRetrieved !== 1 ? 's' : ''}
                    </div>
                  )}
                  {item.metadata?.masterAnalysis && (
                    <div className="pl-3.5 mt-1">
                      <MasterAnalysisDisplay
                        analysis={item.metadata.masterAnalysis}
                        iteration={item.metadata.iteration}
                        compact
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

ChainOfThought.displayName = 'ChainOfThought';

/**
 * Master Analysis Display Component
 * Uses color intensity to make it stand out while blending with the flow
 */
const MasterAnalysisDisplay: React.FC<{
  analysis: MasterAnalysisSummary;
  iteration?: number;
  compact?: boolean;
}> = React.memo(({ analysis, iteration, compact = false }) => {
  const [expanded, setExpanded] = useState(!compact);

  // Debug log to verify analysis is received
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.log('[MasterAnalysisDisplay] Rendering with:', {
        iteration,
        confidence: analysis.confidence,
        completeness: analysis.completeness,
        hasReasoning: !!analysis.reasoning,
        reasoningLength: analysis.reasoning?.length || 0
      });
    }
  }, [analysis, iteration]);

  return (
    <div className={`${compact ? 'mt-1' : 'mt-2'} bg-primary/10 dark:bg-primary/12 rounded-lg border-2 border-primary/30 dark:border-primary/35 p-3 shadow-md`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between text-xs font-bold text-primary dark:text-primary mb-2 hover:opacity-90 transition-opacity"
      >
        <span className="flex items-center gap-2">
          <span className="text-lg">👑</span>
          <span>Document Analysis{iteration !== undefined ? ` ${iteration}` : ''}</span>
        </span>
        <span className="text-[10px] text-muted-foreground/70">{expanded ? '▼' : '▶'}</span>
      </button>
      {expanded && (
        <div className="text-xs text-foreground space-y-2 mt-2">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-primary/80">Confidence:</span>
            <span className="text-foreground font-medium">{(analysis.confidence * 100).toFixed(0)}%</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-primary/80">Status:</span>
            <span className={analysis.completeness ? 'text-primary font-medium' : 'text-muted-foreground/80'}>
              {analysis.completeness ? '✓ Complete' : '⏳ In Progress'}
            </span>
          </div>
          {analysis.reasoning && (
            <div className="mt-3 pt-2 border-t border-primary/15">
              <div className="text-[11px] font-semibold text-primary/70 mb-1.5">Reasoning Preview:</div>
              <div className="text-[11px] text-foreground/80 leading-relaxed italic bg-muted/30 p-2 rounded">
                {analysis.reasoning}
              </div>
            </div>
          )}
          {analysis.gaps && analysis.gaps.length > 0 && (
            <div className="mt-2">
              <span className="font-semibold text-primary/70 text-[11px]">Gaps:</span>
              <span className="text-foreground/70 text-[11px] ml-1.5">
                {analysis.gaps.slice(0, 3).join(', ')}
                {analysis.gaps.length > 3 && ` +${analysis.gaps.length - 3} more`}
              </span>
            </div>
          )}
          {analysis.issues && analysis.issues.length > 0 && (
            <div className="mt-2">
              <span className="font-semibold text-primary/70 text-[11px]">Issues:</span>
              <span className="text-foreground/70 text-[11px] ml-1.5">
                {analysis.issues.slice(0, 2).join(', ')}
                {analysis.issues.length > 2 && ` +${analysis.issues.length - 2} more`}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

MasterAnalysisDisplay.displayName = 'MasterAnalysisDisplay';
