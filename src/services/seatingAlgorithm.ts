import { ClassData, SeatCell, Student } from '../types/seating';
import {
  isAvoidanceConflict,
  isRowInPreferredZone,
  solveRandomSeatingAssignment,
} from './seatingConstraints';

export type ArrangeStrategy =
  | 'smart_balanced'
  | 'gender_alternating'
  | 'seat_number_order'
  | 'random_lottery';

export interface ArrangeResult {
  updatedSeats: SeatCell[][];
  warnings: string[];
  swappedCount: number;
}

export function runSeatingArrangement(
  classData: ClassData,
  strategy: ArrangeStrategy
): ArrangeResult {
  const {
    rows,
    cols,
    seats,
    students,
    avoidanceRules = [],
    rowPreferences = [],
    excludedRowsByStudent = {},
  } = classData;
  const warnings: string[] = [];

  if (strategy === 'random_lottery') {
    const baseSeats: SeatCell[][] = seats.map((row) =>
      row.map((cell) => ({
        ...cell,
        studentId: cell.locked ? cell.studentId : null,
      }))
    );

    const solved = solveRandomSeatingAssignment({
      seats: baseSeats,
      students,
      avoidanceRules,
      rowPreferences,
      excludedRowsByStudent,
    });

    let changed = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (seats[r][c].studentId !== solved.updatedSeats[r][c].studentId) {
          changed++;
        }
      }
    }

    return {
      updatedSeats: solved.updatedSeats,
      warnings: [],
      swappedCount: changed,
    };
  }

  const newSeats: SeatCell[][] = seats.map((row) => row.map((cell) => ({ ...cell })));

  interface AvailableSlot {
    row: number;
    col: number;
    isLocked: boolean;
    lockedStudentId: string | null;
  }

  const availableSlots: AvailableSlot[] = [];
  const lockedStudentIds = new Set<string>();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = newSeats[r][c];
      if (!cell.isAisle && !cell.isEmpty) {
        if (cell.locked && cell.studentId) {
          lockedStudentIds.add(cell.studentId);
          availableSlots.push({
            row: r,
            col: c,
            isLocked: true,
            lockedStudentId: cell.studentId,
          });
        } else {
          availableSlots.push({
            row: r,
            col: c,
            isLocked: false,
            lockedStudentId: null,
          });
        }
      }
    }
  }

  const freeStudents = students.filter((s) => !lockedStudentIds.has(s.id));
  const freeSlots = availableSlots.filter((slot) => !slot.isLocked);

  if (freeSlots.length < freeStudents.length) {
    warnings.push(
      `可用座位數 (${freeSlots.length + lockedStudentIds.size}) 少於學生人數 (${students.length})，部分學生將置於未入座清單。`
    );
  }

  const prefByStudent = new Map(rowPreferences.map((p) => [p.studentId, p.zone]));

  const assignedStudentMap: Map<string, string> = new Map();

  if (strategy === 'seat_number_order') {
    const sorted = [...freeStudents].sort((a, b) => a.seatNumber - b.seatNumber);
    freeSlots.forEach((slot, index) => {
      if (index < sorted.length) {
        assignedStudentMap.set(`${slot.row}_${slot.col}`, sorted[index].id);
      }
    });
  } else if (strategy === 'gender_alternating') {
    const males = [...freeStudents.filter((s) => s.gender === 'M')].sort(() => Math.random() - 0.5);
    const females = [...freeStudents.filter((s) => s.gender === 'F')].sort(() => Math.random() - 0.5);

    freeSlots.forEach((slot) => {
      const isEven = (slot.row + slot.col) % 2 === 0;
      const chosen = isEven ? males.pop() || females.pop() : females.pop() || males.pop();
      if (chosen) {
        assignedStudentMap.set(`${slot.row}_${slot.col}`, chosen.id);
      }
    });
  } else {

    const firstRowPreferred = freeStudents.filter((s) => prefByStudent.get(s.id) === 'first_row');
    const lastRowPreferred = freeStudents.filter((s) => prefByStudent.get(s.id) === 'last_row');
    const frontPreferred = freeStudents.filter((s) => prefByStudent.get(s.id) === 'front');
    const backPreferred = freeStudents.filter((s) => prefByStudent.get(s.id) === 'back');

    const explicitPrefIds = new Set([
      ...firstRowPreferred,
      ...lastRowPreferred,
      ...frontPreferred,
      ...backPreferred,
    ].map((s) => s.id));

    const specialCareStudents = freeStudents.filter(
      (s) =>
        !explicitPrefIds.has(s.id) &&
        (s.specialTags?.includes('近視') ||
          s.specialTags?.includes('視力受損') ||
          s.specialTags?.includes('身高關照') ||
          s.specialTags?.includes('過動/易分心'))
    );
    const specialCareIds = new Set(specialCareStudents.map((s) => s.id));
    const normalStudents = freeStudents
      .filter((s) => !explicitPrefIds.has(s.id) && !specialCareIds.has(s.id))
      .sort(() => Math.random() - 0.5);

    const centerCol = (cols - 1) / 2;
    const usedSlotKeys = new Set<string>();
    const pickSlots = (
      pool: Student[],
      filterFn: (slot: AvailableSlot) => boolean,
      sortFn: (a: AvailableSlot, b: AvailableSlot) => number
    ): Student[] => {
      const candidates = freeSlots
        .filter((s) => !usedSlotKeys.has(`${s.row}_${s.col}`) && filterFn(s))
        .sort(sortFn);
      const leftover: Student[] = [];
      pool.forEach((student, idx) => {
        if (idx < candidates.length) {
          const slot = candidates[idx];
          const key = `${slot.row}_${slot.col}`;
          usedSlotKeys.add(key);
          assignedStudentMap.set(key, student.id);
        } else {
          leftover.push(student);
        }
      });
      return leftover;
    };

    const frontSort = (a: AvailableSlot, b: AvailableSlot) =>
      a.row !== b.row
        ? a.row - b.row
        : Math.abs(a.col - centerCol) - Math.abs(b.col - centerCol);
    const backSort = (a: AvailableSlot, b: AvailableSlot) =>
      a.row !== b.row
        ? b.row - a.row
        : Math.abs(a.col - centerCol) - Math.abs(b.col - centerCol);

    const leftover: Student[] = [
      ...pickSlots(firstRowPreferred, (s) => s.row === 0, frontSort),
      ...pickSlots(lastRowPreferred, (s) => s.row === rows - 1, backSort),
      ...pickSlots(
        [...frontPreferred, ...specialCareStudents],
        (s) => isRowInPreferredZone(s.row, rows, 'front'),
        frontSort
      ),
      ...pickSlots(
        backPreferred,
        (s) => isRowInPreferredZone(s.row, rows, 'back'),
        backSort
      ),
      ...normalStudents,
    ];

    const remainingSlots = freeSlots
      .filter((s) => !usedSlotKeys.has(`${s.row}_${s.col}`))
      .sort(() => Math.random() - 0.5);

    remainingSlots.forEach((slot, idx) => {
      if (idx < leftover.length) {
        assignedStudentMap.set(`${slot.row}_${slot.col}`, leftover[idx].id);
      }
    });
  }

  const hasExcludedRows = Object.values(excludedRowsByStudent).some((arr) => arr && arr.length > 0);
  if ((avoidanceRules && avoidanceRules.length > 0) || rowPreferences.length > 0 || hasExcludedRows) {
    const getPosMap = () => {
      const map = new Map<string, { r: number; c: number }>();
      for (const slot of availableSlots) {
        const sid = slot.isLocked
          ? slot.lockedStudentId
          : assignedStudentMap.get(`${slot.row}_${slot.col}`) || null;
        if (sid) map.set(sid, { r: slot.row, c: slot.col });
      }
      return map;
    };

    const scoreCurrent = () => {
      const posMap = getPosMap();
      let score = 0;
      for (const rule of avoidanceRules) {
        const pA = posMap.get(rule.studentAId);
        const pB = posMap.get(rule.studentBId);
        if (pA && pB && isAvoidanceConflict(pA, pB, rule.type)) {
          score += 100;
        }
      }
      for (const [sid, exclRows] of Object.entries(excludedRowsByStudent)) {
        if (!exclRows || exclRows.length === 0) continue;
        const p = posMap.get(sid);
        if (p && exclRows.includes(p.r)) {
          score += 50;
        }
      }
      for (const pref of rowPreferences) {
        const p = posMap.get(pref.studentId);
        if (p && !isRowInPreferredZone(p.r, rows, pref.zone)) {
          score += 15;
        }
      }
      return score;
    };

    let currentScore = scoreCurrent();
    for (let pass = 0; pass < 6 && currentScore > 0; pass++) {
      let improved = false;
      for (let i = 0; i < freeSlots.length && currentScore > 0; i++) {
        for (let j = i + 1; j < freeSlots.length && currentScore > 0; j++) {
          const keyI = `${freeSlots[i].row}_${freeSlots[i].col}`;
          const keyJ = `${freeSlots[j].row}_${freeSlots[j].col}`;
          const valI = assignedStudentMap.get(keyI);
          const valJ = assignedStudentMap.get(keyJ);
          if (!valI && !valJ) continue;

          if (valJ) assignedStudentMap.set(keyI, valJ);
          else assignedStudentMap.delete(keyI);
          if (valI) assignedStudentMap.set(keyJ, valI);
          else assignedStudentMap.delete(keyJ);

          const nextScore = scoreCurrent();
          if (nextScore < currentScore) {
            currentScore = nextScore;
            improved = true;
          } else {
            if (valI) assignedStudentMap.set(keyI, valI);
            else assignedStudentMap.delete(keyI);
            if (valJ) assignedStudentMap.set(keyJ, valJ);
            else assignedStudentMap.delete(keyJ);
          }
        }
      }
      if (!improved) break;
    }
  }

  let changed = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = newSeats[r][c];
      if (cell.isAisle || cell.isEmpty) {
        cell.studentId = null;
      } else if (!cell.locked) {
        const newStud = assignedStudentMap.get(`${r}_${c}`) || null;
        if (cell.studentId !== newStud) {
          changed++;
        }
        cell.studentId = newStud;
      }
    }
  }

  return {
    updatedSeats: newSeats,
    warnings,
    swappedCount: changed,
  };
}
