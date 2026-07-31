export interface UsrecPoint {
  date: string; // "YYYY-MM" (월별)
  value: 0 | 1;
}

export interface CompletedCycle {
  peak: string; // "YYYY-MM"
  trough: string; // "YYYY-MM"
}

export interface IncompleteCycle {
  peak: string; // "YYYY-MM"
  trough: null;
}

export interface CycleBoundaries {
  completedCycles: CompletedCycle[];
  incompleteCycle: IncompleteCycle | null;
}
