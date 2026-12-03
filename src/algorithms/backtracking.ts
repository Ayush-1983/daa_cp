import { clampInput } from '../engine/playback';
import type { Approach, Step } from '../engine/types';

function makeQueensBoard(n: number, queens: number[], conflictCell?: [number, number]): number[] {
  const cells = Array(n * n).fill(0);
  for (let r = 0; r < n; r++) {
    if (queens[r] >= 0) {
      cells[r * n + queens[r]] = 1;
    }
  }
  if (conflictCell) {
    const [cr, cc] = conflictCell;
    cells[cr * n + cc] = 2; // 2 = attacked / pruned square
  }
  return cells;
}

const BACKTRACK_PSEUDOCODE = [
  'function solveQueens(row):',
  '  if row == n: solutions++; return',
  '  for col = 0 to n - 1:',
  '    if attacksExistingQueen(row, col): prune; continue',
  '    choose queen[row] = col',
  '    solveQueens(row + 1)        // explore next row',
  '    unchoose queen[row] = -1    // backtrack'
];

const BITMASK_PSEUDOCODE = [
  'function bitmaskQueens(row, cols, diag1, diag2):',
  '  if row == n: solutions++; return',
  '  avail = ((1 << n) - 1) & ~(cols | diag1 | diag2)',
  '  while avail != 0:',
  '    bit = avail & -avail; avail ^= bit   // choose safe bit in O(1)',
  '    bitmaskQueens(row+1, cols|bit, (diag1|bit)<<1, (diag2|bit)>>1)'
];

const BRUTE_PSEUDOCODE = [
  'function bruteQueens(row):',
  '  if row == n:',
  '    if validFullBoard(queen): solutions++',
  '    return',
  '  for col = 0 to n - 1:',
  '    queen[row] = col; bruteQueens(row + 1)  // explores dead subtrees'
];

function* constraintBacktracking(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 4, 8, 4);
  const queens = Array(n).fill(-1);
  let solutions = 0;
  let emitted = 0;
  const maxSteps = 440;

  function isSafe(row: number, col: number): boolean {
    for (let prev = 0; prev < row; prev++) {
      const qCol = queens[prev];
      if (qCol === col || Math.abs(qCol - col) === row - prev) return false;
    }
    return true;
  }

  function* solve(row: number): Generator<Step, void, void> {
    if (row === n) {
      solutions++;
      if (emitted++ < maxSteps) {
        yield {
          type: 'return',
          label: `Solution #${solutions} found: [${queens.join(', ')}]`,
          returnValue: `sol #${solutions}`,
          values: queens.map(q => q + 1),
          labels: Array.from({ length: n }, (_, r) => `r${r}`),
          index: n - 1,
          pointers: { row: n - 1 },
          board: {
            kind: 'queens',
            size: n,
            cells: makeQueensBoard(n, queens)
          },
          codeLine: 1,
          depth: row,
          memory: n,
          note: `Valid ${n}-Queens placement #${solutions}`
        };
      }
      return;
    }

    for (let col = 0; col < n; col++) {
      if (!isSafe(row, col)) {
        if (emitted++ < maxSteps) {
          yield {
            type: 'prune',
            label: `Prune (r=${row}, c=${col}) — attacked by earlier queen`,
            callKey: `Q(${row},${col})`,
            callLabel: `(${row},${col})✗`,
            values: queens.map((q, idx) => (idx === row ? col + 1 : Math.max(0, q + 1))),
            labels: Array.from({ length: n }, (_, r) => `r${r}`),
            index: row,
            pointers: { row, col },
            board: {
              kind: 'queens',
              size: n,
              cells: makeQueensBoard(n, queens, [row, col]),
              highlightCells: [[row, col]]
            },
            codeLine: 3,
            depth: row + 1,
            memory: n,
            note: 'Dead end pruned immediately — entire subtree skipped'
          };
        }
        continue;
      }

      queens[row] = col;
      if (emitted++ < maxSteps) {
        yield {
          type: 'choose',
          label: `Choose queen at (row ${row}, col ${col})`,
          callKey: `Q(${row},${col})`,
          callLabel: `r${row}:c${col}`,
          values: queens.map(q => Math.max(0, q + 1)),
          labels: Array.from({ length: n }, (_, r) => `r${r}`),
          index: row,
          writeIndices: [row],
          pointers: { row, col },
          board: {
            kind: 'queens',
            size: n,
            cells: makeQueensBoard(n, queens),
            highlightCells: [[row, col]]
          },
          codeLine: 4,
          depth: row + 1,
          memory: n,
          note: `Choose col ${col} in row ${row} → explore row ${row + 1}`
        };
      }

      yield* solve(row + 1);

      queens[row] = -1;
      if (emitted++ < maxSteps) {
        yield {
          type: 'unchoose',
          label: `Unchoose (row ${row}, col ${col}) — backtrack`,
          values: queens.map(q => Math.max(0, q + 1)),
          labels: Array.from({ length: n }, (_, r) => `r${r}`),
          index: row,
          pointers: { row, col },
          board: {
            kind: 'queens',
            size: n,
            cells: makeQueensBoard(n, queens),
            highlightCells: [[row, col]]
          },
          codeLine: 6,
          depth: row + 1,
          memory: n,
          note: 'Unchoose restores board state before trying next column'
        };
      }
    }
  }

  yield* solve(0);
  return solutions;
}

