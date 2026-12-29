import React, { useState } from 'react';
import { ClassicDialog } from './ClassicDialog';
import {
  BookOpen,
  Search,
  Sparkles,
  Users,
  Grid,
  ShieldAlert,
  History,
  Printer,
  FileArchive,
  Lock,
  ArrowUpDown,
  ChevronRight,
  HelpCircle,
} from 'lucide-react';
import { SYSTEM_VERSION } from '../config/version';

interface UserManualModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserManualModal: React.FC<UserManualModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeChapter, setActiveChapter] = useState<string>('ch1');
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  const chapters = [
    { id: 'ch1', number: '第一章', title: '系統概述與快速上手', icon: BookOpen },
    { id: 'ch2', number: '第二章', title: '學年度與班級建立管理', icon: Grid },
    { id: 'ch3', number: '第三章', title: '學生名單批次匯入與管理', icon: Users },
    { id: 'ch4', number: '第四章', title: '幹部職位指派與雙人幹部', icon: Sparkles },
    { id: 'ch5', number: '第五章', title: '智慧座位編排與顏色視角', icon: ArrowUpDown },
    { id: 'ch6', number: '第六章', title: '座位鎖定、走道與預留空位', icon: Lock },
    { id: 'ch7', number: '第七章', title: '避開規則與智慧自動排位', icon: ShieldAlert },
    { id: 'ch8', number: '第八章', title: '歷史排位紀錄歸檔與復原', icon: History },
    { id: 'ch9', number: '第九章', title: 'A4 座位表下載與轉 PDF 指南', icon: Printer },
    { id: 'ch10', number: '第十章', title: '資料備份打包 ZIP 與跨機還原', icon: FileArchive },
    { id: 'ch11', number: '第十一章', title: '課堂抽座位互動遊戲 (大螢幕與空白鍵)', icon: Sparkles },
  ];

  const filteredChapters = chapters.filter((ch) =>
    ch.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ch.number.includes(searchQuery)
  );

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title={`${SYSTEM_VERSION.appName} (${SYSTEM_VERSION.getShortVersionString()}) — 系統使用手冊與維基指南`}
      maxWidth="max-w-5xl"
      showFooter={true}
      cancelText="關閉手冊"
      confirmText="確定"
      onConfirm={onClose}
    >
      <div className="flex flex-col md:flex-row gap-4 h-[68vh] text-xs text-slate-800">

        <div className="w-full md:w-64 border-r border-slate-200 pr-3 space-y-3 shrink-0 flex flex-col justify-between">
          <div className="space-y-2">

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋功能關鍵字..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-2 py-1.5 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-500"
              />
            </div>

            <div className="text-[11px] font-bold text-slate-500 px-1 pt-1 flex items-center justify-between">
              <span>章節目錄</span>
              <span className="text-[10px] text-slate-400 font-mono">10 Chapters</span>
            </div>

            <div className="space-y-1 overflow-y-auto max-h-[50vh] pr-1">
              {filteredChapters.map((ch) => {
                const IconComp = ch.icon;
                const isActive = activeChapter === ch.id;
                return (
                  <button
                    key={ch.id}
                    onClick={() => setActiveChapter(ch.id)}
                    className={`w-full text-left p-2 rounded-lg flex items-center justify-between transition-all cursor-pointer ${
                      isActive
                        ? 'bg-blue-600 text-white font-bold shadow-xs'
                        : 'hover:bg-slate-100 text-slate-700 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <IconComp className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-blue-600'}`} />
                      <span className="truncate">{ch.number} {ch.title}</span>
                    </div>
                    <ChevronRight className={`w-3 h-3 shrink-0 ${isActive ? 'text-white' : 'text-slate-300'}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] text-slate-500 space-y-1">
            <div className="font-bold text-slate-700 flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>使用小貼士</span>
            </div>
            <p>點選左側章節可閱讀該功能的詳細步驟與操作規範。</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pl-1 pr-2 space-y-4">

          {activeChapter === 'ch1' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第一章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">系統概述與快速上手</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">歡迎使用國中小與高中導師專用之專業班級座位編排系統。</p>
              </div>

              <div className="p-3.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl space-y-2">
                <div className="font-bold text-blue-950 text-xs flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <span>系統核心三大特色</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-slate-700 text-[11px] leading-relaxed">
                  <li><strong>離線資料安全保護</strong>：資料完全儲存於本機硬碟與專屬資料夾，絕不上傳未知伺服器。</li>
                  <li><strong>臺灣現行學年度規範</strong>：符合 115、116、117 學年度雙學期設定，符合第一線教學現場。</li>
                  <li><strong>100% 滿版 A4 列印</strong>：離線 HTML 先行轉譯，確保列印與另存 PDF 文字不失真、不溢出。</li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">快速入門三步驟</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1 shadow-2xs">
                    <span className="font-black text-blue-600 text-[10px]">01 建立班級</span>
                    <div className="font-bold text-slate-900">選擇學年度與班級名稱</div>
                    <p className="text-[11px] text-slate-500">預設無假資料，乾淨純潔。</p>
                  </div>
                  <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1 shadow-2xs">
                    <span className="font-black text-blue-600 text-[10px]">02 匯入名單</span>
                    <div className="font-bold text-slate-900">批次貼上學生姓名座號</div>
                    <p className="text-[11px] text-slate-500">自動補零座號，支援指派幹部。</p>
                  </div>
                  <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1 shadow-2xs">
                    <span className="font-black text-blue-600 text-[10px]">03 排位與下載</span>
                    <div className="font-bold text-slate-900">拖曳或自動排位並列印</div>
                    <p className="text-[11px] text-slate-500">支援預覽、講台切換與下載。</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeChapter === 'ch2' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第二章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">學年度與班級建立管理</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">如何正確建立、修改與維護您的教學班級。</p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">1. 建立新班級</h3>
                <p className="text-slate-600 leading-relaxed">
                  點選首頁「新建班級」或主選單「檔案 → 新建班級」。您可以選擇學年度（115、116、117）、年級與班級名稱。
                </p>
                <div className="p-2 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-900 font-medium">
                  💡 新建之班級預設所有格子皆為正常學生座位，絕不預先設定任何走道或假學生。
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">2. 刪除班級與系統確認對話視窗</h3>
                <p className="text-slate-600 leading-relaxed">
                  點選班級卡片右上角的垃圾桶圖示，系統會跳出統一風格之「刪除班級確認視窗」，點選「確定刪除」後會同時清理本機儲存資料庫與相關硬碟資料夾。
                </p>
              </div>
            </div>
          )}

          {activeChapter === 'ch3' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第三章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">學生名單批次匯入與管理</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">輕鬆批次輸入或貼上學生名單、座號與性別。</p>
              </div>

              <div className="space-y-2">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <h3 className="font-bold text-slate-800 text-xs">1. 貼上名單快捷匯入</h3>
                  <p className="text-slate-600 leading-relaxed">
                    在「學生名單管理」中，您可以直接從 Excel 或 Word 複製整欄學生名單貼上，系統會自動解析座號、姓名與性別。
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <h3 className="font-bold text-slate-800 text-xs">2. 座號自動補零規範</h3>
                  <p className="text-slate-600 leading-relaxed">
                    所有 1~9 號之個位數座號，系統皆會自動格式化補零為 `01`、`02`、`03`，保持匯出時齊整美觀。
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeChapter === 'ch4' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第四章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">幹部職位指派與雙人幹部設定</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">指派班長、副班長、風紀等班級幹部。</p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">1. 一個幹部職位可指派多人</h3>
                <p className="text-slate-600 leading-relaxed">
                  系統支援單一幹部職位同時指派 2 人以上（例如：衛生股長 2 名）。匯出 A4 座位表與幹部名單時，系統會自動以頓號「、」隔開姓名與座號。
                </p>
              </div>
            </div>
          )}

          {activeChapter === 'ch5' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第五章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">智慧座位編排與顏色視角</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">講台工作區拖曳編排、對調與視角切換。</p>
              </div>

              <div className="space-y-2">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <h3 className="font-bold text-slate-800 text-xs">1. 簡潔卡片與自適應寬度</h3>
                  <p className="text-slate-600 leading-relaxed">
                    工作區座位卡片不顯示幹部名稱，大幅收窄欄位寬度，讓整體座位表無須左右滑動即可全貌呈現在螢幕中！
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <h3 className="font-bold text-slate-800 text-xs">2. 導師視角 vs 學生視角</h3>
                  <p className="text-slate-600 leading-relaxed">
                    可隨時點選頂部「講台方向」切換按鈕，切換講台在上（導師視角）或講台在下（學生視角）。
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <h3 className="font-bold text-slate-800 text-xs">3. 編輯選單：清空目前排位（附確認防呆與復原）</h3>
                  <p className="text-slate-600 leading-relaxed">
                    若想重新安排整班座位，可點擊上方選單<strong>「編輯」&gt;「清空目前排位」</strong>。系統會跳出安全確認視窗，確認後將所有已入座學生清空回待分配名單，且完整保留教室走道設定；清空後亦可按 <code>Ctrl+Z</code> 隨時復原。
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeChapter === 'ch6' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第六章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">座位鎖定、走道與預留空位</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">如何固定特教學生座位、設置走道與預留空位。</p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">1. 座位鎖定（保護特定學生）</h3>
                <p className="text-slate-600 leading-relaxed">
                  點選座位卡片右上角的鎖頭圖示即可鎖定座位。鎖定後自動排位或隨機安排時該學生不會被移走。
                </p>
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">2. 設為走道與預留空位</h3>
                <p className="text-slate-600 leading-relaxed">
                  滑鼠懸停於座位下方可點選「走道」或「停用」，快速設定教室中的走道或損壞不使用的空位。
                </p>
              </div>
            </div>
          )}

          {activeChapter === 'ch7' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第七章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">避開規則與智慧自動排位</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">設定不宜相鄰學生與一鍵自動分配。</p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">1. 設定避開規則（不宜相鄰）</h3>
                <p className="text-slate-600 leading-relaxed">
                  進入班級設定 → 避開規則，選取兩位不宜坐在相鄰位置的學生，演算法會自動確保兩人隔開。
                </p>
              </div>
            </div>
          )}

          {activeChapter === 'ch8' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第八章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">歷史排位紀錄歸檔與復原</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">暫存檔機制與歷史版本庫歸檔。</p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">1. 智慧暫存檔 vs 儲存歷史紀錄</h3>
                <p className="text-slate-600 leading-relaxed">
                  系統會在您排位時自動儲存<strong>暫存檔</strong>，下次開啟時會完美保持當前進度。當您點選右上角「儲存排位歷史」時，系統會將此份座位歸檔至<strong>排位歷史紀錄庫</strong>，並自動將講台工作區恢復為空白，供您進行下一次座位編排。
                </p>
              </div>
            </div>
          )}

          {activeChapter === 'ch9' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第九章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">A4 座位表下載與轉 PDF 指南</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">最高清晰度 A4 滿版座位表下載與列印流程。</p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">1. 點擊「下載座位表」與網路臺灣時間</h3>
                <p className="text-slate-600 leading-relaxed">
                  系統之「列印時間」會自動記錄並於列印當下更新為<strong>臺灣標準時間 (Asia/Taipei UTC+8)</strong>。點選「下載座位表」後，檔名與 HTML title 自動包含 `班級_座位表_時間(時分秒)`，雙擊開啟後按 Ctrl+P 即可選擇「另存為 PDF」！
                </p>
              </div>
            </div>
          )}

          {activeChapter === 'ch10' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                  第十章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">資料備份打包 ZIP 與跨機還原</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">隨身攜帶、一鍵打包全校班級與跨電腦轉移。</p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">1. 備份全部資料 (.zip)</h3>
                <p className="text-slate-600 leading-relaxed">
                  點選檔案選單中的「備份全部資料 (.zip)」，系統會將目前所有班級名單、幹部資料與歷史排位紀錄打包成備份壓縮檔。在其他電腦開啟本軟體時點選「還原備份資料」即可一鍵匯入。
                </p>
              </div>
            </div>
          )}

          {activeChapter === 'ch11' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold rounded-md">
                  第十一章
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">課堂抽座位互動遊戲 (大螢幕與空白鍵)</h2>
                <p className="text-slate-500 text-[11px] mt-0.5">投影大螢幕互動、三種遊戲模式、空白鍵實體抽籤與自動歷史存檔。</p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">1. 第一步：設定不坐人空位與遊戲模式</h3>
                <p className="text-slate-600 leading-relaxed">
                  點選頂部「🎲 抽座位互動遊戲」進入專屬大螢幕視窗。系統會自動為您保留原先已「鎖定固定」的學生；教師可用滑鼠點擊教室中的多餘桌次或雜物區設為「不坐人空位」，並可自由挑選「🎡 幸運輪盤」、「🎈 氣球爆破」或「🃏 神秘翻牌」三種遊戲風格。
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">2. 第二步：動態隨機產生 1~X 座位編號</h3>
                <p className="text-slate-600 leading-relaxed">
                  點選產生編號後，所有可用座位將伴隨緊張刺激的隨機跳動動畫，隨機打散分配掛上 1~X 的金色座位號碼牌。
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">3. 第三步：抽學生與空白鍵抽籤</h3>
                <p className="text-slate-600 leading-relaxed">
                  教師在左側學生名單上方點擊「🎯 隨機抽取下一位學生」，大螢幕將以聚光燈公佈該學生大字姓名與座號。學生走至台前，<strong>按下鍵盤【空白鍵 Space】</strong>即可啟動輪盤旋轉、氣球打氣或翻開神秘卡片開獎！開獎後學生直接填入對應座位，伴隨歡呼音效與彩帶！
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-xs">4. 完成結算與自動建立歷史排位</h3>
                <p className="text-slate-600 leading-relaxed">
                  全班抽籤完畢後，點選確認套用，新排位將即時生效於主座位表，同時系統會連線至網路抓取臺灣標準時間，自動為您新增一筆歷史排位歸檔！
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </ClassicDialog>
  );
};
