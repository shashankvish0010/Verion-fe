'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { 
  Search, 
  Filter, 
  X, 
  Calendar, 
  FileType, 
  HardDrive,
  ChevronDown,
  Check
} from 'lucide-react';
import { SearchFilters } from '@/features/file-browser/types';

interface SearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSearch: (query: string, filters: SearchFilters) => void;
  filters: SearchFilters;
  onFiltersChange: (filters: SearchFilters) => void;
  loading: boolean;
}

const SearchAndFilters: React.FC<SearchAndFiltersProps> = ({
  searchQuery,
  onSearchChange,
  onSearch,
  filters,
  onFiltersChange,
  loading,
}) => {
  const [showFilters, setShowFilters] = useState(false);
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const [localFilters, setLocalFilters] = useState<SearchFilters>(filters);

  // Keep local query in sync when the external query changes (e.g., clearing search)
  useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  // Update local filters when props change
  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    onSearch(localQuery, localFilters);
  }, [localQuery, localFilters, onSearch]);

  const handleFilterChange = useCallback((key: keyof SearchFilters, value: any) => {
    const newFilters = { ...localFilters, [key]: value };
    setLocalFilters(newFilters);
    onFiltersChange(newFilters);
  }, [localFilters, onFiltersChange]);

  const clearFilters = useCallback(() => {
    const emptyFilters: SearchFilters = {};
    setLocalFilters(emptyFilters);
    onFiltersChange(emptyFilters);
  }, [onFiltersChange]);

  const clearSearch = useCallback(() => {
    setLocalQuery('');
    onSearchChange('');
  }, [onSearchChange]);

  const hasActiveFilters = Object.values(localFilters).some(value => 
    value !== undefined && value !== null && value !== ''
  );

  const fileTypes = [
    { value: 'application/pdf', label: 'PDF' },
    { value: 'application/msword', label: 'Word' },
    { value: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Word (DOCX)' },
    { value: 'application/vnd.ms-excel', label: 'Excel' },
    { value: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Excel (XLSX)' },
    { value: 'text/plain', label: 'Text' },
    { value: 'image/jpeg', label: 'JPEG' },
    { value: 'image/png', label: 'PNG' },
    { value: 'image/tiff', label: 'TIFF' },
  ];

  const sizeRanges = [
    { value: '0-1MB', label: '0 - 1 MB', min: 0, max: 1024 * 1024 },
    { value: '1-10MB', label: '1 - 10 MB', min: 1024 * 1024, max: 10 * 1024 * 1024 },
    { value: '10-100MB', label: '10 - 100 MB', min: 10 * 1024 * 1024, max: 100 * 1024 * 1024 },
    { value: '100MB+', label: '100+ MB', min: 100 * 1024 * 1024, max: Infinity },
  ];

  return (
    <div className="flex items-center space-x-4">
      {/* Search Bar */}
      <form onSubmit={handleSearch} className="flex items-center space-x-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search files..."
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            className="w-80 pl-10 pr-10 py-2 border border-border rounded-lg bg-background text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />
          {localQuery && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
        >
          <Search className="w-4 h-4" />
          <span className="text-sm font-medium">Search</span>
        </button>
      </form>

      {/* Filter Toggle */}
      <div className="relative">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`
              flex items-center space-x-2 px-3 py-2 rounded-lg border transition-colors
              ${showFilters || hasActiveFilters
                ? 'bg-primary/10 border-primary/20 text-primary'
                : 'bg-background border-border text-muted-foreground hover:bg-muted'
              }
            `}
          >
            <Filter className="w-4 h-4" />
            <span className="text-sm font-medium">Filters</span>
            {hasActiveFilters && (
              <span className="bg-primary/20 text-primary text-xs px-2 py-0.5 rounded-full">
                {Object.values(localFilters).filter(v => v !== undefined && v !== null && v !== '').length}
              </span>
            )}
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-sm text-muted-foreground hover:text-foreground px-2 py-1 rounded hover:bg-muted"
            >
              Clear all
            </button>
          )}
        </div>

        {/* Filter Panel - Popover */}
        {showFilters && (
          <div className="absolute top-full right-0 mt-2 bg-background border border-border rounded-lg p-4 space-y-4 shadow-lg z-50 min-w-96">
          {/* File Type Filter */}
          <div>
            <label className="flex items-center space-x-2 text-sm font-medium text-foreground mb-2">
              <FileType className="w-4 h-4" />
              <span>File Type</span>
            </label>
            <select
              value={localFilters.contentType || ''}
              onChange={(e) => handleFilterChange('contentType', e.target.value || undefined)}
              className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">All file types</option>
              {fileTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range Filter */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="flex items-center space-x-2 text-sm font-medium text-foreground mb-2">
                <Calendar className="w-4 h-4" />
                <span>From Date</span>
              </label>
              <input
                type="date"
                value={localFilters.dateFrom ? localFilters.dateFrom.toISOString().split('T')[0] : ''}
                onChange={(e) => handleFilterChange('dateFrom', e.target.value ? new Date(e.target.value) : undefined)}
                className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="flex items-center space-x-2 text-sm font-medium text-foreground mb-2">
                <Calendar className="w-4 h-4" />
                <span>To Date</span>
              </label>
              <input
                type="date"
                value={localFilters.dateTo ? localFilters.dateTo.toISOString().split('T')[0] : ''}
                onChange={(e) => handleFilterChange('dateTo', e.target.value ? new Date(e.target.value) : undefined)}
                className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {/* File Size Filter */}
          <div>
            <label className="flex items-center space-x-2 text-sm font-medium text-foreground mb-2">
              <HardDrive className="w-4 h-4" />
              <span>File Size</span>
            </label>
            <div className="space-y-2">
              {sizeRanges.map((range) => (
                <label key={range.value} className="flex items-center space-x-2">
                  <input
                    type="radio"
                    name="sizeRange"
                    value={range.value}
                    checked={
                      localFilters.sizeMin === range.min && 
                      localFilters.sizeMax === range.max
                    }
                    onChange={() => {
                      handleFilterChange('sizeMin', range.min);
                      handleFilterChange('sizeMax', range.max === Infinity ? undefined : range.max);
                    }}
                    className="w-4 h-4 text-primary border-border focus:ring-primary"
                  />
                  <span className="text-sm text-foreground">{range.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Custom Size Range */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Min Size (MB)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={localFilters.sizeMin ? localFilters.sizeMin / (1024 * 1024) : ''}
                onChange={(e) => handleFilterChange('sizeMin', e.target.value ? parseFloat(e.target.value) * 1024 * 1024 : undefined)}
                className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Max Size (MB)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={localFilters.sizeMax ? localFilters.sizeMax / (1024 * 1024) : ''}
                onChange={(e) => handleFilterChange('sizeMax', e.target.value ? parseFloat(e.target.value) * 1024 * 1024 : undefined)}
                className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="No limit"
              />
            </div>
          </div>

          {/* Apply Button */}
          <div className="flex justify-end space-x-2 pt-4 border-t border-border">
            <button
              onClick={() => setShowFilters(false)}
              className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onSearch(localQuery, localFilters);
                setShowFilters(false);
              }}
              disabled={loading}
              className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Searching...' : 'Apply Filters'}
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};

export default SearchAndFilters;
