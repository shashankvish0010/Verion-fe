declare module 'mark.js' {
    interface MarkOptions {
      element?: string;
      className?: string;
      separateWordSearch?: boolean;
      accuracy?: {
        value: 'partially' | 'exactly' | 'complementary';
        limiters?: string[];
      };
      acrossElements?: boolean;
      done?: () => void;
    }
  
    class Mark {
      constructor(context: HTMLElement);
      mark(searchTerms: string | string[], options?: MarkOptions): void;
      unmark(options?: { element?: string; className?: string }): void;
    }
  
    export = Mark;
  }