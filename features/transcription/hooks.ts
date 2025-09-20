import { useState, useCallback } from 'react';
import { transcriptionCalls, TranscriptionResponse, TranscriptionStatusResponse } from './calls';

// Custom hooks for transcription functionality
export const useTranscription = () => {
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcriptionResult, setTranscriptionResult] = useState<TranscriptionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const transcribeAudio = useCallback(async (audioFile: File, options?: {
    language?: string;
    model?: string;
  }) => {
    setIsTranscribing(true);
    setError(null);
    setTranscriptionResult(null);

    try {
      const result = await transcriptionCalls.transcribeAudio(audioFile, options);
      setTranscriptionResult(result);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Transcription failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsTranscribing(false);
    }
  }, []);

  const transcribeVideo = useCallback(async (videoFile: File, options?: {
    language?: string;
    model?: string;
  }) => {
    setIsTranscribing(true);
    setError(null);
    setTranscriptionResult(null);

    try {
      const result = await transcriptionCalls.transcribeVideo(videoFile, options);
      setTranscriptionResult(result);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Transcription failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsTranscribing(false);
    }
  }, []);

  const clearResult = useCallback(() => {
    setTranscriptionResult(null);
    setError(null);
  }, []);

  return {
    isTranscribing,
    transcriptionResult,
    error,
    transcribeAudio,
    transcribeVideo,
    clearResult,
  };
};

export const useTranscriptionStatus = () => {
  const [status, setStatus] = useState<TranscriptionStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkStatus = useCallback(async (jobId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await transcriptionCalls.getTranscriptionStatus(jobId);
      setStatus(result);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Failed to check status';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearStatus = useCallback(() => {
    setStatus(null);
    setError(null);
  }, []);

  return {
    status,
    isLoading,
    error,
    checkStatus,
    clearStatus,
  };
};

