import { apiClient, documentProcessingClient, API_ENDPOINTS } from '@/shared/api/apiClient';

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

  // Translate uploaded document
  translateDocument: async (file: File, sourceLanguage: string, targetLanguage: string, options?: {
    preserveFormatting?: boolean;
  }): Promise<TranslationResponse> => {
    console.log('📤 Preparing document translation request:', {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      sourceLanguage,
      targetLanguage
    });

    const formData = new FormData();
    formData.append('document', file);
    formData.append('sourceLanguage', sourceLanguage);
    formData.append('targetLanguage', targetLanguage);
    if (options) {
      formData.append('options', JSON.stringify(options));
    }
    
    console.log('📦 FormData created, sending request to:', API_ENDPOINTS.TRANSLATION.TRANSLATE_DOCUMENT);
    const response = await documentProcessingClient.post(API_ENDPOINTS.TRANSLATION.TRANSLATE_DOCUMENT, formData);
    console.log('✅ Document translation response received:', response.data);
    return response.data;
  },

  // Translate extracted text (Step 2 of two-step translation)
  translateExtractedText: async (text: string, sourceLanguage: string, targetLanguage: string, fileName: string, options?: any): Promise<any> => {
    console.log('📝 Preparing to translate text:', {
      textLength: text.length,
      sourceLanguage,
      targetLanguage,
      fileName
    });
    
    const requestBody = {
      text,
      sourceLanguage,
      targetLanguage,
      fileName,
      options
    };
    
    console.log('📦 Request body created, sending translation request...');
    const response = await documentProcessingClient.post(API_ENDPOINTS.TRANSLATION.TRANSLATE_TEXT, requestBody);
    console.log('✅ Text translation response received:', response.data);
    return response.data;
  },
};

