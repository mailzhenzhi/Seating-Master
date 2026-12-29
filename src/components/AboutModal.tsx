import React from 'react';
import { ClassicDialog } from './ClassicDialog';
import { AppIcon } from './AppIcon';
import { FileText, User, HardDrive } from 'lucide-react';
import { SYSTEM_VERSION } from '../config/version';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title={`關於${SYSTEM_VERSION.appName}`}
      maxWidth="max-w-lg"
      onConfirm={onClose}
      confirmText="確定"
      cancelText="關閉"
    >
      <div className="space-y-4 text-xs text-slate-800">

        <div className="flex items-center gap-3.5 p-3.5 bg-slate-50/90 border border-slate-200/90 rounded-xl">
          <AppIcon className="w-12 h-12 shrink-0 shadow-sm" roundedClass="rounded-xl" />
          <div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              {SYSTEM_VERSION.appName}
            </h2>
            <div className="text-xs font-medium text-slate-600 mt-0.5">
              版本：{SYSTEM_VERSION.getFullVersionString()}
            </div>
          </div>
        </div>

        <div className="border border-slate-200/90 rounded-xl p-3.5 bg-white space-y-1.5 shadow-2xs">
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            <span>系統簡介</span>
          </div>
          <div className="text-slate-600 leading-relaxed pl-5">
            專為教育現場設計的輕量化座位管理工具。提供直覺的座位編排與歷史紀錄功能，協助導師快速、有效率地完成班級座位規劃。
          </div>
        </div>

        <div className="border border-slate-200/90 rounded-xl p-3.5 bg-white space-y-2 shadow-2xs">
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-blue-600" />
            <span>開發者資訊</span>
          </div>

          <div className="pl-5 space-y-1.5">
            <div className="text-xs font-medium text-slate-800">
              <span className="text-slate-600">作者：</span>
              <strong className="text-slate-900 font-bold ml-1">羅振智</strong>
            </div>

            <div className="text-xs font-medium text-slate-800">
              <span className="text-slate-600">技術鳴謝：</span>
              <span className="text-slate-700 ml-1">本系統由 </span>
              <span className="font-bold bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent">
                Google AI Studio
              </span>
              <span className="text-slate-700"> 輔助開發製作。</span>
            </div>
          </div>
        </div>

        <div className="border border-slate-200/90 rounded-xl p-3.5 bg-white space-y-1.5 shadow-2xs">
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-blue-600" />
            <span>資料儲存說明</span>
          </div>
          <div className="text-slate-600 leading-relaxed pl-5">
            本程式為免安裝便攜版。您的班級資料與歷史紀錄將安全地存放於執行檔同目錄下的「<span className="font-mono text-slate-800 font-semibold">班級座位編排系統-資料</span>」資料夾中，方便您隨身攜帶（如放入隨身碟）與快速備份。
          </div>
        </div>

        <div className="text-[11px] text-slate-400 text-center pt-0.5">
          © 2026 班級座位編排系統. All rights reserved.
        </div>
      </div>
    </ClassicDialog>
  );
};