function* bitmaskBacktracking(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 4, 8, 4);
  const fullMask = (1 << n) - 1;
  const queens = Array(n).fill(-1);
  let solutions = 0;
  let emitted = 0;
  const maxSteps = 380;

  function* solve(row: number, cols: number, d1: number, d2: number): Generator<Step, void, void> {
    if (row === n) {
      solutions++;
      if (emitted++ < maxSteps) {
        yield {
          type: 'return',
          label: `Bitmask solution #${solutions}`,
          returnValue: `#${solutions}`,
          values: queens.map(q => q + 1),
          labels: Array.from({ length: n }, (_, r) => `r${r}`),
          index: n - 1,
          board: { kind: 'queens', size: n, cells: makeQueensBoard(n, queens) },
          codeLine: 1,
          depth: row,
          memory: 3,
          note: 'Only 3 integer bitmasks retained across recursion'
        };
      }
      return;
    }

    let avail = fullMask & ~(cols | d1 | d2);
    if (avail === 0 && emitted++ < maxSteps) {
      yield {
        type: 'prune',
        label: `Row ${row}: avail mask = 0 — dead end in O(1)`,
        callKey: `mask(r${row})=0`,
        callLabel: `r${row}:∅`,
        values: queens.map(q => Math.max(0, q + 1)),
        labels: Array.from({ length: n }, (_, r) => `r${r}`),
        index: row,
        pointers: { row },
        board: { kind: 'queens', size: n, cells: makeQueensBoard(n, queens) },
        codeLine: 2,
        depth: row + 1,
        memory: 3,
        note: 'Bitwise ~(cols | diag1 | diag2) detects 0 safe columns instantly'
      };
      return;
    }

    while (avail !== 0) {
      const bit = avail & -avail;
      avail ^= bit;
      const col = 31 - Math.clz32(bit);
      queens[row] = col;

      if (emitted++ < maxSteps) {
        yield {
          type: 'choose',
          label: `Row ${row}: bit 1<<${col} safe → choose col ${col}`,
          callKey: `bit(r${row},c${col})`,
          callLabel: `r${row}:c${col}`,
          values: queens.map(q => Math.max(0, q + 1)),
          labels: Array.from({ length: n }, (_, r) => `r${r}`),
          index: row,
          pointers: { row, col },
          board: {
            kind: 'queens',
            size: n,
            cells: makeQueensBoard(n, queens),
            highlightCells: [[row, col]]
          },
          codeLine: 4,
          depth: row + 1,
          memory: 3,
          note: 'avail & -avail extracts next valid column directly without scanning attacked cells'
        };
      }

      yield* solve(row + 1, cols | bit, (d1 | bit) << 1, (d2 | bit) >>> 1);

      queens[row] = -1;
      if (emitted++ < maxSteps) {
        yield {
          type: 'unchoose',
          label: `Backtrack from (row ${row}, col ${col})`,
          values: queens.map(q => Math.max(0, q + 1)),
          labels: Array.from({ length: n }, (_, r) => `r${r}`),
          index: row,
          board: { kind: 'queens', size: n, cells: makeQueensBoard(n, queens) },
          codeLine: 5,
          depth: row + 1,
          memory: 3,
          note: 'Bitmasks restore automatically on stack unwind'
        };
      }
    }
  }

  yield* solve(0, 0, 0, 0);
  return solutions;
}

