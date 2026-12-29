import React, { useState } from 'react';
import { ClassicDialog } from './ClassicDialog';
import {
  FileText,
  Printer,
  ArrowUpDown,
  CheckCircle2,
  Download,
  AlertCircle,
  Globe,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { ClassData, AppConfig, Student } from '../types/seating';
import {
  downloadPrintableHtml,
  getStudentNameStyle,
} from '../services/exportService';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  classData: ClassData;
  config?: AppConfig;
  defaultPerspective?: 'teacher' | 'student';
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  classData,
  defaultPerspective = 'teacher',
}) => {
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [downloadedInfo, setDownloadedInfo] = useState<{ url: string; fileName: string; opened: boolean } | null>(null);
  const [perspective, setPerspective] = useState<'teacher' | 'student'>(defaultPerspective);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showPostDownloadModal, setShowPostDownloadModal] = useState(false);

  if (!isOpen) return null;

  const { rows, cols, seats, students, cadres, name } = classData;
  const printContainerId = 'seating-master-a4-export-canvas';

  const formatFullDateTime = (dateObj: Date): string => {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    let hours = dateObj.getHours();
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    const period = hours >= 12 ? '下午' : '上午';
    hours = hours % 12;
    if (hours === 0) hours = 12;
    const hoursStr = String(hours).padStart(2, '0');
    return `${year}/${month}/${day} ${period} ${hoursStr}:${minutes}`;
  };

  const dateTimeFormatted = formatFullDateTime(new Date());

  const getCadreStudentIds = (c: any): string[] => {
    if (c.studentIds && c.studentIds.length > 0) return c.studentIds;
    return c.studentId ? [c.studentId] : [];
  };

  const cadreSummaries = cadres.map((c) => {
    const studentIds = getCadreStudentIds(c);
    const assignedStudents = studentIds
      .map((sid) => students.find((item) => item.id === sid))
      .filter((s): s is Student => s !== undefined);

    const names = assignedStudents.map((s) => s.name).join('、');
    const seatNumbers = assignedStudents
      .map((s) => (s.seatNumber < 10 ? `0${s.seatNumber}` : `${s.seatNumber}`))
      .join('、');

    return {
      title: c.title,
      names: names || '　',
      seatNumbers: seatNumbers || '　',
    };
  });

  const handleDownloadHtml = async () => {
    try {
      const res = await downloadPrintableHtml(classData, perspective, false, null);
      setDownloadedInfo(res);
      setExportMessage('【' + name + '】座位表已成功下載至您的電腦！');
    } catch (e: any) {
      setExportMessage(`下載失敗: ${e.message}`);
    }
  };

  const renderedRows = perspective === 'student'
    ? [...Array(rows).keys()]
    : [...Array(rows).keys()].reverse();

  const renderedCols = perspective === 'student'
    ? [...Array(cols).keys()].reverse()
    : [...Array(cols).keys()];

  const renderPodium = () => (
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px', marginBottom: '8px' }}>
      <div
        style={{
          border: '1px solid #000000',
          padding: '4px 36px',
          fontSize: '18px',
          letterSpacing: '8px',
          fontWeight: 'normal',
          color: '#000000',
          backgroundColor: '#ffffff',
          textAlign: 'center',
        }}
      >
        講台
      </div>
    </div>
  );

  return (
    <>
      <ClassicDialog
        isOpen={isOpen}
        onClose={onClose}
        title="A4 座位表與幹部名單下載 / 列印"
        maxWidth="max-w-4xl"
        showFooter={true}
        cancelText="關閉"
        confirmText="下載座位表"
        onConfirm={handleDownloadHtml}
        footerExtra={
          <div className="flex items-center gap-2">

            <button
              type="button"
              onClick={() => setPerspective(perspective === 'teacher' ? 'student' : 'teacher')}
              className="px-3 py-1.5 text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 hover:border-slate-400 rounded-lg flex items-center gap-1.5 text-xs font-semibold cursor-pointer shadow-2xs transition-colors"
              title="點擊切換講台方向 (學生視角 / 導師視角)"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-indigo-600" />
              <span>目前方向：</span>
              <strong className="text-indigo-700 font-normal">
                {perspective === 'student' ? '講台在上 (學生視角)' : '講台在下 (導師視角)'}
              </strong>
            </button>
          </div>
        }
      >
        <div className="space-y-3.5 text-xs text-slate-800">

          <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-100 gap-2">
            <div className="flex items-center gap-2">

              <button
                type="button"
                onClick={handleDownloadHtml}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl flex items-center gap-2 text-xs shadow-md hover:shadow-lg transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>下載座位表</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTutorial(!showTutorial)}
                className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer border ${
                  showTutorial
                    ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-inner'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
                title="點擊查看圖文並茂列印與轉 PDF 指南"
              >
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>💡 列印與轉 PDF 圖文教學</span>
              </button>
            </div>
          </div>

          {exportMessage && (
            <div className="p-2.5 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl flex items-center gap-2 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{exportMessage}</span>
            </div>
          )}

          {showTutorial && (
            <div className="p-4 bg-gradient-to-br from-amber-50/90 via-orange-50/40 to-amber-50/90 border border-amber-200 rounded-2xl shadow-xs space-y-3.5 text-xs">

              <div className="flex items-start justify-between border-b border-amber-200/80 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-amber-500 text-white rounded-lg shadow-2xs shrink-0 font-bold text-sm">
                    ❗
                  </div>
                  <div>
                    <h3 className="font-extrabold text-amber-950 text-sm tracking-wide flex items-center gap-2">
                      為什麼建議使用【離線檔】進行列印與轉 PDF？
                      <span className="px-2 py-0.5 bg-amber-200 text-amber-900 text-[10px] rounded-md font-bold">
                        最高清晰度保證
                      </span>
                    </h3>
                    <p className="text-amber-800 text-[11px] mt-0.5 leading-relaxed">
                      為了維護<strong>100% 滿版向量字體不失真</strong>、<strong>完全不跑版</strong>、<strong>字體絕不溢出格子</strong>的最佳品質，系統採用由瀏覽器原生印表機引擎負責排版輸出的最嚴謹技術！請點選「下載座位表」後進行列印。
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowTutorial(false)}
                  className="text-amber-700 hover:text-amber-950 font-bold px-1.5 py-0.5 rounded-md hover:bg-amber-100 transition-colors text-xs cursor-pointer"
                  title="關閉教學"
                >
                  ✕ 關閉教學
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">

                <div className="bg-white/95 p-3 rounded-xl border border-amber-200/90 shadow-2xs space-y-2 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 bg-blue-600 text-white text-[10px] font-black rounded-md">
                        STEP 1
                      </span>
                      <Download className="w-4 h-4 text-blue-600" />
                    </div>
                    <div className="font-bold text-slate-900 text-xs">點「下載座位表」</div>
                    <p className="text-[11px] text-slate-600 leading-normal">
                      點選上方藍色按鈕，將座位表檔案下載存至您的電腦。
                    </p>
                  </div>

                  <div className="p-1.5 bg-blue-50 rounded-lg border border-blue-100 flex items-center gap-1.5 text-[10px] text-blue-900 font-mono font-medium">
                    <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">{name}_座位表.html</span>
                  </div>
                </div>

                <div className="bg-white/95 p-3 rounded-xl border border-amber-200/90 shadow-2xs space-y-2 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 bg-indigo-600 text-white text-[10px] font-black rounded-md">
                        STEP 2
                      </span>
                      <Globe className="w-4 h-4 text-indigo-600" />
                    </div>
                    <div className="font-bold text-slate-900 text-xs">開啟下載好的檔案</div>
                    <p className="text-[11px] text-slate-600 leading-normal">
                      雙擊開啟該檔案（使用 Chrome / Edge / Safari）。
                    </p>
                  </div>

                  <div className="p-1.5 bg-indigo-50 rounded-lg border border-indigo-100 flex items-center gap-1.5 text-[10px] text-indigo-900 font-medium">
                    <ExternalLink className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>雙擊 `.html` 檔案開啟</span>
                  </div>
                </div>

                <div className="bg-white/95 p-3 rounded-xl border border-amber-200/90 shadow-2xs space-y-2 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 bg-emerald-600 text-white text-[10px] font-black rounded-md">
                        STEP 3
                      </span>
                      <Printer className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="font-bold text-slate-900 text-xs">點「列印」或快捷鍵</div>
                    <p className="text-[11px] text-slate-600 leading-normal">
                      點擊網頁上方的藍色按鈕，或按鍵盤快捷鍵。
                    </p>
                  </div>

                  <div className="p-1 bg-emerald-50 rounded-lg border border-emerald-100 flex items-center justify-center gap-1 text-[10px] text-emerald-900 font-bold">
                    <span className="px-1.5 py-0.5 bg-white border border-emerald-300 rounded shadow-2xs">Ctrl</span>
                    <span>+</span>
                    <span className="px-1.5 py-0.5 bg-white border border-emerald-300 rounded shadow-2xs">P</span>
                    <span className="text-[9px] text-emerald-700 font-normal">(Mac: Cmd+P)</span>
                  </div>
                </div>

                <div className="bg-white/95 p-3 rounded-xl border border-amber-200/90 shadow-2xs space-y-2 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 bg-purple-600 text-white text-[10px] font-black rounded-md">
                        STEP 4
                      </span>
                      <Sparkles className="w-4 h-4 text-purple-600" />
                    </div>
                    <div className="font-bold text-slate-900 text-xs">選「另存為 PDF」或印表機</div>
                    <p className="text-[11px] text-slate-600 leading-normal">
                      目的地選「另存為 PDF」即可儲存，或選實體印表機送印！
                    </p>
                  </div>

                  <div className="p-1.5 bg-purple-50 rounded-lg border border-purple-100 flex items-center justify-between text-[10px] text-purple-900 font-bold">
                    <span>目的地：另存為 PDF</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  </div>
                </div>
              </div>

              <div className="p-2 bg-amber-100/80 border border-amber-200/90 rounded-xl flex items-center justify-between text-[11px] text-amber-900 font-medium">
                <div className="flex items-center gap-3">
                  <span className="font-extrabold text-amber-950">✨ 格式三大優勢：</span>
                  <span>① 100% 滿版無鋸齒向量字體</span>
                  <span className="text-amber-300">|</span>
                  <span>② 免安裝任何第三方軟體</span>
                  <span className="text-amber-300">|</span>
                  <span>③ 支援跨平台隨身攜帶列印</span>
                </div>
              </div>
            </div>
          )}

          <div className="overflow-auto bg-slate-100/80 p-4 rounded-xl border border-slate-200 flex justify-center max-h-[64vh]">
            <div
              id={printContainerId}
              style={{
                width: '794px',
                minWidth: '794px',
                maxWidth: '794px',
                height: '1123px',
                maxHeight: '1123px',
                boxSizing: 'border-box',
                padding: '12px 16px',
                backgroundColor: '#ffffff',
                color: '#000000',
                fontFamily: '"DFKai-SB", "BiauKai", "標楷體", "Kaiti TC", "STKaiti", "KaiTi", serif',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-start',
                border: '1px solid #777777',
                boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
              }}
            >

              <div
                style={{
                  textAlign: 'left',
                  fontSize: '14px',
                  color: '#000000',
                  fontWeight: 'bold',
                  marginBottom: '4px',
                }}
              >
                列印時間：{dateTimeFormatted}
              </div>

              <div style={{ textAlign: 'center', marginBottom: '8px' }}>
                <h1
                  style={{
                    fontSize: '28px',
                    fontWeight: 'bold',
                    letterSpacing: '4px',
                    color: '#000000',
                    margin: 0,
                  }}
                >
                  {name} 座位表
                </h1>
              </div>

              {perspective === 'student' && renderPodium()}

              <div style={{ width: '100%', marginTop: '4px', marginBottom: '8px' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    border: '1px solid #000000',
                    tableLayout: 'fixed',
                  }}
                >
                  <tbody>
                    {renderedRows.map((r) => {
                      const cellHeight = rows <= 4 ? '68px' : rows === 5 ? '60px' : rows === 6 ? '52px' : '44px';
                      const seatNumFontSize = rows <= 5 ? '18px' : '16px';

                      return (
                        <tr key={`row_${r}`}>
                          {renderedCols.map((c) => {
                            const cell = seats[r][c];
                            const student = cell.studentId
                              ? students.find((s) => s.id === cell.studentId)
                              : null;

                            const nameStr = student ? student.name : '';

                            if (cell.isAisle) {
                              return (
                                <td
                                  key={`cell_${r}_${c}`}
                                  style={{
                                    border: '1px solid #000000',
                                    height: cellHeight,
                                    textAlign: 'center',
                                    backgroundColor: '#f5f5f5',
                                    color: '#888888',
                                    fontSize: '14px',
                                    fontWeight: 'normal',
                                  }}
                                >
                                  走道
                                </td>
                              );
                            }

                            if (cell.isEmpty || !student) {
                              return (
                                <td
                                  key={`cell_${r}_${c}`}
                                  style={{
                                    border: '1px solid #000000',
                                    height: cellHeight,
                                    textAlign: 'center',
                                    backgroundColor: '#ffffff',
                                    padding: '2px',
                                    verticalAlign: 'middle',
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: '14px',
                                      color: '#666666',
                                      fontStyle: 'italic',
                                      fontWeight: 'normal',
                                      letterSpacing: '1px',
                                    }}
                                  >
                                    (空位)
                                  </span>
                                </td>
                              );
                            }

                            return (
                              <td
                                key={`cell_${r}_${c}`}
                                style={{
                                  border: '1px solid #000000',
                                  height: cellHeight,
                                  textAlign: 'center',
                                  padding: '2px 2px',
                                  backgroundColor: '#ffffff',
                                  verticalAlign: 'middle',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '100%',
                                    lineHeight: 1.2,
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: seatNumFontSize,
                                      fontWeight: 'normal',
                                      color: '#000000',
                                      marginBottom: '3px',
                                    }}
                                  >
                                    {student.seatNumber}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: getStudentNameStyle(nameStr, cols, rows).fontSize,
                                      fontWeight: 'normal',
                                      color: '#000000',
                                      letterSpacing: getStudentNameStyle(nameStr, cols, rows).letterSpacing,
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      maxWidth: '100%',
                                    }}
                                  >
                                    {nameStr}
                                  </div>
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {perspective === 'teacher' && renderPodium()}

              <div style={{ marginTop: '10px', marginBottom: '4px', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ textAlign: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '20px', fontWeight: 'bold', letterSpacing: '2px', color: '#000000' }}>
                    {name} 幹部名單
                  </span>
                </div>

                <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
                  <table
                    style={{
                      width: '90%',
                      maxWidth: '680px',
                      margin: '0 auto',
                      borderCollapse: 'collapse',
                      border: '1px solid #000000',
                      tableLayout: 'fixed',
                      textAlign: 'center',
                    }}
                  >
                    <thead>
                      <tr style={{ backgroundColor: '#ffffff' }}>
                        <th
                          style={{
                            border: '1px solid #000000',
                            padding: '4px 8px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            color: '#000000',
                            width: '32%',
                            textAlign: 'center',
                          }}
                        >
                          職稱
                        </th>
                        <th
                          style={{
                            border: '1px solid #000000',
                            padding: '4px 8px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            color: '#000000',
                            width: '46%',
                            textAlign: 'center',
                          }}
                        >
                          姓名
                        </th>
                        <th
                          style={{
                            border: '1px solid #000000',
                            padding: '4px 8px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            color: '#000000',
                            width: '22%',
                            textAlign: 'center',
                          }}
                        >
                          座號
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {cadreSummaries.length > 0 ? (
                        cadreSummaries.map((item, idx) => (
                          <tr key={`cadre_row_${idx}`}>
                            <td
                              style={{
                                border: '1px solid #000000',
                                padding: '3px 8px',
                                fontSize: '15px',
                                fontWeight: 'normal',
                                color: '#000000',
                                textAlign: 'center',
                              }}
                            >
                              {item.title}
                            </td>
                            <td
                              style={{
                                border: '1px solid #000000',
                                padding: '3px 8px',
                                fontSize: '15px',
                                fontWeight: 'normal',
                                color: '#000000',
                                textAlign: 'center',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {item.names}
                            </td>
                            <td
                              style={{
                                border: '1px solid #000000',
                                padding: '3px 8px',
                                fontSize: '15px',
                                fontWeight: 'normal',
                                color: '#000000',
                                textAlign: 'center',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {item.seatNumbers}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={3}
                            style={{
                              border: '1px solid #000000',
                              padding: '6px',
                              textAlign: 'center',
                              color: '#666666',
                              fontWeight: 'normal',
                              fontSize: '14px',
                            }}
                          >
                            尚未指派幹部名單
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ClassicDialog>

      {showPostDownloadModal && (
        <ClassicDialog
          isOpen={true}
          onClose={() => setShowPostDownloadModal(false)}
          title="💡 座位表已成功下載！如何轉為 PDF 或送印？"
          maxWidth="max-w-2xl"
          showFooter={true}
          confirmText="確定了解"
          cancelText=""
          onConfirm={() => setShowPostDownloadModal(false)}
        >
          <div className="space-y-4 text-xs text-slate-800 py-1">

            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-2xl flex items-center gap-3 shadow-2xs">
              <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
              <div className="space-y-0.5">
                <div className="font-bold text-blue-950 text-xs">
                  【{name}】座位表檔案已成功下載至您的電腦「下載」資料夾！
                </div>
                <p className="text-[11px] text-blue-800 leading-relaxed">
                  系統已為您嘗試自動於新分頁開啟檔案，您亦可隨時點擊下方按鈕或參考教學進行送印：
                </p>
              </div>
            </div>

            {downloadedInfo?.url && (
              <a
                href={downloadedInfo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center justify-center gap-2 text-xs shadow-md transition-all cursor-pointer no-underline"
              >
                <ExternalLink className="w-4 h-4 shrink-0" />
                <span>🚀 立即在新分頁開啟座位表 (可直接列印 / 轉存 PDF)</span>
              </a>
            )}

            <div className="p-3 bg-amber-50/90 border border-amber-200 rounded-xl space-y-1.5 text-[11px] text-amber-900 leading-relaxed">
              <div className="font-bold flex items-center gap-1.5 text-amber-950 text-xs">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>💡 如何讓電腦在「下載後自動開啟」HTML 檔案？</span>
              </div>
              <p>
                系統已在下載時嘗試<strong>自動在新分頁開啟</strong>該座位表！
              </p>
              <p>
                ⚠️ <strong>本機作業系統限制說明</strong>：因 Windows / macOS 與瀏覽器原生安全沙箱限制（防止網站強制作業系統啟動硬碟程式），網頁程式無法跨越本機沙箱直接強制作業系統點擊本機檔案。
              </p>
              <div className="p-2 bg-white/90 rounded-lg border border-amber-300/80 text-amber-950 font-medium space-y-1">
                <div className="font-bold text-amber-900">⚡ 電腦永久自動開啟設定法（推薦）：</div>
                <div>
                  請在 Chrome 或 Edge 瀏覽器的<strong>下載通知列</strong>（或右上角「下載」清單），找到剛下載的 <code>{downloadedInfo?.fileName || '座位表.html'}</code>，點<strong>滑鼠右鍵</strong>，勾選<strong>「一律開啟此類型的檔案」</strong>。<br />
                  設定後，今後每次點選下載座位表，您的電腦就會在下載完成時<strong>自動打開該 HTML 檔案</strong>！
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-blue-600 text-white text-[10px] font-black rounded-md">
                      STEP 1
                    </span>
                    <Download className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="font-bold text-slate-900 text-xs">開啟下載好的檔案</div>
                  <p className="text-[11px] text-slate-600 leading-normal">
                    雙擊開啟剛下載的座位表檔案（Chrome / Edge / Safari 皆可）。
                  </p>
                </div>
                <div className="p-2 bg-white rounded-lg border border-slate-200 flex items-center gap-1.5 text-[10px] text-slate-700 font-mono shadow-2xs">
                  <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">{downloadedInfo?.fileName || `${name}_座位表.html`}</span>
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-emerald-600 text-white text-[10px] font-black rounded-md">
                      STEP 2
                    </span>
                    <Printer className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="font-bold text-slate-900 text-xs">點按鈕或快捷鍵</div>
                  <p className="text-[11px] text-slate-600 leading-normal">
                    點擊網頁頂部藍色「立即列印」按鈕，或按鍵盤組合鍵。
                  </p>
                </div>
                <div className="p-2 bg-emerald-50 rounded-lg border border-emerald-200 flex items-center justify-center gap-1 text-[10px] text-emerald-900 font-bold shadow-2xs">
                  <span className="px-1.5 py-0.5 bg-white border border-emerald-300 rounded shadow-2xs">Ctrl</span>
                  <span>+</span>
                  <span className="px-1.5 py-0.5 bg-white border border-emerald-300 rounded shadow-2xs">P</span>
                  <span className="text-[9px] text-emerald-700 font-normal">(Mac: Cmd+P)</span>
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-purple-600 text-white text-[10px] font-black rounded-md">
                      STEP 3
                    </span>
                    <Sparkles className="w-4 h-4 text-purple-600" />
                  </div>
                  <div className="font-bold text-slate-900 text-xs">選「另存為 PDF」</div>
                  <p className="text-[11px] text-slate-600 leading-normal">
                    目的地選擇「另存為 PDF」即可儲存，亦可選印表機送印。
                  </p>
                </div>
                <div className="p-1.5 bg-purple-50 rounded-lg border border-purple-200 flex items-center justify-between text-[10px] text-purple-900 font-bold shadow-2xs">
                  <span>目的地：另存為 PDF</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                </div>
              </div>
            </div>
          </div>
        </ClassicDialog>
      )}
    </>
  );
};
