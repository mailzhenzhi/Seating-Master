import React, { useState, useEffect } from 'react';
import { UserAccount } from '../../types/user';
import {
  AuditLogEntry,
  AuditLogCategory,
  getAuditLogDates,
  getAuditLogsForDate,
  getTaiwanDateAndTimeString,
} from '../../services/auditLogService';
import { ClassicDialog } from '../ClassicDialog';
import {
  FileText,
  Search,
  Calendar,
  Filter,
  Download,
  RefreshCw,
  User,
  Clock,
} from 'lucide-react';

interface SystemAuditLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount;
}

const CATEGORY_MAP: Record<AuditLogCategory, { label: string; bg: string; text: string }> = {
  auth: { label: '帳號認證', bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700' },
  class: { label: '班級管理', bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700' },
  seating: { label: '排位維護', bg: 'bg-purple-50 border-purple-200', text: 'text-purple-700' },
  student: { label: '學生幹部', bg: 'bg-amber-50 border-amber-200', text: 'text-amber-800' },
  data: { label: '系統資料', bg: 'bg-cyan-50 border-cyan-200', text: 'text-cyan-800' },
  user_mgmt: { label: '帳號管理', bg: 'bg-rose-50 border-rose-200', text: 'text-rose-700' },
};

export const SystemAuditLogModal: React.FC<SystemAuditLogModalProps> = ({
  isOpen,
  onClose,
  currentUser,
}) => {
  const [dates, setDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const loadLogDates = async () => {
    setIsLoading(true);
    try {
      const dateList = await getAuditLogDates();
      setDates(dateList);
      const todayStr = getTaiwanDateAndTimeString().dateStr;
      if (dateList.length > 0) {
        setSelectedDate((prev) => (prev && dateList.includes(prev) ? prev : dateList[0]));
      } else {
        setSelectedDate(todayStr);
      }
    } catch (err) {
      console.warn('載入紀錄日期失敗:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadLogsForSelectedDate = async (dateStr: string) => {
    if (!dateStr) return;
    setIsLoading(true);
    try {
      const list = await getAuditLogsForDate(dateStr);

      setLogs(list.reverse());
    } catch (err) {
      console.warn('載入當日紀錄失敗:', err);
      setLogs([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadLogDates();
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedDate) {
      loadLogsForSelectedDate(selectedDate);
    }
  }, [selectedDate]);

  if (!isOpen) return null;

  const filteredLogs = logs.filter((log) => {
    if (selectedCategory !== 'all' && log.category !== selectedCategory) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = log.userName?.toLowerCase().includes(q);
      const matchUsername = log.username?.toLowerCase().includes(q);
      const matchAction = log.action?.toLowerCase().includes(q);
      const matchDetails = log.details?.toLowerCase().includes(q);
      return matchName || matchUsername || matchAction || matchDetails;
    }
    return true;
  });

  const handleExportLogs = () => {
    if (filteredLogs.length === 0) return;

    const dataStr = JSON.stringify(filteredLogs, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `系統操作紀錄_${selectedDate}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title="系統操作紀錄管理中心"
      maxWidth="max-w-4xl"
      showFooter={false}
    >
      <div className="space-y-4 py-1 text-xs select-none">

        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-600 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <span>後台操作稽核紀錄</span>
                <span className="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-mono">
                  每日獨立檔案儲存
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                系統已自動將每日使用者操作紀錄獨立存放於「班級座位編排系統-資料/系統操作紀錄/」目錄下。
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              loadLogDates();
              if (selectedDate) loadLogsForSelectedDate(selectedDate);
            }}
            className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs"
            title="重新整理紀錄"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
            <span>重新整理</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-white p-3 border border-slate-200 rounded-xl">

          <div className="space-y-1">
            <label className="block font-bold text-slate-700 text-[11px] flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>選擇紀錄日期（一至多天）</span>
            </label>
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-800 outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              {dates.map((d) => (
                <option key={d} value={d}>
                  📅 {d} {d === getTaiwanDateAndTimeString().dateStr ? '（今日）' : ''}
                </option>
              ))}
              {dates.length === 0 && <option value="">無歷史紀錄</option>}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-slate-700 text-[11px] flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-purple-600" />
              <span>操作分類過濾</span>
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white focus:ring-1 focus:ring-purple-500 cursor-pointer"
            >
              <option value="all">全部分類 ({logs.length} 筆)</option>
              <option value="auth">帳號認證</option>
              <option value="class">班級管理</option>
              <option value="seating">排位維護</option>
              <option value="student">學生幹部</option>
              <option value="data">系統資料</option>
              <option value="user_mgmt">帳號管理</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-slate-700 text-[11px] flex items-center gap-1">
              <Search className="w-3.5 h-3.5 text-slate-500" />
              <span>搜尋紀錄內文</span>
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋姓名、帳號或操作內容..."
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs outline-none focus:bg-white focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
          <div className="max-h-[380px] overflow-y-auto">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-600 text-[11px] font-bold z-10 shadow-2xs">
                <tr>
                  <th className="py-2.5 px-3.5 w-24">時間</th>
                  <th className="py-2.5 px-3.5 w-36">操作者</th>
                  <th className="py-2.5 px-3.5 w-28">分類</th>
                  <th className="py-2.5 px-3.5 w-32">動作項目</th>
                  <th className="py-2.5 px-3.5">詳細說明與參數</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredLogs.map((log) => {
                  const catStyle = CATEGORY_MAP[log.category] || {
                    label: log.category,
                    bg: 'bg-slate-50 border-slate-200',
                    text: 'text-slate-700',
                  };

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">

                      <td className="py-2.5 px-3.5 font-mono text-slate-600 text-[11px]">
                        {log.timeStr || log.timestamp?.substring(11, 19)}
                      </td>

                      <td className="py-2.5 px-3.5">
                        <div className="font-bold text-slate-800 flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{log.userName}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {log.username}
                        </div>
                      </td>

                      <td className="py-2.5 px-3.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${catStyle.bg} ${catStyle.text}`}
                        >
                          {catStyle.label}
                        </span>
                      </td>

                      <td className="py-2.5 px-3.5 font-bold text-slate-900">
                        {log.action}
                      </td>

                      <td className="py-2.5 px-3.5 text-slate-600 leading-relaxed break-words">
                        {log.details}
                      </td>
                    </tr>
                  );
                })}

                {filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center gap-2">
                        <Clock className="w-8 h-8 text-slate-300" />
                        <span>{isLoading ? '載入操作紀錄中...' : '此日期無任何符合條件的操作紀錄'}</span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <div className="text-slate-500 text-[11px]">
            共顯示 <span className="font-bold text-slate-900">{filteredLogs.length}</span> 筆操作紀錄（總計 {logs.length} 筆）
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={filteredLogs.length === 0}
              onClick={handleExportLogs}
              className="px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>匯出當日紀錄 JSON</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl shadow-2xs cursor-pointer transition-colors"
            >
              關閉視窗
            </button>
          </div>
        </div>
      </div>
    </ClassicDialog>
  );
};