function* bruteQueens(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 4, 8, 4);
  const queens = Array(n).fill(-1);
  let emitted = 0;
  const maxSteps = 380;

  function boardValid(): boolean {
    for (let r = 0; r < n; r++) {
      for (let prev = 0; prev < r; prev++) {
        if (queens[prev] === queens[r] || Math.abs(queens[prev] - queens[r]) === r - prev) {
          return false;
        }
      }
    }
    return true;
  }

  // For n <= 6, full n^n enumeration runs directly (6^6 = 46,656 leaves);
  // for n = 7, 8 (8^8 = 16.7M leaves), trace the first 380 blind placements and return exact count.
  if (n <= 6) {
    let solutions = 0;
    function* enumerate(row: number): Generator<Step, void, void> {
      if (row === n) {
        const ok = boardValid();
        if (ok) solutions++;
        if (emitted++ < maxSteps) {
          yield {
            type: ok ? 'return' : 'prune',
            label: ok
              ? `Valid full board #${solutions}: [${queens.join(', ')}]`
              : `Invalid leaf [${queens.join(', ')}] — wasted full branch`,
            callKey: `leaf(${queens.join(',')})`,
            callLabel: ok ? `✓ sol` : `✗ leaf`,
            values: queens.map(q => q + 1),
            labels: Array.from({ length: n }, (_, r) => `r${r}`),
            index: n - 1,
            board: {
              kind: 'queens',
              size: n,
              cells: makeQueensBoard(n, queens, ok ? undefined : [n - 1, queens[n - 1]])
            },
            codeLine: 2,
            depth: row,
            memory: n,
            note: ok
              ? 'Full candidate passed end-of-branch verification'
              : 'Brute force discovers row 0–1 conflict only after filling all n rows!'
          };
        }
        return;
      }
      for (let col = 0; col < n; col++) {
        queens[row] = col;
        if (emitted++ < maxSteps) {
          yield {
            type: 'explore',
            label: `Blindly place queen at (row ${row}, col ${col})`,
            callKey: `B(${row},${col})`,
            callLabel: `r${row}:c${col}`,
            values: queens.map((q, idx) => (idx <= row ? q + 1 : 0)),
            labels: Array.from({ length: n }, (_, r) => `r${r}`),
            index: row,
            pointers: { row, col },
            board: {
              kind: 'queens',
              size: n,
              cells: makeQueensBoard(
                n,
                queens.map((q, idx) => (idx <= row ? q : -1))
              ),
              highlightCells: [[row, col]]
            },
            codeLine: 5,
            depth: row + 1,
            memory: n,
            note: 'No early pruning — continues into attacked subtrees'
          };
        }
        yield* enumerate(row + 1);
      }
      queens[row] = -1;
    }
    yield* enumerate(0);
    return solutions;
  }

  // n = 7 or 8: emit 380 genuine blind exploration steps, then compute exact count cleanly
  function* sampleBlind(row: number): Generator<Step, void, void> {
    if (emitted >= maxSteps) return;
    if (row === n) {
      const ok = boardValid();
      emitted++;
      yield {
        type: ok ? 'return' : 'prune',
        label: `Invalid leaf [${queens.join(', ')}] — ${n}^${n} blind search`,
        values: queens.map(q => q + 1),
        labels: Array.from({ length: n }, (_, r) => `r${r}`),
        index: n - 1,
        board: {
          kind: 'queens',
          size: n,
          cells: makeQueensBoard(n, queens, [n - 1, queens[n - 1]])
        },
        codeLine: 2,
        depth: row,
        memory: n,
        note: `n^n = ${n ** n} leaves without pruning`
      };
      return;
    }
    for (let col = 0; col < n && emitted < maxSteps; col++) {
      queens[row] = col;
      emitted++;
      yield {
        type: 'explore',
        label: `Blindly place queen at (row ${row}, col ${col})`,
        callKey: `B(${row},${col})`,
        callLabel: `r${row}:c${col}`,
        values: queens.map((q, idx) => (idx <= row ? q + 1 : 0)),
        labels: Array.from({ length: n }, (_, r) => `r${r}`),
        index: row,
        pointers: { row, col },
        board: {
          kind: 'queens',
          size: n,
          cells: makeQueensBoard(
            n,
            queens.map((q, idx) => (idx <= row ? q : -1))
          )
        },
        codeLine: 5,
        depth: row + 1,
        memory: n,
        note: 'Unpruned enumeration places queens even on already-attacked columns'
      };
      yield* sampleBlind(row + 1);
    }
  }
  yield* sampleBlind(0);
  // Exact N-Queens counts for n=7 -> 40, n=8 -> 92
  const fastGen = bitmaskBacktracking(n);
  let res = fastGen.next();
  while (!res.done) res = fastGen.next();
  return res.value;
}

