import {
  AvoidanceRule,
  AvoidanceRuleType,
  PreAssignmentItem,
  RowPreferenceZone,
  SeatCell,
  Student,
  StudentRowPreference,
} from '../types/seating';
import { cryptoRandomInt, cryptoShuffle } from '../utils/fairRandom';

export interface AvoidanceTypeOption {
  value: AvoidanceRuleType;
  label: string;
  shortLabel: string;
  description: string;
}

export const AVOIDANCE_TYPE_OPTIONS: AvoidanceTypeOption[] = [
  {
    value: 'no_orthogonal',
    label: '前後左右皆不相鄰',
    shortLabel: '前後左右不相鄰',
    description: '上、下、左、右四個方向皆不可相鄰',
  },
  {
    value: 'no_surrounding',
    label: '周圍八格皆不相鄰（含斜對面）',
    shortLabel: '周圍八格不相鄰',
    description: '前後左右與四個斜對角皆不可相鄰',
  },
  {
    value: 'no_diagonal',
    label: '僅斜對面不相鄰',
    shortLabel: '斜對面不相鄰',
    description: '四個斜對角位置不可相鄰',
  },
  {
    value: 'cannot_be_adjacent',
    label: '僅左右不相鄰',
    shortLabel: '左右不相鄰',
    description: '同一排左右相鄰座位不可同坐',
  },
  {
    value: 'cannot_be_front_back',
    label: '僅前後不相鄰',
    shortLabel: '前後不相鄰',
    description: '同一欄前後相鄰座位不可同坐',
  },
];

export function getAvoidanceRuleLabel(type: AvoidanceRuleType): string {
  const found = AVOIDANCE_TYPE_OPTIONS.find((opt) => opt.value === type);
  return found ? found.label : '前後左右皆不相鄰';
}

export function getAvoidanceRuleShortLabel(type: AvoidanceRuleType): string {
  const found = AVOIDANCE_TYPE_OPTIONS.find((opt) => opt.value === type);
  return found ? found.shortLabel : '前後左右不相鄰';
}

export function getRowZoneRanges(totalRows: number): {
  frontRows: number[];
  backRows: number[];
  frontEndRowNumber: number;
  backStartRowNumber: number;
} {
  const safeTotal = Math.max(1, totalRows);
  const frontCount = Math.max(1, Math.ceil(safeTotal / 2));
  const frontRows = Array.from({ length: frontCount }, (_, i) => i);
  const backRows =
    safeTotal > frontCount
      ? Array.from({ length: safeTotal - frontCount }, (_, i) => frontCount + i)
      : [safeTotal - 1];

  return {
    frontRows,
    backRows,
    frontEndRowNumber: frontCount,
    backStartRowNumber: safeTotal > frontCount ? frontCount + 1 : safeTotal,
  };
}

export function isRowInPreferredZone(
  rowIndex: number,
  totalRows: number,
  zone: RowPreferenceZone
): boolean {
  const safeTotal = Math.max(1, totalRows);
  const { frontRows, backRows } = getRowZoneRanges(safeTotal);
  switch (zone) {
    case 'front':
      return frontRows.includes(rowIndex);
    case 'back':
      return backRows.includes(rowIndex);
    case 'first_row':
      return rowIndex === 0;
    case 'last_row':
      return rowIndex === safeTotal - 1;
    default:
      return true;
  }
}

export function getRowZoneOptions(totalRows: number): Array<{
  value: RowPreferenceZone;
  label: string;
  shortLabel: string;
}> {
  const safeTotal = Math.max(1, totalRows);
  const { frontEndRowNumber, backStartRowNumber } = getRowZoneRanges(safeTotal);
  const frontRangeText =
    frontEndRowNumber === 1 ? '第 1 排' : `第 1～${frontEndRowNumber} 排`;
  const backRangeText =
    backStartRowNumber === safeTotal
      ? `第 ${safeTotal} 排`
      : `第 ${backStartRowNumber}～${safeTotal} 排`;

  return [
    {
      value: 'front',
      label: `前排（${frontRangeText}）`,
      shortLabel: '偏好前排',
    },
    {
      value: 'back',
      label: `後排（${backRangeText}）`,
      shortLabel: '偏好後排',
    },
    {
      value: 'first_row',
      label: '優先第 1 排',
      shortLabel: '優先第1排',
    },
    {
      value: 'last_row',
      label: `優先最後一排（第 ${safeTotal} 排）`,
      shortLabel: '優先最後排',
    },
  ];
}

