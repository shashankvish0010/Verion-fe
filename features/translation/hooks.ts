import { useState, useCallback } from 'react';
import { 
  translationCalls, 
  TranslationResponse, 
  LanguageDetectionResponse, 
  SupportedLanguagesResponse,
  BatchTranslationResponse,
  SupportedLanguage 
} from './calls';

// Custom hooks for translation functionality
export const useTranslation = () => {
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationResult, setTranslationResult] = useState<TranslationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const translateText = useCallback(async (text: string, sourceLanguage: string | undefined, targetLanguage: string, options?: {
    preserveFormatting?: boolean;
    includeConfidence?: boolean;
    includeAlternatives?: boolean;
  }) => {
    setIsTranslating(true);
    setError(null);
    setTranslationResult(null);

    try {
      // Use translateExtractedText for chunked processing to avoid 30s timeout
      const result = await translationCalls.translateExtractedText(
        text,
        sourceLanguage || 'auto',
        targetLanguage,
        'Direct Text Input', // fileName for logging
        options
      );
      setTranslationResult(result);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Translation failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsTranslating(false);
    }
  }, []);

  const clearResult = useCallback(() => {
    setTranslationResult(null);
    setError(null);
  }, []);

  return {
    isTranslating,
    translationResult,
    error,
    translateText,
    clearResult,
  };
};

export const useLanguageDetection = () => {
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectionResult, setDetectionResult] = useState<LanguageDetectionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const detectLanguage = useCallback(async (text: string) => {
    setIsDetecting(true);
    setError(null);
    setDetectionResult(null);

    try {
      const result = await translationCalls.detectLanguage(text);
      setDetectionResult(result);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Language detection failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsDetecting(false);
    }
  }, []);

  const clearResult = useCallback(() => {
    setDetectionResult(null);
    setError(null);
  }, []);

  return {
    isDetecting,
    detectionResult,
    error,
    detectLanguage,
    clearResult,
  };
};

export const useSupportedLanguages = () => {
  const [languages, setLanguages] = useState<SupportedLanguage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLanguages = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await translationCalls.getSupportedLanguages();
      setLanguages(result.data.languages);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Failed to fetch languages';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    languages,
    isLoading,
    error,
    fetchLanguages,
  };
};

export const useBatchTranslation = () => {
  const [isTranslating, setIsTranslating] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchTranslationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const batchTranslate = useCallback(async (texts: string[], sourceLanguage: string | undefined, targetLanguage: string, options?: {
    preserveFormatting?: boolean;
  }) => {
    setIsTranslating(true);
    setError(null);
    setBatchResult(null);

    try {
      const result = await translationCalls.batchTranslate({
        texts,
        sourceLanguage,
        targetLanguage,
        options
      });
      setBatchResult(result);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Batch translation failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsTranslating(false);
    }
  }, []);

  const clearResult = useCallback(() => {
    setBatchResult(null);
    setError(null);
  }, []);

  return {
    isTranslating,
    batchResult,
    error,
    batchTranslate,
    clearResult,
  };
};

export const useDocumentTranslation = () => {
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationResult, setTranslationResult] = useState<TranslationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const translateDocument = useCallback(async (file: File, sourceLanguage: string, targetLanguage: string, options?: {
    preserveFormatting?: boolean;
  }) => {
    setIsTranslating(true);
    setError(null);
    setTranslationResult(null);

    try {
      const result = await translationCalls.translateDocument(file, sourceLanguage, targetLanguage, options);
      setTranslationResult(result);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Document translation failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsTranslating(false);
    }
  }, []);

  const clearResult = useCallback(() => {
    setTranslationResult(null);
    setError(null);
  }, []);

  return {
    isTranslating,
    translationResult,
    error,
    translateDocument,
    clearResult,
  };
};

// Hook to translate extracted text (Step 2 of two-step translation)
export const useTextTranslator = () => {
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationResult, setTranslationResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const translateText = useCallback(async (
    text: string, 
    sourceLanguage: string, 
    targetLanguage: string, 
    fileName: string, 
    options?: any
  ) => {
    setIsTranslating(true);
    setError(null);
    setTranslationResult(null);

    try {
      const result = await translationCalls.translateExtractedText(text, sourceLanguage, targetLanguage, fileName, options);
      setTranslationResult(result);
      return result;
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message || err?.message || 'Translation failed';
      setError(errorMessage);
      throw err;
    } finally {
      setIsTranslating(false);
    }
  }, []);

  const clearResult = useCallback(() => {
    setTranslationResult(null);
    setError(null);
  }, []);

  return {
    isTranslating,
    translationResult,
    error,
    translateText,
    clearResult,
  };
};

