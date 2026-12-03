import { clampInput } from '../engine/playback';
import type { Approach, Step } from '../engine/types';

const first = 'ABCBDABDBCAABCBDABDBCA';
const second = 'BDCABACBADBBDCABACBADB';
const strings = (n: number) => [first.slice(0, n), second.slice(0, n)] as const;

function* recursion(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 18, 9);
  const [a, b] = strings(n);
  const visits = Array(n).fill(0);
  const colLabels = Array.from({ length: n }, (_, idx) => idx + 1);
  let emitted = 0;
  const limit = 800;
  function* solve(i: number, j: number, depth: number): Generator<Step, number, void> {
    if (i > 0) visits[i - 1]++;
    if (emitted++ < limit) {
      yield {
        type: 'call',
        label: `LCS(${i}, ${j})`,
        callKey: `LCS(${i},${j})`,
        callLabel: `(${i},${j})`,
        values: [...visits],
        labels: colLabels,
        index: Math.max(0, i - 1),
        pointers: { i: Math.max(0, i - 1), j: Math.max(0, j - 1) },
        codeLine: 0,
        depth,
        memory: depth + 1,
        note: 'Bar height = recursive calls visiting prefix length i (1..n)'
      };
    }
    if (i === 0 || j === 0) return 0;
    if (a[i - 1] === b[j - 1]) {
      const res = 1 + (yield* solve(i - 1, j - 1, depth + 1));
      if (emitted++ < limit) {
        yield {
          type: 'return',
          label: `match ${a[i - 1]}: LCS(${i},${j}) = ${res}`,
          returnValue: res,
          values: [...visits],
          labels: colLabels,
          index: i - 1,
          codeLine: 2,
          depth,
          memory: depth + 1
        };
      }
      return res;
    }
    const res = Math.max(yield* solve(i - 1, j, depth + 1), yield* solve(i, j - 1, depth + 1));
    if (emitted++ < limit) {
      yield {
        type: 'return',
        label: `LCS(${i},${j}) = ${res}`,
        returnValue: res,
        values: [...visits],
        labels: colLabels,
        index: i - 1,
        codeLine: 3,
        depth,
        memory: depth + 1
      };
    }
    return res;
  }
  return yield* solve(n, n, 0);
}

function* memoized(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 18, 9);
  const [a, b] = strings(n);
  const memo = new Map<string, number>();
  const bestByCol = Array(n).fill(0);
  const colLabels = Array.from({ length: n }, (_, idx) => idx + 1);
  function* solve(i: number, j: number, depth: number): Generator<Step, number, void> {
    const key = `${i}:${j}`;
    yield {
      type: 'call',
      label: `LCS(${i}, ${j})`,
      callKey: `LCS(${i},${j})`,
      callLabel: `(${i},${j})`,
      values: [...bestByCol],
      labels: colLabels,
      index: Math.max(0, j - 1),
      pointers: { i: Math.max(0, i - 1), j: Math.max(0, j - 1) },
      codeLine: 0,
      depth,
      memory: memo.size + depth + 1,
      note: 'Max cached LCS length reached at each 1-based column j (1..n)'
    };
    if (i === 0 || j === 0) return 0;
    if (memo.has(key)) {
      const value = memo.get(key)!;
      yield {
        type: 'cache-hit',
        label: `memo[${i}, ${j}] → ${value}`,
        returnValue: value,
        values: [...bestByCol],
        labels: colLabels,
        index: j - 1,
        readIndices: [j - 1],
        pointers: { i: i - 1, j: j - 1 },
        codeLine: 1,
        depth,
        memory: memo.size + depth + 1,
        note: 'Cache hit avoids recomputing overlapping prefix pair'
      };
      return value;
    }
    const value =
      a[i - 1] === b[j - 1]
        ? 1 + (yield* solve(i - 1, j - 1, depth + 1))
        : Math.max(yield* solve(i - 1, j, depth + 1), yield* solve(i, j - 1, depth + 1));
    memo.set(key, value);
    bestByCol[j - 1] = Math.max(bestByCol[j - 1], value);
    yield {
      type: 'return',
      label: `store memo[${i},${j}] = ${value}`,
      returnValue: value,
      values: [...bestByCol],
      labels: colLabels,
      index: j - 1,
      writeIndices: [j - 1],
      pointers: { i: i - 1, j: j - 1 },
      codeLine: 3,
      depth,
      memory: memo.size + depth + 1
    };
    return value;
  }
  return yield* solve(n, n, 0);
}