export function getRowZoneLabel(zone: RowPreferenceZone, totalRows: number): string {
  const opt = getRowZoneOptions(totalRows).find((o) => o.value === zone);
  return opt ? opt.label : '前排';
}

export function getRowZoneShortLabel(zone: RowPreferenceZone): string {
  switch (zone) {
    case 'front':
      return '偏好前排';
    case 'back':
      return '偏好後排';
    case 'first_row':
      return '優先第1排';
    case 'last_row':
      return '優先最後排';
    default:
      return '';
  }
}

export function isAvoidanceConflict(
  posA: { r: number; c: number },
  posB: { r: number; c: number },
  type: AvoidanceRuleType
): boolean {
  const rowDiff = Math.abs(posA.r - posB.r);
  const colDiff = Math.abs(posA.c - posB.c);
  if (rowDiff === 0 && colDiff === 0) return false;

  switch (type) {
    case 'no_orthogonal':
      return (rowDiff === 1 && colDiff === 0) || (rowDiff === 0 && colDiff === 1);
    case 'no_surrounding':
      return rowDiff <= 1 && colDiff <= 1;
    case 'no_diagonal':
      return rowDiff === 1 && colDiff === 1;
    case 'cannot_be_adjacent':
      return rowDiff === 0 && colDiff === 1;
    case 'cannot_be_front_back':
      return rowDiff === 1 && colDiff === 0;
    default:
      return (rowDiff === 1 && colDiff === 0) || (rowDiff === 0 && colDiff === 1);
  }
}

export interface SeatEvaluationResult {
  avoidanceConflicts: Array<{
    rule: AvoidanceRule;
    otherStudentId: string;
    otherStudentName: string;
    otherSeatNumber: number;
  }>;
  isRowExcluded: boolean;
  violatesRowPreference: boolean;
  preferredZone?: RowPreferenceZone;
  hardBlocked: boolean;
  reasons: string[];
}

export function evaluateSeatForStudent(params: {
  studentId: string;
  row: number;
  col: number;
  seats: SeatCell[][];
  students: Student[];
  avoidanceRules: AvoidanceRule[];
  rowPreferences: StudentRowPreference[];
  excludedRowsByStudent?: Record<string, number[]>;
}): SeatEvaluationResult {
  const {
    studentId,
    row,
    col,
    seats,
    students,
    avoidanceRules,
    rowPreferences,
    excludedRowsByStudent,
  } = params;

  const totalRows = seats.length;
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const reasons: string[] = [];

  const seatedPositions = new Map<string, { r: number; c: number }>();
  seats.forEach((seatRow, rIdx) => {
    seatRow?.forEach((cell, cIdx) => {
      if (cell.studentId && cell.studentId !== studentId) {
        seatedPositions.set(cell.studentId, { r: rIdx, c: cIdx });
      }
    });
  });

  const avoidanceConflicts: SeatEvaluationResult['avoidanceConflicts'] = [];
  for (const rule of avoidanceRules) {
    let otherId: string | null = null;
    if (rule.studentAId === studentId) otherId = rule.studentBId;
    else if (rule.studentBId === studentId) otherId = rule.studentAId;

    if (!otherId) continue;
    const otherPos = seatedPositions.get(otherId);
    if (!otherPos) continue;

    if (isAvoidanceConflict({ r: row, c: col }, otherPos, rule.type)) {
      const otherStudent = studentMap.get(otherId);
      const otherName = otherStudent?.name || '指定學生';
      const otherSeatNum = otherStudent?.seatNumber ?? 0;
      avoidanceConflicts.push({
        rule,
        otherStudentId: otherId,
        otherStudentName: otherName,
        otherSeatNumber: otherSeatNum,
      });
      reasons.push(
        `與 #${String(otherSeatNum).padStart(2, '0')} ${otherName} 違反「${getAvoidanceRuleShortLabel(rule.type)}」規則`
      );
    }
  }

  const excludedRows = excludedRowsByStudent?.[studentId] || [];
  const isRowExcluded = excludedRows.includes(row);
  if (isRowExcluded) {
    reasons.push(`第 ${row + 1} 排為本次設定避開之排數`);
  }

  const pref = rowPreferences.find((p) => p.studentId === studentId);
  const preferredZone = pref?.zone;
  const violatesRowPreference = preferredZone
    ? !isRowInPreferredZone(row, totalRows, preferredZone)
    : false;
  if (violatesRowPreference && preferredZone) {
    reasons.push(`未位於偏好區域：${getRowZoneLabel(preferredZone, totalRows)}`);
  }

  return {
    avoidanceConflicts,
    isRowExcluded,
    violatesRowPreference,
    preferredZone,
    hardBlocked: avoidanceConflicts.length > 0 || isRowExcluded,
    reasons,
  };
}

