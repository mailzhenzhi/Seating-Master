import React from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { AppIcon } from './AppIcon';

export interface TabItem {
  id: string;
  label: string;
  accessKey?: string;
}

interface ClassicDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  width?: string;
  maxWidth?: string;
  tabs?: TabItem[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  children: React.ReactNode;
  onConfirm?: () => void;
  confirmText?: string;
  cancelText?: string;
  helpText?: string;
  showFooter?: boolean;
  footerExtra?: React.ReactNode;
}

export const ClassicDialog: React.FC<ClassicDialogProps> = ({
  isOpen,
  onClose,
  title,
  width = 'w-full',
  maxWidth = 'max-w-2xl',
  tabs,
  activeTab,
  onTabChange,
  children,
  onConfirm,
  confirmText = '確定',
  cancelText = '取消',
  showFooter = true,
  footerExtra,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-4 lg:p-6 select-none">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -8 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className={`${width} ${maxWidth} lg:max-w-3xl xl:max-w-4xl 2xl:max-w-5xl max-w-[95vw] bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[92vh]`}
      >

        <div className="bg-slate-50/90 px-5 py-3.5 flex items-center justify-between border-b border-slate-200/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <AppIcon className="w-5 h-5 shadow-2xs" roundedClass="rounded-md" />
            <span className="text-sm font-bold tracking-tight text-slate-800">
              {title}
            </span>
          </div>

          <button
            onClick={onClose}
            title="關閉視窗"
            className="w-7 h-7 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {tabs && tabs.length > 0 && (
          <div className="flex items-center px-5 pt-2 bg-slate-50/60 border-b border-slate-200/60 gap-1.5 shrink-0">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;

              const cleanLabel = tab.label.replace(/\([A-Z0-9]\)/g, '');
              return (
                <button
                  key={tab.id}
                  onClick={() => onTabChange && onTabChange(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-t-lg transition-all cursor-pointer border-b-2 -mb-[1px] flex items-center gap-1.5 ${
                    isActive
                      ? 'border-blue-600 text-blue-600 bg-white shadow-2xs'
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/70'
                  }`}
                >
                  {cleanLabel}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 bg-white">
          {children}
        </div>

        {showFooter && (
          <div className="px-5 py-3 bg-slate-50/90 border-t border-slate-200/70 flex items-center justify-between text-xs shrink-0">
            <div className="text-slate-500">{footerExtra}</div>
            <div className="flex items-center gap-2.5 ml-auto">
              {cancelText && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg shadow-2xs transition-colors cursor-pointer"
                >
                  {cancelText}
                </button>
              )}
              {onConfirm && (
                <button
                  type="button"
                  onClick={onConfirm}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  {confirmText}
                </button>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
