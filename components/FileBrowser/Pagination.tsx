import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
}

const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
}) => {
  // No need for page numbers generation since we're showing "Page X of Y"

  // Remove handlePageClick since we're not using numbered page links

  const handlePrevious = () => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    }
  };

  // Don't show pagination if there's only one page or no items
  if (totalPages <= 1 || totalItems === 0) {
    return null;
  }

  return (
    <div className="flex items-center justify-center gap-2 py-4 px-6 border-t border-border bg-background">
      {/* Previous Button */}
      <button
        onClick={handlePrevious}
        disabled={currentPage === 1}
        className={`
          flex items-center gap-1 px-3 py-2 text-sm rounded-md transition-colors
          ${currentPage === 1
            ? 'text-muted-foreground cursor-not-allowed opacity-50'
            : 'text-foreground hover:bg-muted'
          }
        `}
        aria-label="Previous page"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Previous</span>
      </button>

      {/* Page Info */}
      <div className="flex items-center px-4 py-2 text-sm text-muted-foreground">
        Page {currentPage} of {totalPages}
      </div>

      {/* Next Button */}
      <button
        onClick={handleNext}
        disabled={currentPage === totalPages}
        className={`
          flex items-center gap-1 px-3 py-2 text-sm rounded-md transition-colors
          ${currentPage === totalPages
            ? 'text-muted-foreground cursor-not-allowed opacity-50'
            : 'text-foreground hover:bg-muted'
          }
        `}
        aria-label="Next page"
      >
        <span>Next</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};

export default Pagination;