function* table(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 18, 9);
  const [a, b] = strings(n);
  const width = n + 1;
  const colLabels = Array.from({ length: n }, (_, idx) => idx + 1);
  const dp = Array.from({ length: width }, () => Array(width).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= n; j++) {
      const match = a[i - 1] === b[j - 1];
      dp[i][j] = match ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
      yield {
        type: 'cell-fill',
        label: `dp[${i}][${j}] = ${dp[i][j]} (${a[i - 1]} ${match ? '==' : '!='} ${b[j - 1]})`,
        values: dp[i].slice(1),
        labels: colLabels,
        index: j - 1,
        readIndices: j > 1 ? [j - 2] : [],
        writeIndices: [j - 1],
        pointers: { i: i - 1, j: j - 1 },
        codeLine: match ? 2 : 3,
        memory: width * width,
        note: `Row ${i} across 1-based columns 1..${n} (full ${width}×${width} table retained)`
      };
    }
  }
  return dp[n][n];
}

function* spaceOptimized(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 18, 9);
  const [a, b] = strings(n);
  const colLabels = Array.from({ length: n }, (_, idx) => idx + 1);
  let previous = Array(n + 1).fill(0);
  let current = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= n; j++) {
      const match = a[i - 1] === b[j - 1];
      current[j] = match ? previous[j - 1] + 1 : Math.max(previous[j], current[j - 1]);
      yield {
        type: 'cell-fill',
        label: `row ${i}, col ${j} → ${current[j]}`,
        values: current.slice(1),
        labels: colLabels,
        index: j - 1,
        readIndices: j > 1 ? [j - 2] : [],
        writeIndices: [j - 1],
        pointers: { row: i - 1, j: j - 1 },
        codeLine: match ? 2 : 3,
        memory: 2 * (n + 1),
        note: `Active row ${i} across 1-based columns 1..${n} (only 2 rows retained)`
      };
    }
    [previous, current] = [current, Array(n + 1).fill(0)];
  }
  return previous[n];
}

const colors = ['#d94e28', '#2b7a5b', '#c4841d', '#3b6ea5'];

export const lcs: Approach[] = [
  {
    id: 'recursion',
    name: 'Recursion',
    short: 'Branching tree',
    paradigm: 'Recursion and Backtracking',
    complexity: { time: 'O(2ⁿ)', space: 'O(n)', recurrence: 'T(i,j) = T(i−1,j) + T(i,j−1) + O(1)' },
    description: 'Splits into two recursive subproblems whenever trailing characters disagree.',
    color: colors[0],
    pseudocode: [
      'function lcs(i, j):',
      '  if i == 0 or j == 0: return 0',
      '  if A[i-1] == B[j-1]: return 1 + lcs(i - 1, j - 1)',
      '  return max(lcs(i - 1, j), lcs(i, j - 1))'
    ],
    run: recursion
  },
  {
    id: 'memo',
    name: 'Memoization',
    short: 'Prefix cache',
    paradigm: 'Dynamic Programming',
    complexity: { time: 'O(mn)', space: 'O(mn)' },
    description: 'Stores solved (i, j) prefix pairs so overlapping suffix comparisons execute once.',
    color: colors[1],
    pseudocode: [
      'function lcsMemo(i, j):',
      '  if (i, j) in memo: return memo[i, j]',
      '  if i == 0 or j == 0: return 0',
      '  memo[i,j] = 1+lcsMemo(i-1,j-1) if A[i-1]==B[j-1] else max(...)',
      '  return memo[i, j]'
    ],
    run: memoized
  },
  {
    id: 'table',
    name: 'DP table',
    short: 'Full 2D table',
    paradigm: 'Dynamic Programming',
    complexity: { time: 'O(mn)', space: 'O(mn)' },
    description: 'Populates the entire (m+1)×(n+1) grid iteratively, enabling full sequence backtracking.',
    color: colors[2],
    pseudocode: [
      'dp[0..n][0..n] = 0',
      'for i = 1 to n; for j = 1 to n:',
      '  if A[i-1] == B[j-1]: dp[i][j] = dp[i-1][j-1] + 1',
      '  else: dp[i][j] = max(dp[i-1][j], dp[i][j-1])',
      'return dp[n][n]'
    ],
    run: table
  },
  {
    id: 'space',
    name: 'Space-optimized DP',
    short: 'Rolling rows',
    paradigm: 'Dynamic Programming',
    complexity: { time: 'O(mn)', space: 'O(n)' },
    description: 'Keeps only the previous and current rows when only the optimal LCS length is needed.',
    color: colors[3],
    pseudocode: [
      'prev[0..n] = 0; curr[0..n] = 0',
      'for i = 1 to n; for j = 1 to n:',
      '  if A[i-1] == B[j-1]: curr[j] = prev[j-1] + 1',
      '  else: curr[j] = max(prev[j], curr[j-1])',
      '  prev = curr; curr = zeros(n + 1)'
    ],
    run: spaceOptimized
  }
];
