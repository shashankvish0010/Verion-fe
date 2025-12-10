'use client';

import React, { useState, useCallback } from 'react';
import { ChevronRight, ChevronDown, Folder, FolderOpen, Loader2 } from 'lucide-react';
import { FolderStructure } from '@/features/file-browser/types';

interface FileBrowserTreeProps {
  folders: FolderStructure[];
  expandedFolders: Set<string>;
  onFolderClick: (path: string) => void;
  onFolderExpand: (path: string, expanded: boolean) => void;
  loading: boolean;
  currentPath?: string;
}

interface TreeNodeProps {
  folder: FolderStructure;
  level: number;
  expandedFolders: Set<string>;
  onFolderClick: (path: string) => void;
  onFolderExpand: (path: string, expanded: boolean) => void;
  currentPath?: string;
}

const TreeNode: React.FC<TreeNodeProps> = ({
  folder,
  level,
  expandedFolders,
  onFolderClick,
  onFolderExpand,
  currentPath,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const isExpanded = expandedFolders.has(folder.path);
  const isCurrentPath = currentPath === folder.path;
  const hasChildren = folder.children && folder.children.length > 0;

  const handleToggle = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (isLoading) return;
    
    if (!isExpanded && hasChildren) {
      setIsLoading(true);
      try {
        onFolderExpand(folder.path, true);
      } finally {
        setIsLoading(false);
      }
    } else {
      onFolderExpand(folder.path, !isExpanded);
    }
  }, [isExpanded, hasChildren, isLoading, folder.path, onFolderExpand]);

  const handleClick = useCallback(() => {
    onFolderClick(folder.path);
  }, [folder.path, onFolderClick]);

  const indentStyle = {
    paddingLeft: `${level * 20 + 8}px`,
  };

  return (
    <div>
        <div
          className={`
            flex items-center py-2 px-3 rounded-md cursor-pointer transition-colors
            hover:bg-muted
            ${isCurrentPath ? 'bg-primary/10 text-primary' : 'text-foreground'}
          `}
        style={indentStyle}
        onClick={handleClick}
      >
        {/* Expand/Collapse Button */}
        <button
          className={`
            flex items-center justify-center w-4 h-4 mr-2 rounded-sm
            hover:bg-muted
            ${!hasChildren ? 'invisible' : ''}
          `}
          onClick={handleToggle}
          disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : isExpanded ? (
            <ChevronDown className="w-3 h-3" />
          ) : (
            <ChevronRight className="w-3 h-3" />
          )}
        </button>

        {/* Folder Icon */}
        <div className="flex items-center mr-2">
          {isExpanded ? (
            <FolderOpen className="w-4 h-4 text-primary" />
          ) : (
            <Folder className="w-4 h-4 text-primary" />
          )}
        </div>

        {/* Folder Name */}
        <div className="flex-1 flex items-center min-w-0">
          <span className="text-sm font-medium truncate">
            {folder.name}
          </span>
        </div>
      </div>

      {/* Children */}
      {isExpanded && hasChildren && (
        <div>
          {folder.children!.map((child) => (
            <TreeNode
              key={child.path}
              folder={child}
              level={level + 1}
              expandedFolders={expandedFolders}
              onFolderClick={onFolderClick}
              onFolderExpand={onFolderExpand}
              currentPath={currentPath}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const FileBrowserTree: React.FC<FileBrowserTreeProps> = ({
  folders,
  expandedFolders,
  onFolderClick,
  onFolderExpand,
  loading,
  currentPath,
}) => {
  return (
    <div className="h-full flex flex-col">
      {/* Tree Content */}
      <div className="flex-1 overflow-y-auto p-4">
         {loading ? (
           <div className="space-y-2">
             {/* Skeleton loaders for folders */}
             {[...Array(5)].map((_, index) => (
               <div key={index} className="flex items-center py-2 px-3 rounded-md animate-pulse">
                 <div className="w-4 h-4 mr-2 rounded bg-muted"></div>
                 <div className="w-4 h-4 mr-2 rounded bg-muted"></div>
                <div
                  className="flex-1 h-4 rounded bg-muted"
                  style={{ width: `${70 + (index % 3) * 10}%` }}
                ></div>
               </div>
             ))}
           </div>
         ) : folders.length === 0 ? (
           <div className="text-center py-8">
             <Folder className="w-12 h-12 text-muted-foreground/50 mx-auto mb-3" />
             <p className="text-sm text-muted-foreground">
               No folders available
             </p>
           </div>
        ) : (
          <div className="space-y-1">
            {/* Root folder */}
             <div
               className={`
                 flex items-center py-2 px-3 rounded-md cursor-pointer transition-colors
                 hover:bg-muted
                 ${currentPath === '' ? 'bg-primary/10 text-primary' : 'text-foreground'}
               `}
               onClick={() => onFolderClick('')}
             >
               <div className="flex items-center mr-2">
                 <Folder className="w-4 h-4 text-primary" />
               </div>
               <span className="text-sm font-medium">Root</span>
             </div>

            {/* Folder tree */}
            {folders.map((folder) => (
              <TreeNode
                key={folder.path}
                folder={folder}
                level={0}
                expandedFolders={expandedFolders}
                onFolderClick={onFolderClick}
                onFolderExpand={onFolderExpand}
                currentPath={currentPath}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default FileBrowserTree;