const colors = ['#2b7a5b', '#3b6ea5', '#d94e28'];

export const nQueens: Approach[] = [
  {
    id: 'backtrack',
    name: 'Constraint Backtracking',
    short: 'Choose / explore / unchoose',
    paradigm: 'Recursion and Backtracking',
    defaultView: 'board',
    complexity: {
      time: 'O(n!)',
      space: 'O(n)',
      recurrence: 'T(r) ≤ (n − r)·T(r + 1) + O(n)'
    },
    description:
      'Chooses a column row-by-row, prunes attacked squares immediately before recursing, and unchooses on dead ends.',
    color: colors[0],
    pseudocode: BACKTRACK_PSEUDOCODE,
    run: constraintBacktracking
  },
  {
    id: 'bitmask',
    name: 'Bitmask Backtracking',
    short: 'O(1) bit pruning',
    paradigm: 'Recursion and Backtracking',
    defaultView: 'board',
    complexity: {
      time: 'O(n!)',
      space: 'O(n)',
      recurrence: 'T(r) = |safe(r)|·T(r + 1) + O(1)'
    },
    description:
      'Encodes column and both diagonal constraints into three integer bitmasks so safe columns are extracted in O(1) bit operations.',
    color: colors[1],
    pseudocode: BITMASK_PSEUDOCODE,
    run: bitmaskBacktracking
  },
  {
    id: 'brute',
    name: 'Brute-Force Enumeration',
    short: 'Unpruned nⁿ tree',
    paradigm: 'Recursion and Backtracking',
    defaultView: 'board',
    complexity: {
      time: 'O(nⁿ · n²)',
      space: 'O(n)',
      recurrence: 'T(r) = n·T(r + 1) + O(1)'
    },
    description:
      'Places a queen in every column of every row and checks conflicts only at full leaves—exposing the massive subtree savings of backtracking.',
    color: colors[2],
    pseudocode: BRUTE_PSEUDOCODE,
    run: bruteQueens
  }
];
