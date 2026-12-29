import React, { useState, useRef } from 'react';
import { ClassicDialog } from './ClassicDialog';
import {
  FileArchive,
  FolderPlus,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
} from 'lucide-react';
import { restoreFromZip, restoreFromJsonText } from '../services/backupZip';
import { ClassData, LicenseRecord } from '../types/seating';

interface StartupGatewayModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingClassesCount: number;
  onRestoreSuccess: (classes: ClassData[], restoredLicense?: LicenseRecord | null) => void;
  onStartFresh: () => void;
  onContinueExisting: () => void;
}

export const StartupGatewayModal: React.FC<StartupGatewayModalProps> = ({
  isOpen,
  onClose,
  existingClassesCount,
  onRestoreSuccess,
  onStartFresh,
  onContinueExisting,
}) => {
  const [activeTab, setActiveTab] = useState('welcome');
  const [isProcessing, setIsProcessing] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setRestoreStatus(null);

    try {
      if (file.name.toLowerCase().endsWith('.zip')) {
        const result = await restoreFromZip(file);
        if (result.success && result.classes.length > 0) {
          setRestoreStatus({
            type: 'success',
            message: `成功還原 ${result.classes.length} 間班級之所有排位資料！`,
          });
          setTimeout(() => {
            onRestoreSuccess(result.classes, result.license);
            onClose();
          }, 800);
        } else {
          setRestoreStatus({
            type: 'error',
            message: result.message || '壓縮檔內未解析到有效的班級資料。',
          });
        }
      } else if (file.name.toLowerCase().endsWith('.json')) {
        const text = await file.text();
        const result = restoreFromJsonText(text);
        if (result.success && result.restoredClasses.length > 0) {
          setRestoreStatus({
            type: 'success',
            message: `成功自 JSON 還原 ${result.restoredClasses.length} 間班級資料！`,
          });
          setTimeout(() => {
            onRestoreSuccess(result.restoredClasses, result.restoredLicense);
            onClose();
          }, 800);
        } else {
          setRestoreStatus({
            type: 'error',
            message: result.message || 'JSON 檔案內未解析到有效的班級資料。',
          });
        }
      } else {
        setRestoreStatus({
          type: 'error',
          message: '請選取副檔名為 .zip 或 .json 的備份檔。',
        });
      }
    } catch (err: any) {
      setRestoreStatus({
        type: 'error',
        message: `檔案還原失敗: ${err.message || '格式不符'}`,
      });
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title="系統起始入口導引與資料管理"
      maxWidth="max-w-2xl"
      tabs={[
        { id: 'welcome', label: '開始使用導引' },
        { id: 'security', label: '純本機保護說明' },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      showFooter={true}
      cancelText="關閉"
    >
      {activeTab === 'welcome' && (
        <div className="space-y-4 text-xs text-slate-800">

          <div className="border border-slate-200 bg-slate-50/70 rounded-xl p-4">
            <h2 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-1.5">
              <span>歡迎使用「班級座位編排系統」</span>
            </h2>
            <p className="text-slate-600 leading-relaxed text-xs">
              本系統採綠色免安裝本機便攜架構，所有資料自動儲存於「班級座位編排系統-資料」中。請選擇您的啟動方式：
            </p>
          </div>

          {restoreStatus && (
            <div
              className={`p-3 rounded-xl border flex items-center gap-2 font-semibold ${
                restoreStatus.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-rose-50 text-rose-800 border-rose-300'
              }`}
            >
              {restoreStatus.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{restoreStatus.message}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border border-slate-200 hover:border-blue-500 rounded-xl p-4 bg-white hover:bg-blue-50/30 transition-all cursor-pointer group flex flex-col justify-between shadow-2xs hover:shadow-sm"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".zip,.json"
                className="hidden"
                onChange={handleFileChange}
              />

              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileArchive className="w-4 h-4" />
                    )}
                  </div>
                  <span className="font-bold text-slate-900 text-xs">
                    選項一：還原備份檔案
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  點擊選擇上次下載的 ZIP 備份檔，系統將一鍵復原所有班級、學生與座位配置。
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-blue-600 font-semibold text-[11px]">
                <span>{isProcessing ? '正在還原中...' : '點擊選擇備份檔 (.zip)'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            <div
              onClick={() => {
                onStartFresh();
                onClose();
              }}
              className="border border-slate-200 hover:border-blue-500 rounded-xl p-4 bg-white hover:bg-blue-50/30 transition-all cursor-pointer group flex flex-col justify-between shadow-2xs hover:shadow-sm"
            >
              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold">
                    <FolderPlus className="w-4 h-4" />
                  </div>
                  <span className="font-bold text-slate-900 text-xs">
                    選項二：純淨開始使用
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  純淨無預設假資料。您可直接自行建立新學期班級並匯入學生名單。
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-slate-700 font-semibold text-[11px] group-hover:text-blue-600">
                <span>進入系統</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          {existingClassesCount > 0 && (
            <div className="border border-amber-200 bg-amber-50/70 rounded-xl p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="text-amber-900 font-medium">
                  系統目前已載入 {existingClassesCount} 間班級資料。
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onContinueExisting();
                  onClose();
                }}
                className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg text-xs cursor-pointer shadow-sm transition-colors"
              >
                繼續上次進度 →
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'security' && (
        <div className="space-y-3.5 text-xs text-slate-800">
          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>資料儲存與隱私保證</span>
            </div>
            <ul className="list-disc list-inside space-y-2 text-slate-600 leading-relaxed text-xs">
              <li>
                <strong>純本機保護：</strong>學生姓名與座號資料僅儲存於本機端「班級座位編排系統-資料」，絕不上傳至任何外部雲端。
              </li>
              <li>
                <strong>便攜免安裝：</strong>資料夾隨軟體移動，複製資料夾即可隨插即用。
              </li>
              <li>
                <strong>隨時 ZIP 備份：</strong>選單中具備隨時備份全部資料 (ZIP) 功能，提供多重安全保障。
              </li>
            </ul>
          </div>
        </div>
      )}
    </ClassicDialog>
  );
};
