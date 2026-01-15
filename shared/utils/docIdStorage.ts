/**
 * Utility to manage docId mappings in localStorage
 * Stores objectKey -> docId mappings for files that are being processed
 */

const STORAGE_KEY = 'fileDocIdMappings';

export interface DocIdMapping {
  objectKey: string;
  docId: string;
  uploadedAt: number; // timestamp for cleanup
}

/**
 * Get all stored docId mappings
 */
export function getDocIdMappings(): Record<string, DocIdMapping> {
  if (typeof window === 'undefined') return {};
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return {};
    
    const mappings = JSON.parse(stored);
    // Clean up old entries (older than 24 hours)
    const now = Date.now();
    const validMappings: Record<string, DocIdMapping> = {};
    
    Object.entries(mappings).forEach(([objectKey, mapping]: [string, any]) => {
      if (mapping.uploadedAt && (now - mapping.uploadedAt) < 24 * 60 * 60 * 1000) {
        validMappings[objectKey] = mapping;
      }
    });
    
    // Update storage if we cleaned up entries
    if (Object.keys(validMappings).length !== Object.keys(mappings).length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(validMappings));
    }
    
    return validMappings;
  } catch (error) {
    console.error('Failed to read docId mappings:', error);
    return {};
  }
}

/**
 * Store a docId mapping for an objectKey
 */
export function storeDocIdMapping(objectKey: string, docId: string): void {
  if (typeof window === 'undefined') return;
  
  try {
    const mappings = getDocIdMappings();
    mappings[objectKey] = {
      objectKey,
      docId,
      uploadedAt: Date.now(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mappings));
  } catch (error) {
    console.error('Failed to store docId mapping:', error);
  }
}

/**
 * Remove a docId mapping (when processing completes)
 */
export function removeDocIdMapping(objectKey: string): void {
  if (typeof window === 'undefined') return;
  
  try {
    const mappings = getDocIdMappings();
    delete mappings[objectKey];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mappings));
  } catch (error) {
    console.error('Failed to remove docId mapping:', error);
  }
}

/**
 * Get docId for a specific objectKey
 */
export function getDocIdForObjectKey(objectKey: string): string | null {
  const mappings = getDocIdMappings();
  return mappings[objectKey]?.docId || null;
}

/**
 * Clear all docId mappings (for testing/cleanup)
 */
export function clearAllDocIdMappings(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}
