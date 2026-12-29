import React, { useState, useEffect } from 'react';
import { ClassicDialog } from './ClassicDialog';
import {
  Grid,
  Settings,
  ShieldAlert,
  ShieldBan,
  Plus,
  Trash2,
  UserPlus,
  ArrowRightLeft,
  ArrowUpDown,
  RotateCcw,
  Lock,
  BookmarkCheck,
  Clock,
  Pencil,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  ClassData,
  AvoidanceRule,
  AvoidanceRuleType,
  RowPreferenceZone,
  StudentRowPreference,
  SeatCell,
  PreAssignmentItem,
  PreAssignmentPreset,
} from '../types/seating';
import { UserRole } from '../types/user';
import {
  AVOIDANCE_TYPE_OPTIONS,
  getAvoidanceRuleLabel,
  getRowZoneOptions,
} from '../services/seatingConstraints';

interface ClassSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  classData: ClassData;
  currentUserRole?: UserRole;
  onOpenTransferOwnership?: () => void;
  onOpenCoManagers?: () => void;
  onSaveClassSettings?: (updatedClass: ClassData) => void;
  onSaveSettings?: (
    name: string,
    academicYear: string,
    grade: string,
    rows: number,
    cols: number,
    avoidanceRules: AvoidanceRule[],
    rowPreferences?: StudentRowPreference[]
  ) => void;
}

const PRESET_MATRICES = [
  { label: '5 排 × 6 欄 (30人)', r: 5, c: 6 },
  { label: '5 排 × 7 欄 (35人)', r: 5, c: 7 },
  { label: '6 排 × 6 欄 (36人)', r: 6, c: 6 },
  { label: '6 排 × 7 欄 (42人)', r: 6, c: 7 },
  { label: '6 排 × 8 欄 (48人)', r: 6, c: 8 },
  { label: '7 排 × 6 欄 (42人)', r: 7, c: 6 },
  { label: '7 排 × 7 欄 (49人)', r: 7, c: 7 },
  { label: '8 排 × 7 欄 (56人)', r: 8, c: 7 },
];

function formatPresetTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  } catch {
    return iso;
  }
}

