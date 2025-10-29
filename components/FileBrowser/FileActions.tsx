'use client';

import React, { useState } from 'react';
import { 
  Download, 
  Trash2, 
  Move, 
  Edit, 
  Copy, 
  MoreVertical,
  FolderOpen,
  FileText,
  Image,
  Video,
  Music,
  Archive
} from 'lucide-react';
import { FileItem, FileAction } from '@/features/file-browser/types';

interface FileActionsProps {
  file: FileItem;
  onAction: (action: FileAction) => void;
  isSelected?: boolean;
  showContextMenu?: boolean;
}

const FileActions: React.FC<FileActionsProps> = ({
  file,
  onAction,
  isSelected = false,
  showContextMenu = true,
}) => {
  const [showMenu, setShowMenu] = useState(false);

  const handleAction = (actionType: FileAction['type'], e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    
    const action: FileAction = {
      type: actionType,
      fileIds: [file.id],
    };

    switch (actionType) {
      case 'move':
        action.targetPath = prompt('Enter target folder path:') || undefined;
        break;
      case 'rename':
        action.newName = prompt('Enter new name:', file.name) || undefined;
        break;
    }

    onAction(action);
    setShowMenu(false);
  };

  const getFileIcon = (file: FileItem) => {
    if (file.isFolder) {
      return <FolderOpen className="w-5 h-5 text-blue-500" />;
    }

    const contentType = file.contentType.toLowerCase();
    
    if (contentType.includes('pdf')) {
      return <FileText className="w-5 h-5 text-red-500" />;
    } else if (contentType.includes('image')) {
      return <Image className="w-5 h-5 text-purple-500" />;
    } else if (contentType.includes('video')) {
      return <Video className="w-5 h-5 text-pink-500" />;
    } else if (contentType.includes('audio')) {
      return <Music className="w-5 h-5 text-indigo-500" />;
    } else if (contentType.includes('zip') || contentType.includes('rar')) {
      return <Archive className="w-5 h-5 text-yellow-500" />;
    } else {
      return <FileText className="w-5 h-5 text-gray-500" />;
    }
  };

  const canDownload = !file.isFolder && file.downloadUrl;
  const canRename = !file.isFolder;
  const canMove = true;
  const canDelete = true;

  if (!showContextMenu) {
    return (
      <div className="flex items-center space-x-1">
        {canDownload && (
          <button
            onClick={(e) => handleAction('download', e)}
            className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>
        )}
        
        {canMove && (
          <button
            onClick={(e) => handleAction('move', e)}
            className="p-1 text-gray-400 hover:text-green-600 dark:hover:text-green-400 transition-colors"
            title="Move"
          >
            <Move className="w-4 h-4" />
          </button>
        )}
        
        {canRename && (
          <button
            onClick={(e) => handleAction('rename', e)}
            className="p-1 text-gray-400 hover:text-yellow-600 dark:hover:text-yellow-400 transition-colors"
            title="Rename"
          >
            <Edit className="w-4 h-4" />
          </button>
        )}
        
        {canDelete && (
          <button
            onClick={(e) => handleAction('delete', e)}
            className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={(e) => {
          e.stopPropagation();
          setShowMenu(!showMenu);
        }}
        className={`
          p-1 rounded-full transition-colors
          ${showMenu 
            ? 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300' 
            : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
          }
        `}
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {showMenu && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setShowMenu(false)}
          />
          
          {/* Menu */}
          <div className="absolute right-0 top-8 z-20 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1">
            {/* File Info */}
            <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center space-x-2">
                {getFileIcon(file)}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {file.isFolder ? 'Folder' : `${(file.size / 1024).toFixed(1)} KB`}
                  </p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="py-1">
              {canDownload && (
                <button
                  onClick={() => handleAction('download')}
                  className="w-full flex items-center space-x-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </button>
              )}
              
              <button
                onClick={() => handleAction('copy')}
                className="w-full flex items-center space-x-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </button>
              
              {canMove && (
                <button
                  onClick={() => handleAction('move')}
                  className="w-full flex items-center space-x-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  <Move className="w-4 h-4" />
                  <span>Move</span>
                </button>
              )}
              
              {canRename && (
                <button
                  onClick={() => handleAction('rename')}
                  className="w-full flex items-center space-x-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  <Edit className="w-4 h-4" />
                  <span>Rename</span>
                </button>
              )}
            </div>

            {/* Destructive Actions */}
            <div className="border-t border-gray-100 dark:border-gray-700 py-1">
              {canDelete && (
                <button
                  onClick={() => handleAction('delete')}
                  className="w-full flex items-center space-x-3 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default FileActions;
