import React, { useState } from 'react';
import { ClassicDialog } from './ClassicDialog';
import {
  History,
  RotateCcw,
  Clock,
  Trash2,
  Check,
  Archive,
  FileCheck,
  BookmarkCheck,
} from 'lucide-react';
import { SeatingHistoryRecord, ClassData } from '../types/seating';
import { saveHistoryRecord, deleteHistoryRecord, clearClassDraft } from '../services/storage';
import { fetchTaiwanStandardTime, formatTaiwanFullDateTime } from '../services/taiwanTime';

interface TimeMachineDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentClass: ClassData;
  historySnapshots: SeatingHistoryRecord[];
  onRestoreSnapshot: (snapshot: SeatingHistoryRecord) => void;
  onRefreshHistory: () => void;
  onResetSeatsToBlank?: () => void;
}

export const TimeMachineDrawer: React.FC<TimeMachineDrawerProps> = ({
  isOpen,
  onClose,
  currentClass,
  historySnapshots,
  onRestoreSnapshot,
  onRefreshHistory,
  onResetSeatsToBlank,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'list'>('create');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [saveNotification, setSaveNotification] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleCreateRecord = async () => {
    if (!newTitle.trim() || isSubmitting) return;
    setIsSubmitting(true);

    try {

      const tstTime = await fetchTaiwanStandardTime();

      const newRecord: SeatingHistoryRecord = {
        id: `history_${Date.now()}`,
        classId: currentClass.id,
        title: newTitle.trim(),
        description: newDesc.trim() || undefined,
        createdAt: tstTime.toISOString(),
        classSnapshot: JSON.parse(JSON.stringify(currentClass)),
      };

      saveHistoryRecord(newRecord);
      clearClassDraft(currentClass.id);

      setNewTitle('');
      setNewDesc('');
      onRefreshHistory();

      if (onResetSeatsToBlank) {
        onResetSeatsToBlank();
      }

      setSaveNotification('已成功保存歷史排位！座位工作區已清空，下次開啟為全新排位狀態。');
      setActiveTab('list');
      setTimeout(() => setSaveNotification(null), 5000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteItem = (recordId: string) => {
    deleteHistoryRecord(recordId);
    onRefreshHistory();
  };

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title="儲存排位歷史紀錄"
      maxWidth="max-w-2xl"
      tabs={[
        { id: 'create', label: '建立歷史排位' },
        { id: 'list', label: `歷史排位列表 (${historySnapshots.length})` },
      ]}
      activeTab={activeTab}
      onTabChange={(tab) => setActiveTab(tab as 'create' | 'list')}
      showFooter={true}
      cancelText="關閉"
      confirmText={activeTab === 'create' ? (isSubmitting ? '歸檔中...' : '確認歸檔歷史排位') : undefined}
      onConfirm={activeTab === 'create' ? handleCreateRecord : undefined}
      footerExtra={
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
          <BookmarkCheck className="w-3.5 h-3.5 text-blue-600" />
          <span>班級：【{currentClass.name}】（共 {historySnapshots.length} 筆歷史排位）</span>
        </div>
      }
    >
      {saveNotification && (
        <div className="mb-3.5 p-3.5 bg-emerald-50/90 border border-emerald-200 text-emerald-900 rounded-xl flex items-center gap-2.5 text-xs font-semibold shadow-xs animate-in fade-in duration-200">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveNotification}</span>
        </div>
      )}

      {activeTab === 'create' && (
        <div className="space-y-4 text-xs text-slate-800">

          <div className="p-4 bg-gradient-to-r from-blue-50/90 via-indigo-50/40 to-slate-50/80 border border-blue-200/90 rounded-2xl shadow-xs space-y-2">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-blue-600 text-white rounded-xl shadow-xs shrink-0 mt-0.5">
                <Archive className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-slate-900 text-xs tracking-tight flex items-center gap-2">
                  <span>長期歷史排位歸檔機制</span>
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold text-[10px] rounded-md">
                    正式歸檔
                  </span>
                </h3>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  將目前<strong>【{currentClass.name}】</strong>的座位佈局完整收錄為一筆長期歷史紀錄。歸檔後，系統將<strong>保留已設定之走道與鎖定席位，清空學生位置回待分配</strong>，讓下次打開時直接為空白就緒狀態！
                </p>
              </div>
            </div>
          </div>

          <div className="p-4.5 bg-white border border-slate-200/90 rounded-2xl shadow-sm space-y-4">

            <div className="space-y-1.5">
              <label className="block font-bold text-slate-900 text-xs">
                歷史排位標題 <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateRecord();
                    }
                  }}
                  placeholder={`例如：${currentClass.name} 第一次段考座位編排`}
                  className="w-full bg-slate-50/80 hover:bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:ring-3 focus:ring-blue-100 transition-all font-medium"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                清楚的名稱（如段考、學期初、視力調整等）能方便您日後隨時調閱與復原。
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-slate-900 text-xs">
                備註說明 (選填)
              </label>
              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="例如：調整前排視力弱學生、依身高與性別交錯編排"
                className="w-full bg-slate-50/80 hover:bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 outline-none focus:ring-3 focus:ring-blue-100 transition-all resize-none"
              />
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={handleCreateRecord}
                disabled={!newTitle.trim() || isSubmitting}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <BookmarkCheck className="w-4 h-4" />
                <span>{isSubmitting ? '正在連線網路時間歸檔中...' : '儲存為歷史排位（並清空工作區學生）'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'list' && (
        <div className="space-y-3.5 text-xs text-slate-800">
          <div className="border border-slate-200/90 rounded-2xl p-4 bg-white space-y-3.5 shadow-xs">
            <div className="text-xs font-bold text-slate-900 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                <span>【{currentClass.name}】已歸檔之歷史排位記錄庫</span>
              </div>
              <span className="text-[11px] text-slate-400 font-normal">
                點選「套用此排位」可隨時恢復至當時配置
              </span>
            </div>

            {historySnapshots.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center mx-auto shadow-2xs">
                  <Archive className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="text-slate-800 font-bold text-xs">目前尚無歷史排位紀錄</div>
                  <p className="text-[11px] text-slate-400">
                    您可以在第一個標籤頁輸入標題，將目前排位正式歸檔保存。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                >
                  立即建立第一筆歷史排位
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
                {historySnapshots.map((item) => {
                  const dateObj = new Date(item.createdAt);
                  const dateStr = formatTaiwanFullDateTime(dateObj);
                  const seatedCount = item.classSnapshot.seats
                    .flat()
                    .filter((c) => c.studentId).length;

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 bg-slate-50/70 hover:bg-white border border-slate-200/80 hover:border-blue-300 rounded-xl flex items-center justify-between transition-all shadow-2xs hover:shadow-xs group"
                    >
                      <div className="space-y-1.5 flex-1 pr-3">
                        <div className="font-bold text-slate-900 text-xs flex items-center gap-2 flex-wrap">
                          <FileCheck className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="text-sm">{item.title}</span>
                          <span className="text-[10px] bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded-md border border-blue-200/80">
                            已入座 {seatedCount} 人
                          </span>
                        </div>
                        {item.description && (
                          <div className="text-[11px] text-slate-600 pl-6 leading-relaxed">
                            {item.description}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-400 flex items-center gap-1.5 pl-6 font-mono">
                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>建立時間：{dateStr}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="刪除此歷史排位紀錄"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreSnapshot(item);
                            onClose();
                          }}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>套用此排位</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </ClassicDialog>
  );
};
