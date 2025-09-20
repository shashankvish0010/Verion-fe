import { apiClient, API_ENDPOINTS } from '@/shared/api/apiClient';

// Types and Interfaces
export interface TranslationRequest {
  text: string;
  sourceLanguage?: string;
  targetLanguage: string;
  options?: {
    preserveFormatting?: boolean;
    includeConfidence?: boolean;
    includeAlternatives?: boolean;
  };
}

export interface TranslationResponse {
  success: boolean;
  message: string;
  data: {
    originalText: string;
    translatedText: string;
    sourceLanguage: string;
    targetLanguage: string;
    confidence: number;
    processingTime: string;
    wordCount: number;
    characterCount: number;
    options: {
      preserveFormatting: boolean;
      includeConfidence: boolean;
      includeAlternatives: boolean;
    };
    error?: string;
  };
}

export interface LanguageDetectionResponse {
  success: boolean;
  message: string;
  data: {
    text: string;
    detection: {
      detectedLanguage: string;
      confidence: number;
      alternatives: Array<{
        language: string;
        confidence: number;
      }>;
    };
    processingTime: string;
    error?: string;
  };
}

export interface SupportedLanguage {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
}

export interface SupportedLanguagesResponse {
  success: boolean;
  data: {
    languages: SupportedLanguage[];
    totalCount: number;
    lastUpdated: string;
  };
}

export interface BatchTranslationRequest {
  texts: string[];
  sourceLanguage?: string;
  targetLanguage: string;
  options?: {
    preserveFormatting?: boolean;
  };
}

export interface BatchTranslationResponse {
  success: boolean;
  message: string;
  data: {
    translations: Array<{
      originalText: string;
      translatedText: string;
      confidence: number;
      processingTime: string;
      error?: string;
    }>;
    sourceLanguage: string;
    targetLanguage: string;
    totalTexts: number;
    totalProcessingTime: string;
    averageConfidence: number;
  };
}

// API Calls
export const translationCalls = {
  // Translate text
  translateText: async (request: TranslationRequest): Promise<TranslationResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.TRANSLATION.TRANSLATE, request);
    return response.data;
  },

  // Get supported languages
  getSupportedLanguages: async (): Promise<SupportedLanguagesResponse> => {
    const response = await apiClient.get(API_ENDPOINTS.TRANSLATION.LANGUAGES);
    return response.data;
  },

  // Detect language
  detectLanguage: async (text: string): Promise<LanguageDetectionResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.TRANSLATION.DETECT, { text });
    return response.data;
  },

  // Batch translate multiple texts
  batchTranslate: async (request: BatchTranslationRequest): Promise<BatchTranslationResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.TRANSLATION.BATCH, request);
    return response.data;
  },
};

