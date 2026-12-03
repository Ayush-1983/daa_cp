export type StepType =
  | 'call'
  | 'return'
  | 'cache-hit'
  | 'cell-fill'
  | 'compare'
  | 'swap'
  | 'eliminate'
  | 'select'
  | 'choose'
  | 'explore'
  | 'unchoose'
  | 'prune'
  | 'divide'
  | 'place-tile'
  | 'complete';

export type PointerMap = Record<string, number>;

export type GridBoard = {
  kind: 'tiling' | 'queens';
  size: number;
  cells: number[]; // flattened size * size: -1 = defect/blocked, 0 = empty, >0 = tile ID or queen(1)/conflict(2)
  quadrant?: { row: number; col: number; size: number };
  highlightCells?: Array<[number, number]>;
};

export type Step = {
  type: StepType;
  label: string;
  values?: number[];
  labels?: (string | number)[];
  index?: number;
  readIndices?: number[];
  writeIndices?: number[];
  pointers?: PointerMap;
  callKey?: string;
  callLabel?: string;
  returnValue?: string | number;
  codeLine?: number;
  board?: GridBoard;
  depth?: number;
  memory?: number;
  note?: string;
  result?: number | string;
};

export type Complexity = { time: string; space: string; recurrence?: string };
export type AlgorithmResult = number | string;
export type ViewMode = 'array' | 'tree' | 'board';

export type SecondaryParam = {
  label: string;
  symbol: string;
  min: number;
  max: number;
  defaultValue: number;
};

export type HistoricalMoment = {
  input: number;
  param?: number;
  buttonLabel: string;
  kicker: string;
  title: string;
  story: string;
  facts: string[];
};

export type ParadigmTag =
  | 'Divide and Conquer'
  | 'Recursion and Backtracking'
  | 'Greedy'
  | 'Dynamic Programming'
  | 'Simulation / Iterative';

export type Approach = {
  id: string;
  name: string;
  short: string;
  paradigm?: ParadigmTag;
  complexity: Complexity;
  description: string;
  color: string;
  onlyParam?: number;
  defaultView?: ViewMode;
  pseudocode?: string[];
  run: (n: number, param?: number) => Generator<Step, AlgorithmResult, void>;
};

export type Problem = {
  id: string;
  number: string;
  name: string;
  shortTitle?: string;
  paradigm?: ParadigmTag;
  eyebrow: string;
  statement: string;
  inputLabel: string;
  minInput?: number;
  defaultInput: number;
  maxInput: number;
  secondaryInput?: SecondaryParam;
  historicalMoment?: HistoricalMoment;
  approaches: Approach[];
  verdict: string;
};

export type Metrics = {
  approach: string;
  size: number;
  k?: number;
  time: number;
  ops: number;
  memory: number;
  correct?: boolean;
  unfinished?: boolean;
};