export const ClassSettingsModal: React.FC<ClassSettingsModalProps> = ({
  isOpen,
  onClose,
  classData,
  currentUserRole,
  onOpenTransferOwnership,
  onOpenCoManagers,
  onSaveClassSettings,
  onSaveSettings,
}) => {
  const canManagePreAssignments = currentUserRole === 'teacher';
  const [activeTab, setActiveTab] = useState('dimension');

  const [rows, setRows] = useState(classData.rows);
  const [cols, setCols] = useState(classData.cols);

  const [name, setName] = useState(classData.name);
  const [selectedYear, setSelectedYear] = useState('115');
  const [selectedSemester, setSelectedSemester] = useState('第1學期');
  const [grade, setGrade] = useState(classData.grade || '七年級');
  const [notificationTime, setNotificationTime] = useState(classData.notificationTime || '11:50 抬餐');

  const [avoidanceRules, setAvoidanceRules] = useState<AvoidanceRule[]>(
    classData.avoidanceRules || []
  );
  const [ruleA, setRuleA] = useState('');
  const [ruleB, setRuleB] = useState('');
  const [ruleType, setRuleType] = useState<AvoidanceRuleType>('no_orthogonal');

  const [rowPreferences, setRowPreferences] = useState<StudentRowPreference[]>(
    classData.rowPreferences || []
  );
  const [prefStudentId, setPrefStudentId] = useState('');
  const [prefZone, setPrefZone] = useState<RowPreferenceZone>('front');

  const [excludedRowsByStudent, setExcludedRowsByStudent] = useState<Record<string, number[]>>(
    classData.excludedRowsByStudent || {}
  );
  const [exclStudentId, setExclStudentId] = useState('');
  const [exclSelectedRows, setExclSelectedRows] = useState<number[]>(() =>
    classData.rows >= 2 ? [0, 1] : [0]
  );

  const [preAssignmentPresets, setPreAssignmentPresets] = useState<PreAssignmentPreset[]>(
    classData.preAssignmentPresets || []
  );
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [presetNote, setPresetNote] = useState('');
  const [draftAssignments, setDraftAssignments] = useState<PreAssignmentItem[]>([]);
  const [selectedPreStudentId, setSelectedPreStudentId] = useState<string | null>(null);
  const [preStudentSearch, setPreStudentSearch] = useState('');
  const [preStudentFilter, setPreStudentFilter] = useState<'all' | 'unassigned'>('all');
  const [preAssignPerspective, setPreAssignPerspective] = useState<'student' | 'teacher'>('student');
  const [dragOverPreCell, setDragOverPreCell] = useState<{ r: number; c: number } | null>(null);
  const [preAssignMessage, setPreAssignMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && classData) {
      setRows(classData.rows);
      setCols(classData.cols);
      setName(classData.name);
      setGrade(classData.grade || '七年級');
      setNotificationTime(classData.notificationTime || '11:50 抬餐');
      setAvoidanceRules(classData.avoidanceRules || []);
      setRowPreferences(classData.rowPreferences || []);
      setExcludedRowsByStudent(classData.excludedRowsByStudent || {});
      setPreAssignmentPresets(classData.preAssignmentPresets || []);
      setRuleA('');
      setRuleB('');
      setRuleType('no_orthogonal');
      setPrefStudentId('');
      setPrefZone('front');
      setExclStudentId('');
      setExclSelectedRows(classData.rows >= 2 ? [0, 1] : [0]);
      setEditingPresetId(null);
      setPresetNote('');
      setDraftAssignments([]);
      setSelectedPreStudentId(null);
      setPreStudentSearch('');
      setPreStudentFilter('all');
      setDragOverPreCell(null);
      setPreAssignMessage(null);

      if (!canManagePreAssignments && activeTab === 'pre_assign') {
        setActiveTab('dimension');
      }

      const match = (classData.academicYear || '').match(/(\d+)學年度(.*)/);
      if (match) {
        setSelectedYear(match[1]);
        setSelectedSemester(match[2] || '第1學期');
      } else {
        setSelectedYear('115');
        setSelectedSemester('第1學期');
      }
    }
  }, [isOpen, classData, canManagePreAssignments]);

  if (!isOpen) return null;

  const sortedStudents = [...classData.students].sort((a, b) => a.seatNumber - b.seatNumber);
  const rowZoneOptions = getRowZoneOptions(rows);

  const handleAddRule = () => {
    if (!ruleA || !ruleB || ruleA === ruleB) return;
    const existingIdx = avoidanceRules.findIndex(
      (r) =>
        (r.studentAId === ruleA && r.studentBId === ruleB) ||
        (r.studentAId === ruleB && r.studentBId === ruleA)
    );
    if (existingIdx >= 0) {
      const next = [...avoidanceRules];
      next[existingIdx] = { ...next[existingIdx], type: ruleType };
      setAvoidanceRules(next);
    } else {
      const newRule: AvoidanceRule = {
        id: `rule_${Date.now()}_${avoidanceRules.length + 1}`,
        studentAId: ruleA,
        studentBId: ruleB,
        type: ruleType,
      };
      setAvoidanceRules([...avoidanceRules, newRule]);
    }
    setRuleA('');
    setRuleB('');
  };

  const handleUpdateRuleType = (id: string, nextType: AvoidanceRuleType) => {
    setAvoidanceRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, type: nextType } : r))
    );
  };

  const handleDeleteRule = (id: string) => {
    setAvoidanceRules(avoidanceRules.filter((r) => r.id !== id));
  };

  const handleAddRowPreference = () => {
    if (!prefStudentId) return;
    const existingIdx = rowPreferences.findIndex((p) => p.studentId === prefStudentId);
    if (existingIdx >= 0) {
      const next = [...rowPreferences];
      next[existingIdx] = { ...next[existingIdx], zone: prefZone };
      setRowPreferences(next);
    } else {
      setRowPreferences([
        ...rowPreferences,
        {
          id: `pref_${Date.now()}_${rowPreferences.length + 1}`,
          studentId: prefStudentId,
          zone: prefZone,
        },
      ]);
    }
    setPrefStudentId('');
  };

  const handleUpdateRowPreference = (id: string, zone: RowPreferenceZone) => {
    setRowPreferences((prev) => prev.map((p) => (p.id === id ? { ...p, zone } : p)));
  };

  const handleDeleteRowPreference = (id: string) => {
    setRowPreferences((prev) => prev.filter((p) => p.id !== id));
  };

  const currentFrontTwoStudentIds = (() => {
    const ids: string[] = [];
    const seen = new Set<string>();
    const maxRow = Math.min(2, classData.seats.length);
    for (let r = 0; r < maxRow; r++) {
      const rowCells = classData.seats[r] || [];
      for (const cell of rowCells) {
        if (cell.studentId && !cell.locked && !seen.has(cell.studentId)) {
          seen.add(cell.studentId);
          ids.push(cell.studentId);
        }
      }
    }
    return ids;
  })();

  const handleToggleDraftExclRow = (rowIdx: number) => {
    setExclSelectedRows((prev) =>
      prev.includes(rowIdx)
        ? prev.filter((r) => r !== rowIdx)
        : [...prev, rowIdx].sort((a, b) => a - b)
    );
  };

  const handleAddExcludedRows = () => {
    if (!exclStudentId) return;
    const validRows = exclSelectedRows.filter((r) => r >= 0 && r < rows);
    if (validRows.length === 0) return;
    setExcludedRowsByStudent((prev) => ({
      ...prev,
      [exclStudentId]: Array.from(new Set(validRows)).sort((a, b) => a - b),
    }));
    setExclStudentId('');
  };

  const handleToggleStudentExcludedRow = (studentId: string, rowIdx: number) => {
    setExcludedRowsByStudent((prev) => {
      const current = prev[studentId] || [];
      const nextRows = current.includes(rowIdx)
        ? current.filter((r) => r !== rowIdx)
        : [...current, rowIdx].sort((a, b) => a - b);
      const nextMap = { ...prev };
      if (nextRows.length === 0) {
        delete nextMap[studentId];
      } else {
        nextMap[studentId] = nextRows;
      }
      return nextMap;
    });
  };

  const handleDeleteStudentExcludedRows = (studentId: string) => {
    setExcludedRowsByStudent((prev) => {
      const next = { ...prev };
      delete next[studentId];
      return next;
    });
  };

  const handleImportFrontTwoRows = () => {
    if (currentFrontTwoStudentIds.length === 0) return;
    const targetRows = rows >= 2 ? [0, 1] : [0];
    setExcludedRowsByStudent((prev) => {
      const next = { ...prev };
      currentFrontTwoStudentIds.forEach((sid) => {
        const merged = Array.from(new Set([...(next[sid] || []), ...targetRows])).sort(
          (a, b) => a - b
        );
        next[sid] = merged;
      });
      return next;
    });
  };

  const assignStudentToPreCell = (studentId: string, targetRow: number, targetCol: number) => {
    if (!canManagePreAssignments || !studentId) return;
    if (targetRow < 0 || targetRow >= rows || targetCol < 0 || targetCol >= cols) {
      setPreAssignMessage('指定座標超出目前教室行列範圍。');
      return;
    }
    const existingCell = classData.seats[targetRow]?.[targetCol];
    if (existingCell && (existingCell.isAisle || existingCell.isEmpty)) {
      setPreAssignMessage(`第 ${targetRow + 1} 排第 ${targetCol + 1} 欄目前為走道或空位，無法指定入座。`);
      return;
    }
    setPreAssignMessage(null);
    setDraftAssignments((prev) => {
      const sourceItem = prev.find((item) => item.studentId === studentId);
      const occupantItem = prev.find((item) => item.row === targetRow && item.col === targetCol);
      if (occupantItem && occupantItem.studentId === studentId) {
        return prev;
      }
      const next = prev.filter(
        (item) => item.studentId !== studentId && !(item.row === targetRow && item.col === targetCol)
      );
      next.push({ studentId, row: targetRow, col: targetCol });
      if (sourceItem && occupantItem) {
        next.push({
          studentId: occupantItem.studentId,
          row: sourceItem.row,
          col: sourceItem.col,
        });
      }
      return next;
    });
  };

  const handleVisualCellClick = (r: number, c: number) => {
    const existingCell = classData.seats[r]?.[c];
    if (existingCell && (existingCell.isAisle || existingCell.isEmpty)) {
      return;
    }
    const occupant = draftAssignments.find((item) => item.row === r && item.col === c);

    if (selectedPreStudentId) {
      if (occupant && occupant.studentId === selectedPreStudentId) {
        setSelectedPreStudentId(null);
        return;
      }
      assignStudentToPreCell(selectedPreStudentId, r, c);
      setSelectedPreStudentId(null);
      return;
    }

    if (occupant) {
      setSelectedPreStudentId(occupant.studentId);
    }
  };

  const handleVisualCellDrop = (r: number, c: number, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverPreCell(null);
    const draggedStudentId = e.dataTransfer.getData('text/plain');
    if (!draggedStudentId) return;
    assignStudentToPreCell(draggedStudentId, r, c);
    setSelectedPreStudentId(null);
  };

  const handleRemoveDraftPreAssignment = (studentId: string) => {
    setDraftAssignments((prev) => prev.filter((item) => item.studentId !== studentId));
    if (selectedPreStudentId === studentId) {
      setSelectedPreStudentId(null);
    }
  };

  const handleSavePreAssignmentPreset = () => {
    if (!canManagePreAssignments) return;
    if (draftAssignments.length === 0) {
      setPreAssignMessage('請先在座位圖上至少指定一位學生的位置後再儲存紀錄。');
      return;
    }
    setPreAssignMessage(null);
    const cleanedAssignments = draftAssignments.filter(
      (item) => item.row >= 0 && item.row < rows && item.col >= 0 && item.col < cols
    );
    if (cleanedAssignments.length === 0) {
      setPreAssignMessage('所有指定位置皆超出目前矩陣範圍。');
      return;
    }

    if (editingPresetId) {
      setPreAssignmentPresets((prev) =>
        prev.map((preset) =>
          preset.id === editingPresetId
            ? {
                ...preset,
                note: presetNote.trim() || undefined,
                assignments: cleanedAssignments,
              }
            : preset
        )
      );
      setEditingPresetId(null);
    } else {
      const newPreset: PreAssignmentPreset = {
        id: `pre_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        note: presetNote.trim() || undefined,
        assignments: cleanedAssignments,
      };
      setPreAssignmentPresets((prev) => [newPreset, ...prev]);
    }
    setPresetNote('');
    setDraftAssignments([]);
    setSelectedPreStudentId(null);
  };

  const handleEditPreAssignmentPreset = (preset: PreAssignmentPreset) => {
    setEditingPresetId(preset.id);
    setPresetNote(preset.note || '');
    setDraftAssignments(preset.assignments.map((item) => ({ ...item })));
    setSelectedPreStudentId(null);
    setPreAssignMessage(null);
  };

  const handleCancelEditPreset = () => {
    setEditingPresetId(null);
    setPresetNote('');
    setDraftAssignments([]);
    setSelectedPreStudentId(null);
    setPreAssignMessage(null);
  };

  const handleDeletePreAssignmentPreset = (presetId: string) => {
    setPreAssignmentPresets((prev) => prev.filter((p) => p.id !== presetId));
    if (editingPresetId === presetId) {
      handleCancelEditPreset();
    }
  };

  const handleSave = () => {
    const finalYear = `${selectedYear}學年度${selectedSemester}`;

    let newSeats: SeatCell[][] = classData.seats;
    if (rows !== classData.rows || cols !== classData.cols) {
      newSeats = [];
      for (let r = 0; r < rows; r++) {
        const rowArr: SeatCell[] = [];
        for (let c = 0; c < cols; c++) {
          if (classData.seats[r] && classData.seats[r][c]) {
            rowArr.push(classData.seats[r][c]);
          } else {
            rowArr.push({
              id: `seat_${r}_${c}`,
              row: r,
              col: c,
              studentId: null,
              isAisle: false,
              isEmpty: false,
              locked: false,
            });
          }
        }
        newSeats.push(rowArr);
      }
    }

    const sanitizedExcludedRows: Record<string, number[]> = {};
    Object.entries(excludedRowsByStudent).forEach(([sid, rowArr]) => {
      const valid = Array.from(new Set((rowArr || []).filter((r) => r >= 0 && r < rows))).sort(
        (a, b) => a - b
      );
      if (valid.length > 0) {
        sanitizedExcludedRows[sid] = valid;
      }
    });

    const effectivePresets: PreAssignmentPreset[] = (() => {
      if (!canManagePreAssignments) {
        return classData.preAssignmentPresets || [];
      }
      const next = [...preAssignmentPresets];
      if (draftAssignments.length > 0) {
        const cleanedDraft = draftAssignments.filter(
          (item) => item.row >= 0 && item.row < rows && item.col >= 0 && item.col < cols
        );
        if (cleanedDraft.length > 0) {
          if (editingPresetId) {
            const idx = next.findIndex((p) => p.id === editingPresetId);
            if (idx >= 0) {
              next[idx] = {
                ...next[idx],
                note: presetNote.trim() || undefined,
                assignments: cleanedDraft,
              };
            }
          } else {
            next.unshift({
              id: `pre_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              createdAt: new Date().toISOString(),
              note: presetNote.trim() || undefined,
              assignments: cleanedDraft,
            });
          }
        }
      }
      return next
        .map((preset) => ({
          ...preset,
          assignments: (preset.assignments || []).filter(
            (item) => item.row >= 0 && item.row < rows && item.col >= 0 && item.col < cols
          ),
        }))
        .filter((preset) => preset.assignments.length > 0);
    })();

    const sanitizedPresets: PreAssignmentPreset[] = effectivePresets;

    const updated: ClassData = {
      ...classData,
      name: name.trim() || classData.name,
      academicYear: finalYear,
      grade,
      notificationTime: notificationTime.trim() || undefined,
      rows,
      cols,
      seats: newSeats,
      avoidanceRules,
      rowPreferences,
      excludedRowsByStudent: sanitizedExcludedRows,
      preAssignmentPresets: sanitizedPresets,
      updatedAt: new Date().toISOString(),
    };

    if (onSaveClassSettings) {
      onSaveClassSettings(updated);
    }
    if (onSaveSettings) {
      onSaveSettings(
        name.trim() || classData.name,
        finalYear,
        grade,
        rows,
        cols,
        avoidanceRules,
        rowPreferences
      );
    }
    onClose();
  };

  const RECENT_ACADEMIC_YEARS = ['115', '116', '117'];
  const SEMESTERS = ['第1學期', '第2學期'];
  const GRADE_STAGES = [
    { group: '國小', grades: ['一年級', '二年級', '三年級', '四年級', '五年級', '六年級'] },
    { group: '國中', grades: ['七年級', '八年級', '九年級'] },
    { group: '高中職', grades: ['高一', '高二', '高三'] },
    { group: '大專院校', grades: ['大一', '大二', '大三', '大四', '研究所'] },
  ];

  const tabs = [
    { id: 'dimension', label: '矩陣維度設定' },
    { id: 'basic', label: '班級基本資訊' },
    { id: 'rules', label: '排位規則設定' },
    ...(canManagePreAssignments ? [{ id: 'pre_assign', label: '預先排位設定' }] : []),
  ];

  const sortedPresets = [...preAssignmentPresets].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const draftByCoord = new Map<string, PreAssignmentItem>();
  const draftByStudentId = new Map<string, PreAssignmentItem>();
  draftAssignments.forEach((item) => {
    draftByCoord.set(`${item.row}_${item.col}`, item);
    draftByStudentId.set(item.studentId, item);
  });

  const filteredPreStudents = sortedStudents.filter((s) => {
    if (preStudentFilter === 'unassigned' && draftByStudentId.has(s.id)) {
      return false;
    }
    const q = preStudentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      String(s.seatNumber).includes(q) ||
      String(s.seatNumber).padStart(2, '0').includes(q)
    );
  });

  const preAssignRowIndices =
    preAssignPerspective === 'student'
      ? Array.from({ length: rows }, (_, i) => i)
      : Array.from({ length: rows }, (_, i) => rows - 1 - i);
  const preAssignColIndices =
    preAssignPerspective === 'student'
      ? Array.from({ length: cols }, (_, i) => cols - 1 - i)
      : Array.from({ length: cols }, (_, i) => i);

  const selectedPreStudent = selectedPreStudentId
    ? classData.students.find((s) => s.id === selectedPreStudentId) || null
    : null;

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title="班級基本設定"
      maxWidth={activeTab === 'pre_assign' ? 'max-w-5xl' : 'max-w-2xl'}
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onConfirm={handleSave}
      confirmText="確定儲存"
      cancelText="取消"
    >
      {activeTab === 'dimension' && (
        <div className="space-y-4 text-xs text-slate-800">
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2.5">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Grid className="w-4 h-4 text-blue-600" />
              <span>常用標準矩陣配置（點擊直接切換）</span>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {PRESET_MATRICES.map((preset) => {
                const isSelected = rows === preset.r && cols === preset.c;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setRows(preset.r);
                      setCols(preset.c);
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300 shadow-2xs'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
            <div className="text-xs font-bold text-slate-800">
              自訂橫排與直欄維度（點擊微調）
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col items-center">
                <span className="font-semibold text-slate-700 mb-2.5">橫排數量 (Rows)</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={rows <= 2}
                    onClick={() => setRows((prev) => Math.max(2, prev - 1))}
                    className="w-8 h-8 flex items-center justify-center bg-white border border-slate-300 hover:bg-slate-100 rounded-lg font-bold text-slate-800 disabled:opacity-40 cursor-pointer shadow-2xs transition-colors"
                  >
                    -
                  </button>
                  <span className="font-mono text-lg font-bold text-blue-700 w-16 text-center tabular-nums">
                    {rows} 排
                  </span>
                  <button
                    type="button"
                    disabled={rows >= 12}
                    onClick={() => setRows((prev) => Math.min(12, prev + 1))}
                    className="w-8 h-8 flex items-center justify-center bg-white border border-slate-300 hover:bg-slate-100 rounded-lg font-bold text-slate-800 disabled:opacity-40 cursor-pointer shadow-2xs transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col items-center">
                <span className="font-semibold text-slate-700 mb-2.5">直欄數量 (Cols)</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={cols <= 2}
                    onClick={() => setCols((prev) => Math.max(2, prev - 1))}
                    className="w-8 h-8 flex items-center justify-center bg-white border border-slate-300 hover:bg-slate-100 rounded-lg font-bold text-slate-800 disabled:opacity-40 cursor-pointer shadow-2xs transition-colors"
                  >
                    -
                  </button>
                  <span className="font-mono text-lg font-bold text-blue-700 w-16 text-center tabular-nums">
                    {cols} 欄
                  </span>
                  <button
                    type="button"
                    disabled={cols >= 12}
                    onClick={() => setCols((prev) => Math.min(12, prev + 1))}
                    className="w-8 h-8 flex items-center justify-center bg-white border border-slate-300 hover:bg-slate-100 rounded-lg font-bold text-slate-800 disabled:opacity-40 cursor-pointer shadow-2xs transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="text-center text-xs font-semibold text-slate-600 mt-2 tabular-nums">
              目前教室總座位容量：<strong className="text-blue-700">{rows * cols}</strong> 個座位
            </div>
          </div>
        </div>
      )}

      {activeTab === 'basic' && (
        <div className="space-y-4 text-xs text-slate-800">
          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3.5">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Settings className="w-4 h-4 text-blue-600" />
              <span>班級識別基本資料</span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                班級名稱 *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  學年度
                </label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                >
                  {RECENT_ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  學期
                </label>
                <select
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                >
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  學籍年級
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                >
                  {GRADE_STAGES.map((g) => (
                    <optgroup key={g.group} label={g.group}>
                      {g.grades.map((gr) => (
                        <option key={gr} value={gr}>
                          {gr}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="border border-indigo-100 bg-[#f8fbff] rounded-xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">班級共同管理人員</h4>
                  <p className="text-[11px] text-slate-500">
                    主要所有人可自由指定多位系統使用者共同維護此班級
                  </p>
                </div>
              </div>

              <span className="text-xs font-semibold text-indigo-700 tabular-nums">
                目前已指定 {classData.coManagerIds?.length || 0} 位共同管理者
              </span>
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed bg-white/80 p-2.5 rounded-lg border border-blue-50">
              主要所有人永遠具備本班級之最高管理權限。被指定為共同管理者之教師登入後，可直接在名下看見本班級，並進行日常排座維護與學生名單管理。
            </p>

            <div className="flex items-center justify-end pt-1">
              {onOpenCoManagers && (
                <button
                  type="button"
                  onClick={onOpenCoManagers}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>設定共同管理者</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'rules' && (
        <div className="space-y-4 text-xs text-slate-800">
          <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
            <Lock className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
            <span>
              本分頁所有設定僅供導師維護並即時同步至全系統（含抽座位、自選座位與系統隨機分配）。課堂投影、座位表、學生名單與列印報表皆不會顯示任何規則文字或提醒。
            </span>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>學生相鄰避讓規則（幾號不要跟幾號坐在一起）</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                已設定 {avoidanceRules.length} 條
              </span>
            </div>

            <div className="grid grid-cols-12 gap-2 pt-0.5 items-end">
              <div className="col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  學生 A
                </label>
                <select
                  value={ruleA}
                  onChange={(e) => setRuleA(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">-- 選擇學生 --</option>
                  {sortedStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      #{String(s.seatNumber).padStart(2, '0')} {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  學生 B
                </label>
                <select
                  value={ruleB}
                  onChange={(e) => setRuleB(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">-- 選擇學生 --</option>
                  {sortedStudents.map((s) => (
                    <option key={s.id} value={s.id} disabled={s.id === ruleA}>
                      #{String(s.seatNumber).padStart(2, '0')} {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-4">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  避讓範圍
                </label>
                <select
                  value={ruleType}
                  onChange={(e) => setRuleType(e.target.value as AvoidanceRuleType)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  {AVOIDANCE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-2">
                <button
                  type="button"
                  onClick={handleAddRule}
                  disabled={!ruleA || !ruleB || ruleA === ruleB}
                  className="w-full px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>加入</span>
                </button>
              </div>
            </div>

            {avoidanceRules.length === 0 ? (
              <div className="text-slate-400 text-center py-3 text-xs border-t border-slate-100">
                尚未設定任何相鄰避讓規則。
              </div>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pt-2 border-t border-slate-100">
                {avoidanceRules.map((rule) => {
                  const sA = classData.students.find((s) => s.id === rule.studentAId);
                  const sB = classData.students.find((s) => s.id === rule.studentBId);
                  return (
                    <div
                      key={rule.id}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                    >
                      <span className="truncate text-slate-800">
                        <strong className="font-mono tabular-nums text-slate-500 mr-1">
                          #{sA ? String(sA.seatNumber).padStart(2, '0') : '--'}
                        </strong>
                        <strong>{sA ? sA.name : rule.studentAId}</strong>
                        <span className="mx-1.5 text-slate-400">×</span>
                        <strong className="font-mono tabular-nums text-slate-500 mr-1">
                          #{sB ? String(sB.seatNumber).padStart(2, '0') : '--'}
                        </strong>
                        <strong>{sB ? sB.name : rule.studentBId}</strong>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          value={rule.type}
                          onChange={(e) =>
                            handleUpdateRuleType(rule.id, e.target.value as AvoidanceRuleType)
                          }
                          aria-label={getAvoidanceRuleLabel(rule.type)}
                          className="bg-white border border-slate-200 rounded-md px-2 py-1 text-[11px] font-medium text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
                        >
                          {AVOIDANCE_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 cursor-pointer transition-colors"
                          title="刪除規則"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <ArrowUpDown className="w-4 h-4 text-blue-600 shrink-0" />
                <span>學生前排／後排區域偏好（依目前 {rows} 排動態切分）</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                已設定 {rowPreferences.length} 位
              </span>
            </div>

            <div className="grid grid-cols-12 gap-2 pt-0.5 items-end">
              <div className="col-span-5">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  選擇學生
                </label>
                <select
                  value={prefStudentId}
                  onChange={(e) => setPrefStudentId(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">-- 選擇學生 --</option>
                  {sortedStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      #{String(s.seatNumber).padStart(2, '0')} {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-5">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  建議座位區域
                </label>
                <select
                  value={prefZone}
                  onChange={(e) => setPrefZone(e.target.value as RowPreferenceZone)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  {rowZoneOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-2">
                <button
                  type="button"
                  onClick={handleAddRowPreference}
                  disabled={!prefStudentId}
                  className="w-full px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>加入</span>
                </button>
              </div>
            </div>

            {rowPreferences.length === 0 ? (
              <div className="text-slate-400 text-center py-3 text-xs border-t border-slate-100">
                尚未設定任何學生的前排／後排區域偏好。
              </div>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pt-2 border-t border-slate-100">
                {rowPreferences.map((pref) => {
                  const st = classData.students.find((s) => s.id === pref.studentId);
                  return (
                    <div
                      key={pref.id}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                    >
                      <span className="truncate text-slate-800">
                        <strong className="font-mono tabular-nums text-slate-500 mr-1.5">
                          #{st ? String(st.seatNumber).padStart(2, '0') : '--'}
                        </strong>
                        <strong>{st ? st.name : pref.studentId}</strong>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          value={pref.zone}
                          onChange={(e) =>
                            handleUpdateRowPreference(
                              pref.id,
                              e.target.value as RowPreferenceZone
                            )
                          }
                          className="bg-white border border-slate-200 rounded-md px-2 py-1 text-[11px] font-medium text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
                        >
                          {rowZoneOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleDeleteRowPreference(pref.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 cursor-pointer transition-colors"
                          title="刪除偏好"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldBan className="w-4 h-4 text-slate-700 shrink-0" />
                <span>指定排數避開（設定學生不安排至特定排數）</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentFrontTwoStudentIds.length === 0}
                  onClick={handleImportFrontTwoRows}
                  className="px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 text-blue-700 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  一鍵帶入目前第 1、2 排學生（{currentFrontTwoStudentIds.length} 人）
                </button>
                {Object.keys(excludedRowsByStudent).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExcludedRowsByStudent({})}
                    className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-slate-600 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>全部清空</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 pt-0.5 items-end">
              <div className="col-span-4">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  選擇學生
                </label>
                <select
                  value={exclStudentId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setExclStudentId(nextId);
                    if (nextId && excludedRowsByStudent[nextId]?.length) {
                      setExclSelectedRows(excludedRowsByStudent[nextId]);
                    }
                  }}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">-- 選擇學生 --</option>
                  {sortedStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      #{String(s.seatNumber).padStart(2, '0')} {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-6">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  勾選避開之排數（第 1 排最靠近講台）
                </label>
                <div className="flex items-center gap-1 flex-wrap">
                  {Array.from({ length: rows }, (_, rIdx) => {
                    const active = exclSelectedRows.includes(rIdx);
                    return (
                      <button
                        key={rIdx}
                        type="button"
                        onClick={() => handleToggleDraftExclRow(rIdx)}
                        className={`px-2 py-1 rounded-md border text-[11px] font-semibold font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {rIdx + 1}排
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="col-span-2">
                <button
                  type="button"
                  onClick={handleAddExcludedRows}
                  disabled={!exclStudentId || exclSelectedRows.length === 0}
                  className="w-full px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>套用</span>
                </button>
              </div>
            </div>

            {Object.keys(excludedRowsByStudent).length === 0 ? (
              <div className="text-slate-400 text-center py-3 text-xs border-t border-slate-100">
                尚未設定任何學生的指定排數避開。
              </div>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pt-2 border-t border-slate-100">
                {Object.entries(excludedRowsByStudent)
                  .sort(([idA], [idB]) => {
                    const sA = classData.students.find((s) => s.id === idA)?.seatNumber ?? 999;
                    const sB = classData.students.find((s) => s.id === idB)?.seatNumber ?? 999;
                    return sA - sB;
                  })
                  .map(([sid, rowList]) => {
                    const st = classData.students.find((s) => s.id === sid);
                    return (
                      <div
                        key={sid}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                      >
                        <span className="truncate text-slate-800 shrink-0">
                          <strong className="font-mono tabular-nums text-slate-500 mr-1.5">
                            #{st ? String(st.seatNumber).padStart(2, '0') : '--'}
                          </strong>
                          <strong>{st ? st.name : sid}</strong>
                        </span>

                        <div className="flex items-center gap-1 flex-wrap justify-end">
                          {Array.from({ length: rows }, (_, rIdx) => {
                            const active = (rowList || []).includes(rIdx);
                            return (
                              <button
                                key={rIdx}
                                type="button"
                                onClick={() => handleToggleStudentExcludedRow(sid, rIdx)}
                                className={`px-1.5 py-0.5 rounded border text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-blue-600 border-blue-600 text-white'
                                    : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700'
                                }`}
                              >
                                {rIdx + 1}排
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => handleDeleteStudentExcludedRows(sid)}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 cursor-pointer transition-colors ml-1"
                            title="移除此學生排數避開"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {onOpenTransferOwnership && (
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-amber-600" />
                  <span>班級管理權限移轉</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  將此班級的擁有權移交給其他任課教師或導師（需輸入本人密碼二次驗證）
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTransferOwnership();
                }}
                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <span>移轉管理權...</span>
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'pre_assign' && canManagePreAssignments && (
        <div className="space-y-4 text-xs text-slate-800">
          <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed flex items-center justify-between gap-3 flex-wrap">
            <span>
              點擊左側學生再點選右側座位，或直接將學生拖曳至目標座位格即可配置；於抽籤模式按 <span className="font-mono font-semibold text-slate-800">F8</span> 選取紀錄套用（排除規則維持第一優先）。
            </span>
            <button
              type="button"
              onClick={() =>
                setPreAssignPerspective((prev) => (prev === 'student' ? 'teacher' : 'student'))
              }
              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-blue-600" />
              <span>{preAssignPerspective === 'student' ? '學生視角（講台在上）' : '導師視角（講台在下）'}</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3.5">
            <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 min-w-0">
                <BookmarkCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">
                  {editingPresetId ? '編輯預先排位紀錄' : '可視化預先排位配置'}
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-[11px] font-mono tabular-nums text-blue-700 font-semibold whitespace-nowrap">
                  已指定 {draftAssignments.length} / {sortedStudents.length} 位
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  value={presetNote}
                  onChange={(e) => setPresetNote(e.target.value)}
                  placeholder="備註（選填，如：期中考調整）"
                  className="w-52 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500"
                />
                {draftAssignments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftAssignments([]);
                      setSelectedPreStudentId(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-slate-600 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>清空盤面</span>
                  </button>
                )}
                {editingPresetId && (
                  <button
                    type="button"
                    onClick={handleCancelEditPreset}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    取消編輯
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSavePreAssignmentPreset}
                  disabled={draftAssignments.length === 0}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingPresetId ? '更新此筆紀錄' : '儲存為新紀錄'}</span>
                </button>
              </div>
            </div>

            {preAssignMessage && (
              <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5">
                {preAssignMessage}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-4 border border-slate-200 rounded-xl bg-slate-50/70 p-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">學生名單</span>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setPreStudentFilter('all')}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                        preStudentFilter === 'all'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      全部
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreStudentFilter('unassigned')}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                        preStudentFilter === 'unassigned'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      未指定
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={preStudentSearch}
                    onChange={(e) => setPreStudentSearch(e.target.value)}
                    placeholder="搜尋座號或姓名..."
                    className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                {selectedPreStudent && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-300 text-[11px] text-blue-900">
                    <span className="truncate font-semibold">
                      待放置：#{String(selectedPreStudent.seatNumber).padStart(2, '0')} {selectedPreStudent.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedPreStudentId(null)}
                      className="text-blue-600 hover:text-blue-900 cursor-pointer shrink-0 font-semibold"
                    >
                      取消
                    </button>
                  </div>
                )}

                <div className="space-y-1 max-h-72 overflow-y-auto pr-0.5">
                  {filteredPreStudents.length === 0 ? (
                    <div className="text-center py-6 text-[11px] text-slate-400">
                      {sortedStudents.length === 0 ? '尚無學生資料' : '查無符合條件的學生'}
                    </div>
                  ) : (
                    filteredPreStudents.map((s) => {
                      const assigned = draftByStudentId.get(s.id);
                      const isSelected = selectedPreStudentId === s.id;
                      return (
                        <div
                          key={s.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', s.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onClick={() =>
                            setSelectedPreStudentId((prev) => (prev === s.id ? null : s.id))
                          }
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors select-none ${
                            isSelected
                              ? 'bg-blue-600 border-blue-600 text-white shadow-2xs'
                              : assigned
                              ? 'bg-blue-50/70 border-blue-200 text-slate-800 hover:border-blue-400'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-blue-300 hover:bg-blue-50/30'
                          }`}
                        >
                          <span className="truncate flex items-center gap-1.5">
                            <span
                              className={`font-mono tabular-nums font-bold ${
                                isSelected ? 'text-blue-100' : 'text-slate-400'
                              }`}
                            >
                              #{String(s.seatNumber).padStart(2, '0')}
                            </span>
                            <span className="font-semibold truncate">{s.name}</span>
                          </span>
                          {assigned && (
                            <div className="flex items-center gap-1 shrink-0">
                              <span
                                className={`font-mono tabular-nums text-[10px] font-semibold ${
                                  isSelected ? 'text-blue-100' : 'text-blue-700'
                                }`}
                              >
                                {assigned.row + 1}排{assigned.col + 1}欄
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveDraftPreAssignment(s.id);
                                }}
                                className={`p-0.5 rounded cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'text-blue-100 hover:text-white'
                                    : 'text-slate-400 hover:text-rose-600'
                                }`}
                                title="移除座位指定"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="lg:col-span-8 border border-slate-200 rounded-xl bg-slate-50/60 p-3.5 space-y-2.5">
                {preAssignPerspective === 'student' && (
                  <div className="flex justify-center">
                    <div className="px-6 py-1 rounded-md bg-slate-800 text-white text-[11px] font-semibold tracking-widest">
                      講台 · 黑板（前方第 1 排）
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <div
                    className="grid gap-1.5 min-w-0"
                    style={{
                      gridTemplateColumns: `44px repeat(${cols}, minmax(0, 1fr))`,
                    }}
                  >
                    <div />
                    {preAssignColIndices.map((cIdx) => (
                      <div
                        key={`col_h_${cIdx}`}
                        className="text-center text-[10px] font-mono tabular-nums font-semibold text-slate-400 pb-0.5"
                      >
                        第 {cIdx + 1} 欄
                      </div>
                    ))}

                    {preAssignRowIndices.map((rIdx) => (
                      <React.Fragment key={`row_g_${rIdx}`}>
                        <div className="flex items-center justify-center text-[10px] font-mono tabular-nums font-semibold text-slate-500">
                          第{rIdx + 1}排
                        </div>
                        {preAssignColIndices.map((cIdx) => {
                          const cell = classData.seats[rIdx]?.[cIdx];
                          const isAisle = Boolean(cell?.isAisle);
                          const isEmptyCell = Boolean(cell?.isEmpty);
                          const assignment = draftByCoord.get(`${rIdx}_${cIdx}`);
                          const assignedStudent = assignment
                            ? classData.students.find((s) => s.id === assignment.studentId)
                            : null;
                          const isDragTarget =
                            dragOverPreCell?.r === rIdx && dragOverPreCell?.c === cIdx;
                          const isSelectedOccupant =
                            Boolean(assignment) &&
                            selectedPreStudentId === assignment?.studentId;

                          if (isAisle) {
                            return (
                              <div
                                key={`cell_${rIdx}_${cIdx}`}
                                className="h-14 rounded-lg border border-dashed border-slate-200 bg-slate-100/60 flex items-center justify-center text-[10px] text-slate-300 font-medium select-none"
                              >
                                走道
                              </div>
                            );
                          }

                          if (isEmptyCell) {
                            return (
                              <div
                                key={`cell_${rIdx}_${cIdx}`}
                                className="h-14 rounded-lg border border-dashed border-slate-300 bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-medium select-none"
                              >
                                空位
                              </div>
                            );
                          }

                          return (
                            <div
                              key={`cell_${rIdx}_${cIdx}`}
                              draggable={Boolean(assignedStudent)}
                              onDragStart={(e) => {
                                if (!assignedStudent) return;
                                e.dataTransfer.setData('text/plain', assignedStudent.id);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragOver={(e) => {
                                e.preventDefault();
                                setDragOverPreCell({ r: rIdx, c: cIdx });
                              }}
                              onDragLeave={() => setDragOverPreCell(null)}
                              onDrop={(e) => handleVisualCellDrop(rIdx, cIdx, e)}
                              onClick={() => handleVisualCellClick(rIdx, cIdx)}
                              className={`h-14 rounded-lg border p-1.5 flex flex-col justify-between relative transition-all cursor-pointer select-none ${
                                isDragTarget
                                  ? 'border-blue-600 bg-blue-100/80 ring-2 ring-blue-400/50'
                                  : isSelectedOccupant
                                  ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                                  : assignedStudent
                                  ? 'border-blue-400 bg-blue-50/90 hover:border-blue-600 text-slate-900'
                                  : selectedPreStudentId
                                  ? 'border-blue-300 bg-white hover:bg-blue-50/50 hover:border-blue-500'
                                  : 'border-slate-200 bg-white hover:border-slate-400'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 leading-none">
                                <span
                                  className={`text-[10px] font-mono tabular-nums ${
                                    isSelectedOccupant
                                      ? 'text-blue-100'
                                      : assignedStudent
                                      ? 'text-blue-700 font-bold'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {assignedStudent
                                    ? `#${String(assignedStudent.seatNumber).padStart(2, '0')}`
                                    : `${rIdx + 1}-${cIdx + 1}`}
                                </span>
                                {assignedStudent && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveDraftPreAssignment(assignedStudent.id);
                                    }}
                                    className={`p-0.5 rounded cursor-pointer transition-colors ${
                                      isSelectedOccupant
                                        ? 'text-blue-100 hover:text-white'
                                        : 'text-slate-400 hover:text-rose-600 hover:bg-white/80'
                                    }`}
                                    title="移除此座位指定"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>

                              <div className="text-center truncate leading-tight">
                                {assignedStudent ? (
                                  <span
                                    className={`text-xs font-bold ${
                                      isSelectedOccupant ? 'text-white' : 'text-slate-900'
                                    }`}
                                  >
                                    {assignedStudent.name}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-300">
                                    {selectedPreStudentId ? '點擊放入' : '隨機空位'}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {preAssignPerspective === 'teacher' && (
                  <div className="flex justify-center pt-1">
                    <div className="px-6 py-1 rounded-md bg-slate-800 text-white text-[11px] font-semibold tracking-widest">
                      講台 · 黑板（前方第 1 排）
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-600 shrink-0" />
                <span>已儲存的預先排位紀錄</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                共 {sortedPresets.length} 筆
              </span>
            </div>

            {sortedPresets.length === 0 ? (
              <div className="text-slate-400 text-center py-4 text-xs border-t border-slate-100">
                尚未建立任何預先排位紀錄。在上方座位圖配置並點擊「儲存為新紀錄」後，記得按下方「確定儲存」寫入本機資料。
              </div>
            ) : (
              <div className="space-y-2 max-h-44 overflow-y-auto pt-2 border-t border-slate-100">
                {sortedPresets.map((preset) => {
                  const isEditing = editingPresetId === preset.id;
                  const summaryText = preset.assignments
                    .slice(0, 5)
                    .map((item) => {
                      const st = classData.students.find((s) => s.id === item.studentId);
                      const label = st
                        ? `#${String(st.seatNumber).padStart(2, '0')} ${st.name}`
                        : item.studentId;
                      return `${label} (${item.row + 1}排${item.col + 1}欄)`;
                    })
                    .join(' · ');
                  const moreCount = Math.max(0, preset.assignments.length - 5);

                  return (
                    <div
                      key={preset.id}
                      className={`p-3 rounded-lg border transition-colors ${
                        isEditing
                          ? 'bg-blue-50/60 border-blue-300'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-xs text-slate-900 font-semibold flex-wrap">
                            <span className="font-mono tabular-nums">
                              {formatPresetTimestamp(preset.createdAt)}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="tabular-nums text-blue-700">
                              指定 {preset.assignments.length} 位
                            </span>
                            {preset.note && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span className="text-slate-700 font-medium truncate">
                                  {preset.note}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {summaryText}
                            {moreCount > 0 ? ` 等共 ${preset.assignments.length} 筆` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEditPreAssignmentPreset(preset)}
                            className="px-2 py-1 rounded text-[11px] font-semibold text-blue-700 hover:bg-blue-50 border border-transparent hover:border-blue-200 cursor-pointer transition-colors flex items-center gap-1 whitespace-nowrap"
                            title="載入至上方座位圖檢視與編輯"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>載入座位圖</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePreAssignmentPreset(preset.id)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                            title="刪除此紀錄"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
