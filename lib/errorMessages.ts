/**
 * User-friendly error messages for common issues
 */

export interface ErrorInfo {
  title: string;
  message: string;
  suggestion?: string;
  icon?: string;
}

export const getErrorMessage = (error: any): ErrorInfo => {
  const errorMessage = error?.message || error?.response?.data?.message || 'An unexpected error occurred';
  const errorCode = error?.response?.status;
  
  // File size errors
  if (errorMessage.includes('File size must be less than') || errorMessage.includes('too large')) {
    return {
      title: 'File Too Large',
      message: 'Your file is too big to process. Please choose a smaller file.',
      suggestion: 'Try compressing your PDF or splitting it into smaller parts. Maximum file size is 10MB.',
      icon: '📁'
    };
  }
  
  // Text extraction errors
  if (errorMessage.includes('Could not extract text') || errorMessage.includes('Text extraction failed')) {
    return {
      title: 'Cannot Read Document',
      message: 'We couldn\'t read the text from your document. It might be corrupted or in an unsupported format.',
      suggestion: 'Try saving your document as a PDF or Word document (.docx) and upload again.',
      icon: '📄'
    };
  }
  
  // OCR limitations
  if (errorMessage.includes('Unable to extract text from this PDF') || 
      errorMessage.includes('Document too large for OCR processing')) {
    return {
      title: 'Document Too Complex',
      message: 'This document is too complex or large for text extraction.',
      suggestion: 'Try using a simpler document or converting it to a text file first.',
      icon: '🔍'
    };
  }
  
  // Text too long errors
  if (errorMessage.includes('Text is too long') || errorMessage.includes('too long')) {
    return {
      title: 'Document Too Long',
      message: 'Your document contains too much text to process at once.',
      suggestion: 'Try splitting your document into smaller sections or use a shorter document.',
      icon: '📝'
    };
  }
  
  // Network/timeout errors
  if (errorMessage.includes('timeout') || errorMessage.includes('ECONNABORTED') || 
      errorMessage.includes('Network Error') || errorMessage.includes('socket hang up')) {
    return {
      title: 'Processing Taking Too Long',
      message: 'The document is taking longer than expected to process.',
      suggestion: 'Please try again with a smaller document or check your internet connection.',
      icon: '⏱️'
    };
  }
  
  // Authentication errors
  if (errorCode === 401 || errorMessage.includes('not authenticated') || errorMessage.includes('unauthorized')) {
    return {
      title: 'Login Required',
      message: 'You need to be logged in to use this feature.',
      suggestion: 'Please log in and try again.',
      icon: '🔐'
    };
  }
  
  // Server errors
  if (errorCode >= 500 || errorMessage.includes('Internal Server Error')) {
    return {
      title: 'Server Error',
      message: 'Something went wrong on our end. We\'re working to fix it.',
      suggestion: 'Please try again in a few minutes. If the problem persists, contact support.',
      icon: '⚠️'
    };
  }
  
  // Rate limiting
  if (errorCode === 429 || errorMessage.includes('rate limit') || errorMessage.includes('too many requests')) {
    return {
      title: 'Too Many Requests',
      message: 'You\'re making requests too quickly. Please slow down.',
      suggestion: 'Wait a moment before trying again.',
      icon: '🚦'
    };
  }
  
  // File format errors
  if (errorMessage.includes('Only PDF, DOC, DOCX, TXT, and RTF files are supported') || 
      errorMessage.includes('unsupported format')) {
    return {
      title: 'Unsupported File Type',
      message: 'This file format is not supported.',
      suggestion: 'Please upload a PDF, Word document (.doc/.docx), text file (.txt), CSV file (.csv), or RTF file.',
      icon: '📋'
    };
  }
  
  // Default error
  return {
    title: 'Something Went Wrong',
    message: 'We encountered an unexpected error while processing your request.',
    suggestion: 'Please try again. If the problem continues, contact support.',
    icon: '❌'
  };
};

// ErrorDisplay component will be defined in the pages that use it