export interface RandomAssignmentStep {
  studentId: string;
  seatId: string;
  row: number;
  col: number;
}

export interface SolvedSeatingResult {
  updatedSeats: SeatCell[][];
  assignments: RandomAssignmentStep[];
  warnings: string[];
  conflictCount: number;
}

export function solveRandomSeatingAssignment(params: {
  seats: SeatCell[][];
  students: Student[];
  excludedSeatIds?: Set<string>;
  avoidanceRules: AvoidanceRule[];
  rowPreferences: StudentRowPreference[];
  excludedRowsByStudent?: Record<string, number[]>;
  preAssignments?: PreAssignmentItem[];
  maxRestarts?: number;
}): SolvedSeatingResult {
  const {
    seats,
    students,
    excludedSeatIds,
    avoidanceRules,
    rowPreferences,
    excludedRowsByStudent,
    preAssignments,
    maxRestarts = 120,
  } = params;

  const totalRows = seats.length;
  const studentMap = new Map(students.map((s) => [s.id, s]));

  const fixedStudentPositions = new Map<string, { r: number; c: number }>();
  const fixedStudentIds = new Set<string>();

  interface FreeSlot {
    seatId: string;
    r: number;
    c: number;
  }
  const initialFreeSlots: FreeSlot[] = [];

  seats.forEach((seatRow, rIdx) => {
    seatRow?.forEach((cell, cIdx) => {
      const isExcluded =
        cell.isAisle || cell.isEmpty || Boolean(excludedSeatIds?.has(cell.id));
      if (cell.studentId) {
        fixedStudentIds.add(cell.studentId);
        fixedStudentPositions.set(cell.studentId, { r: rIdx, c: cIdx });
      } else if (!isExcluded) {
        initialFreeSlots.push({ seatId: cell.id, r: rIdx, c: cIdx });
      }
    });
  });

  const rulesByStudent = new Map<string, AvoidanceRule[]>();
  for (const rule of avoidanceRules) {
    if (!rulesByStudent.has(rule.studentAId)) rulesByStudent.set(rule.studentAId, []);
    if (!rulesByStudent.has(rule.studentBId)) rulesByStudent.set(rule.studentBId, []);
    rulesByStudent.get(rule.studentAId)!.push(rule);
    rulesByStudent.get(rule.studentBId)!.push(rule);
  }

  const prefByStudent = new Map<string, RowPreferenceZone>();
  for (const pref of rowPreferences) {
    prefByStudent.set(pref.studentId, pref.zone);
  }

  const excludedRowSetByStudent = new Map<string, Set<number>>();
  if (excludedRowsByStudent) {
    for (const [sid, rowsArr] of Object.entries(excludedRowsByStudent)) {
      if (rowsArr && rowsArr.length > 0) {
        excludedRowSetByStudent.set(sid, new Set(rowsArr));
      }
    }
  }

  const acceptedPreAssignments: RandomAssignmentStep[] = [];
  const claimedSlotKeys = new Set<string>();

  if (preAssignments && preAssignments.length > 0) {
    const slotByCoord = new Map<string, FreeSlot>();
    for (const slot of initialFreeSlots) {
      slotByCoord.set(`${slot.r}_${slot.c}`, slot);
    }

    for (const item of preAssignments) {
      if (!studentMap.has(item.studentId) || fixedStudentIds.has(item.studentId)) {
        continue;
      }
      const key = `${item.row}_${item.col}`;
      if (claimedSlotKeys.has(key)) continue;
      const targetSlot = slotByCoord.get(key);
      if (!targetSlot) continue;

      const exclRows = excludedRowSetByStudent.get(item.studentId);
      if (exclRows && exclRows.has(item.row)) {
        continue;
      }

      let hasAvoidanceConflict = false;
      const relatedRules = rulesByStudent.get(item.studentId);
      if (relatedRules) {
        for (const rule of relatedRules) {
          const otherId = rule.studentAId === item.studentId ? rule.studentBId : rule.studentAId;
          const otherPos = fixedStudentPositions.get(otherId);
          if (otherPos && isAvoidanceConflict({ r: item.row, c: item.col }, otherPos, rule.type)) {
            hasAvoidanceConflict = true;
            break;
          }
        }
      }
      if (hasAvoidanceConflict) {
        continue;
      }

      claimedSlotKeys.add(key);
      fixedStudentIds.add(item.studentId);
      fixedStudentPositions.set(item.studentId, { r: item.row, c: item.col });
      acceptedPreAssignments.push({
        studentId: item.studentId,
        seatId: targetSlot.seatId,
        row: item.row,
        col: item.col,
      });
    }
  }

  const freeSlots = initialFreeSlots.filter((slot) => !claimedSlotKeys.has(`${slot.r}_${slot.c}`));
  const unseatedStudents = students.filter((s) => !fixedStudentIds.has(s.id));

  if (unseatedStudents.length === 0 || freeSlots.length === 0) {
    const updatedSeats = seats.map((row) => row.map((cell) => ({ ...cell })));
    for (const step of acceptedPreAssignments) {
      if (updatedSeats[step.row]?.[step.col]) {
        updatedSeats[step.row][step.col].studentId = step.studentId;
      }
    }
    return {
      updatedSeats,
      assignments: cryptoShuffle(acceptedPreAssignments),
      warnings:
        unseatedStudents.length > freeSlots.length
          ? [`可用空位數（${freeSlots.length} 席）少於待分配人數（${unseatedStudents.length} 人）。`]
          : [],
      conflictCount: 0,
    };
  }

  const W_AVOIDANCE = 100;
  const W_EXCLUDED_ROW = 40;
  const W_ROW_PREF = 15;

  const singleStudentCost = (
    studentId: string,
    pos: { r: number; c: number },
    posMap: Map<string, { r: number; c: number }>
  ): number => {
    let cost = 0;

    const exclSet = excludedRowSetByStudent.get(studentId);
    if (exclSet && exclSet.has(pos.r)) {
      cost += W_EXCLUDED_ROW;
    }

    const zone = prefByStudent.get(studentId);
    if (zone && !isRowInPreferredZone(pos.r, totalRows, zone)) {
      cost += W_ROW_PREF;
    }

    const relatedRules = rulesByStudent.get(studentId);
    if (relatedRules) {
      for (const rule of relatedRules) {
        const otherId = rule.studentAId === studentId ? rule.studentBId : rule.studentAId;
        const otherPos = posMap.get(otherId);
        if (otherPos && isAvoidanceConflict(pos, otherPos, rule.type)) {
          cost += W_AVOIDANCE;
        }
      }
    }

    return cost;
  };

  const evaluateTotalPenalty = (
    slotAssignment: Array<string | null>
  ): number => {
    const posMap = new Map<string, { r: number; c: number }>(fixedStudentPositions);
    for (let i = 0; i < freeSlots.length; i++) {
      const sid = slotAssignment[i];
      if (sid) {
        posMap.set(sid, { r: freeSlots[i].r, c: freeSlots[i].c });
      }
    }

    let total = 0;

    for (let i = 0; i < freeSlots.length; i++) {
      const sid = slotAssignment[i];
      if (!sid) continue;
      const pos = freeSlots[i];

      const exclSet = excludedRowSetByStudent.get(sid);
      if (exclSet && exclSet.has(pos.r)) {
        total += W_EXCLUDED_ROW;
      }

      const zone = prefByStudent.get(sid);
      if (zone && !isRowInPreferredZone(pos.r, totalRows, zone)) {
        total += W_ROW_PREF;
      }
    }

    for (const rule of avoidanceRules) {
      const pA = posMap.get(rule.studentAId);
      const pB = posMap.get(rule.studentBId);
      if (pA && pB && isAvoidanceConflict(pA, pB, rule.type)) {
        total += W_AVOIDANCE;
      }
    }

    return total;
  };

  const studentDifficulty = (sid: string): number => {
    let score = 0;
    const rules = rulesByStudent.get(sid);
    if (rules) score += rules.length * 10;
    const excl = excludedRowSetByStudent.get(sid);
    if (excl) score += excl.size * 4;
    const pref = prefByStudent.get(sid);
    if (pref === 'first_row' || pref === 'last_row') score += 8;
    else if (pref === 'front' || pref === 'back') score += 3;
    return score;
  };

  const assignCount = Math.min(unseatedStudents.length, freeSlots.length);

  let bestAssignment: Array<string | null> | null = null;
  let bestPenalty = Number.POSITIVE_INFINITY;

  const hasAnyConstraint =
    avoidanceRules.length > 0 ||
    rowPreferences.length > 0 ||
    excludedRowSetByStudent.size > 0;
  const effectiveRestarts = hasAnyConstraint ? maxRestarts : 1;

  for (let attempt = 0; attempt < effectiveRestarts; attempt++) {

    const randomizedStudents = cryptoShuffle(unseatedStudents);
    const orderedStudents = hasAnyConstraint
      ? [...randomizedStudents].sort((a, b) => studentDifficulty(b.id) - studentDifficulty(a.id))
      : randomizedStudents;

    const studentsToPlace = orderedStudents.slice(0, assignCount);
    const slotAssignment: Array<string | null> = new Array(freeSlots.length).fill(null);
    const posMap = new Map<string, { r: number; c: number }>(fixedStudentPositions);

    const remainingSlotIndices = cryptoShuffle(
      Array.from({ length: freeSlots.length }, (_, idx) => idx)
    );

    for (const student of studentsToPlace) {
      let minCost = Number.POSITIVE_INFINITY;
      let bestIndices: number[] = [];

      for (const sIdx of remainingSlotIndices) {
        if (slotAssignment[sIdx] !== null) continue;
        const slot = freeSlots[sIdx];
        const c = singleStudentCost(student.id, { r: slot.r, c: slot.c }, posMap);
        if (c < minCost) {
          minCost = c;
          bestIndices = [sIdx];
        } else if (c === minCost) {
          bestIndices.push(sIdx);
        }
      }

      const chosenIdx = bestIndices[cryptoRandomInt(bestIndices.length)];
      slotAssignment[chosenIdx] = student.id;
      posMap.set(student.id, { r: freeSlots[chosenIdx].r, c: freeSlots[chosenIdx].c });
    }

    let currentPenalty = evaluateTotalPenalty(slotAssignment);

    if (currentPenalty > 0) {
      for (let pass = 0; pass < 8; pass++) {
        let improved = false;
        const indicesOrder = cryptoShuffle(
          Array.from({ length: freeSlots.length }, (_, idx) => idx)
        );

        for (let a = 0; a < indicesOrder.length; a++) {
          const i = indicesOrder[a];
          if (currentPenalty === 0) break;

          for (let b = a + 1; b < indicesOrder.length; b++) {
            const j = indicesOrder[b];
            if (slotAssignment[i] === null && slotAssignment[j] === null) continue;

            const tmp = slotAssignment[i];
            slotAssignment[i] = slotAssignment[j];
            slotAssignment[j] = tmp;

            const nextPenalty = evaluateTotalPenalty(slotAssignment);
            if (nextPenalty < currentPenalty) {
              currentPenalty = nextPenalty;
              improved = true;
              if (currentPenalty === 0) break;
            } else {

              slotAssignment[j] = slotAssignment[i];
              slotAssignment[i] = tmp;
            }
          }
        }

        if (!improved || currentPenalty === 0) break;
      }
    }

    if (currentPenalty < bestPenalty) {
      bestPenalty = currentPenalty;
      bestAssignment = [...slotAssignment];
      if (bestPenalty === 0) break;
    }
  }

  const finalAssignment = bestAssignment || new Array(freeSlots.length).fill(null);
  const updatedSeats: SeatCell[][] = seats.map((row) => row.map((cell) => ({ ...cell })));
  const rawAssignments: RandomAssignmentStep[] = [...acceptedPreAssignments];

  for (const step of acceptedPreAssignments) {
    if (updatedSeats[step.row]?.[step.col]) {
      updatedSeats[step.row][step.col].studentId = step.studentId;
    }
  }

  for (let i = 0; i < freeSlots.length; i++) {
    const sid = finalAssignment[i];
    if (!sid) continue;
    const slot = freeSlots[i];
    updatedSeats[slot.r][slot.c].studentId = sid;
    rawAssignments.push({
      studentId: sid,
      seatId: slot.seatId,
      row: slot.r,
      col: slot.c,
    });
  }

  const warnings: string[] = [];
  let conflictCount = 0;

  if (unseatedStudents.length > freeSlots.length) {
    warnings.push(
      `可用空位數（${freeSlots.length} 席）少於待分配學生人數（${unseatedStudents.length} 人），尚有 ${
        unseatedStudents.length - freeSlots.length
      } 位學生無法入座。`
    );
  }

  const finalPosMap = new Map<string, { r: number; c: number }>();
  updatedSeats.forEach((row, rIdx) => {
    row?.forEach((cell, cIdx) => {
      if (cell.studentId) {
        finalPosMap.set(cell.studentId, { r: rIdx, c: cIdx });
      }
    });
  });

  for (const rule of avoidanceRules) {
    const pA = finalPosMap.get(rule.studentAId);
    const pB = finalPosMap.get(rule.studentBId);
    if (pA && pB && isAvoidanceConflict(pA, pB, rule.type)) {
      conflictCount++;
      const sA = studentMap.get(rule.studentAId);
      const sB = studentMap.get(rule.studentBId);
      warnings.push(
        `空間限制提醒：#${sA?.seatNumber ?? '?'} ${sA?.name ?? ''} 與 #${sB?.seatNumber ?? '?'} ${
          sB?.name ?? ''
        } 因座位條件緊縮仍觸發「${getAvoidanceRuleShortLabel(rule.type)}」，建議手動微調。`
      );
    }
  }

  if (excludedRowsByStudent) {
    for (const step of rawAssignments) {
      const excl = excludedRowsByStudent[step.studentId];
      if (excl && excl.includes(step.row)) {
        conflictCount++;
        const st = studentMap.get(step.studentId);
        warnings.push(
          `排數避開提醒：#${st?.seatNumber ?? '?'} ${st?.name ?? ''} 因其他排無空位，已安排於第 ${
            step.row + 1
          } 排。`
        );
      }
    }
  }

  for (const step of rawAssignments) {
    const zone = prefByStudent.get(step.studentId);
    if (zone && !isRowInPreferredZone(step.row, totalRows, zone)) {
      conflictCount++;
      const st = studentMap.get(step.studentId);
      warnings.push(
        `區域偏好提醒：#${st?.seatNumber ?? '?'} ${st?.name ?? ''} 因${getRowZoneLabel(
          zone,
          totalRows
        )}席次不足或受避讓限制，已安排於第 ${step.row + 1} 排。`
      );
    }
  }

  return {
    updatedSeats,
    assignments: cryptoShuffle(rawAssignments),
    warnings,
    conflictCount,
  };
}
