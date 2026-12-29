import React, { useState } from 'react';
import { ClassicDialog } from './ClassicDialog';
import {
  Plus,
  Trash2,
  FileSpreadsheet,
  Download,
  Upload,
  ArrowUpDown,
} from 'lucide-react';
import { Student } from '../types/seating';

interface StudentListModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
  onSaveStudents: (students: Student[]) => void;
}

export const StudentListModal: React.FC<StudentListModalProps> = ({
  isOpen,
  onClose,
  students: initialStudents,
  onSaveStudents,
}) => {
  const [activeTab, setActiveTab] = useState('list');
  const [students, setStudents] = useState<Student[]>(initialStudents);
  const [filterGender, setFilterGender] = useState<'all' | 'M' | 'F'>('all');
  const [batchText, setBatchText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUpdateStudent = (id: string, updates: Partial<Student>) => {
    setStudents(
      students.map((s) => (s.id === id ? { ...s, ...updates } : s))
    );
  };

  const handleAddStudent = () => {
    const nextSeat =
      students.length > 0 ? Math.max(...students.map((s) => s.seatNumber)) + 1 : 1;
    const newStudent: Student = {
      id: `std_${Date.now()}_${students.length + 1}`,
      seatNumber: nextSeat,
      name: `學生${nextSeat}`,
      gender: 'M',
    };
    setStudents([...students, newStudent]);
  };

  const handleDeleteStudent = (id: string) => {
    setStudents(students.filter((s) => s.id !== id));
  };

  const handleAutoReorder = () => {
    const sorted = [...students].sort((a, b) => a.seatNumber - b.seatNumber);
    setStudents(sorted);
  };

  const handleProcessBatchText = () => {
    setErrorMessage(null);
    if (!batchText.trim()) return;

    const lines = batchText.split('\n');
    const newStudents: Student[] = [];

    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      const parts = trimmed.split(/[\s,，\t]+/);
      let seatNum = index + 1;
      let name = '';
      let gender: 'M' | 'F' = 'M';

      if (parts.length >= 2) {
        const parsedSeat = parseInt(parts[0], 10);
        if (!isNaN(parsedSeat)) {
          seatNum = parsedSeat;
          name = parts[1];
          if (parts[2]) {
            gender = parts[2].includes('女') || parts[2].toLowerCase() === 'f' ? 'F' : 'M';
          }
        } else {
          name = parts[0];
          gender = parts[1].includes('女') || parts[1].toLowerCase() === 'f' ? 'F' : 'M';
        }
      } else if (parts.length === 1) {
        name = parts[0];
      }

      if (name) {
        newStudents.push({
          id: `batch_${Date.now()}_${index}`,
          seatNumber: seatNum,
          name,
          gender,
        });
      }
    });

    if (newStudents.length === 0) {
      setErrorMessage('未能成功辨識學生資料，請確認格式（例如：1 王小明 男）');
      return;
    }

    setStudents(newStudents);
    setBatchText('');
    setActiveTab('list');
  };

  const handleDownloadSampleCsv = () => {
    const sample = '座號,姓名,性別\n1,王大明,男\n2,李小美,女\n3,張志強,男\n4,林雅婷,女';
    const blob = new Blob(['\uFEFF' + sample], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '班級學生名冊範本.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = () => {
    onSaveStudents(students);
    onClose();
  };

  const filteredStudents = students.filter((s) => {
    if (filterGender === 'all') return true;
    return s.gender === filterGender;
  });

  const maleCount = students.filter((s) => s.gender === 'M').length;
  const femaleCount = students.filter((s) => s.gender === 'F').length;

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title="班級學生名單維護"
      maxWidth="max-w-3xl"
      tabs={[
        { id: 'list', label: '學生名冊清單' },
        { id: 'batch', label: '批次文字匯入' },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onConfirm={handleSave}
      confirmText="確定儲存"
      cancelText="取消"
      footerExtra={
        <span className="text-[11px] text-slate-500">
          名單變更將自動連動更新至幹部指派與座位分配。
        </span>
      }
    >
      {activeTab === 'list' && (
        <div className="space-y-3.5 text-xs text-slate-800">

          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">
                總人數：<strong>{students.length}</strong> 人
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-blue-700 font-medium">男：{maleCount}</span>
              <span className="text-slate-300">|</span>
              <span className="text-rose-600 font-medium">女：{femaleCount}</span>
            </div>

            <div className="flex items-center gap-2">

              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setFilterGender('all')}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition-colors cursor-pointer ${
                    filterGender === 'all'
                      ? 'bg-white text-slate-900 font-bold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  全部
                </button>
                <button
                  type="button"
                  onClick={() => setFilterGender('M')}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition-colors cursor-pointer ${
                    filterGender === 'M'
                      ? 'bg-blue-600 text-white font-bold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  男
                </button>
                <button
                  type="button"
                  onClick={() => setFilterGender('F')}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition-colors cursor-pointer ${
                    filterGender === 'F'
                      ? 'bg-rose-600 text-white font-bold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  女
                </button>
              </div>

              <button
                type="button"
                onClick={handleAutoReorder}
                title="依座號由小至大重新排序"
                className="px-3 py-1.5 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                <span>座號排序</span>
              </button>

              <button
                type="button"
                onClick={handleAddStudent}
                className="px-3 py-1.5 text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-1 font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>新增學生</span>
              </button>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[50vh] overflow-y-auto shadow-2xs">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-slate-700 sticky top-0 border-b border-slate-200 z-10 font-bold">
                <tr>
                  <th className="py-2.5 px-3 w-20 text-center">座號</th>
                  <th className="py-2.5 px-3">學生姓名</th>
                  <th className="py-2.5 px-3 w-32 text-center">生理性別</th>
                  <th className="py-2.5 px-3 w-20 text-center">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      目前無相符學生名單
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2 px-3 text-center">
                        <input
                          type="number"
                          value={s.seatNumber}
                          onChange={(e) =>
                            handleUpdateStudent(s.id, {
                              seatNumber: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="w-14 text-center font-mono font-bold bg-white border border-slate-200 focus:border-blue-500 rounded-md px-1 py-1 outline-none shadow-2xs"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={s.name}
                          onChange={(e) =>
                            handleUpdateStudent(s.id, { name: e.target.value })
                          }
                          className="w-full font-semibold bg-white border border-slate-200 focus:border-blue-500 rounded-md px-2.5 py-1 outline-none shadow-2xs"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                          <button
                            type="button"
                            onClick={() => handleUpdateStudent(s.id, { gender: 'M' })}
                            className={`px-2.5 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                              s.gender === 'M'
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            男
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateStudent(s.id, { gender: 'F' })}
                            className={`px-2.5 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                              s.gender === 'F'
                                ? 'bg-rose-600 text-white shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            女
                          </button>
                        </div>
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(s.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 cursor-pointer transition-colors"
                          title="刪除學生"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'batch' && (
        <div className="space-y-3.5 text-xs text-slate-800">
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-blue-600" />
              <span>批次複製貼上名單資料</span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              請直接由 Excel、Word 或記事本複製學生資料貼於下方框中。每一行為一位學生，格式支援：
              <code className="bg-slate-200/80 px-1.5 py-0.5 rounded font-mono text-blue-700 ml-1">
                座號 姓名 性別
              </code>{' '}
              或{' '}
              <code className="bg-slate-200/80 px-1.5 py-0.5 rounded font-mono text-blue-700">
                座號,姓名,性別
              </code>
            </p>

            <textarea
              rows={8}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder="1 王小明 男&#10;2 陳美麗 女&#10;3 林志強 男..."
              className="w-full bg-white border border-slate-300 rounded-lg p-3 text-xs font-mono text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
            />

            {errorMessage && (
              <div className="text-rose-600 font-medium text-xs bg-rose-50 border border-rose-200 p-2 rounded-lg">
                {errorMessage}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="text-blue-600 hover:text-blue-800 flex items-center gap-1 font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                下載 CSV 範本檔案
              </button>

              <button
                type="button"
                onClick={handleProcessBatchText}
                disabled={!batchText.trim()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-semibold rounded-lg shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                解析並匯入名單
              </button>
            </div>
          </div>
        </div>
      )}
    </ClassicDialog>
  );
};
