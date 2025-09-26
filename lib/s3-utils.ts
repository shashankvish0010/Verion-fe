/**
 * Utility functions for S3 operations
 */

/**
 * Extracts S3 key from various S3 URL formats
 * @param s3Url - The S3 URL to extract the key from
 * @returns The S3 key or null if extraction fails
 */
export const extractS3KeyFromUrl = (s3Url: string): string | null => {
  try {
    // Handle different S3 URL formats:
    // 1. https://bucket-name.s3.region.amazonaws.com/key
    // 2. https://s3.region.amazonaws.com/bucket-name/key
    // 3. https://bucket-name.s3.amazonaws.com/key
    // 4. https://s3.amazonaws.com/bucket-name/key
    
    const url = new URL(s3Url);
    const pathname = url.pathname;
    
    // Remove leading slash and return the key
    return pathname.startsWith('/') ? pathname.slice(1) : pathname;
  } catch (error) {
    console.error('Failed to extract S3 key from URL:', error);
    return null;
  }
};

/**
 * Validates if a URL is a valid S3 URL
 * @param url - The URL to validate
 * @returns True if it's a valid S3 URL
 */
export const isValidS3Url = (url: string): boolean => {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.hostname.includes('amazonaws.com') || 
           parsedUrl.hostname.includes('s3.') ||
           parsedUrl.hostname.includes('.s3.');
  } catch {
    return false;
  }
};

/**
 * Generates a filename from S3 key
 * @param s3Key - The S3 key
 * @param fallback - Fallback filename if extraction fails
 * @returns The extracted filename
 */
export const getFilenameFromS3Key = (s3Key: string, fallback = 'download'): string => {
  const filename = s3Key.split('/').pop();
  return filename || fallback;
};
