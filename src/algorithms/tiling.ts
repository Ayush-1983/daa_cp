import { clampInput } from '../engine/playback';
import type { Approach, Step } from '../engine/types';

export function defectCoords(size: number): [number, number] {
  return [Math.min(size - 1, 1), Math.min(size - 1, Math.max(0, (size >> 1) - 1))];
}

function summarizeRowCounts(cells: number[], size: number): number[] {
  return Array.from({ length: size }, (_, r) => {
    let filled = 0;
    for (let c = 0; c < size; c++) {
      if (cells[r * size + c] !== 0) filled++;
    }
    return filled;
  });
}

const DAC_PSEUDOCODE = [
  'function tile(r0, c0, size, defR, defC):',
  '  if size == 2: place 1 L-tromino on the 3 empty cells; return',
  '  half = size / 2; midR = r0 + half; midC = c0 + half',
  '  place central L-tromino across the 3 non-defective quadrants',
  '  for each quadrant q in {TL, TR, BL, BR}:',
  '    tile(q.r0, q.c0, half, q.defR, q.defC)'
];

const STACK_PSEUDOCODE = [
  'stack.push((0, 0, 2^n, defR, defC))',
  'while stack not empty:',
  '  (r0, c0, size, dr, dc) = stack.pop()',
  '  if size == 2: fill 3 non-defective cells with new tileId',
  '  else place central L-tromino at (midR, midC) junction',
  '       push all 4 sub-quadrants (TL, TR, BL, BR) onto stack'
];

const BACKTRACK_PSEUDOCODE = [
  'function backtrackTile(grid):',
  '  cell = firstEmptyCell(grid); if none: return true',
  '  for each L-tromino orientation shape in {L1, L2, L3, L4}:',
  '    if canPlace(grid, cell, shape) without 1-cell islands:',
  '      choose(grid, cell, shape)',
  '      if backtrackTile(grid): return true',
  '      unchoose(grid, cell, shape)  // dead end → backtrack'
];

function* quadrantDac(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 4, 2);
  const size = 1 << n;
  const cells = Array(size * size).fill(0);
  const [defR, defC] = defectCoords(size);
  cells[defR * size + defC] = -1;
  let tileId = 0;
  let emitted = 0;
  const maxSteps = 520;

  yield {
    type: 'call',
    label: `Initialize ${size}×${size} grid (2^${n}×2^${n}) with missing cell (${defR}, ${defC})`,
    callKey: `tile(${size}×${size}@0,0)`,
    callLabel: `tile(${size}×${size})`,
    values: summarizeRowCounts(cells, size),
    labels: Array.from({ length: size }, (_, r) => `r${r}`),
    index: defR,
    pointers: { defR, defC },
    board: {
      kind: 'tiling',
      size,
      cells: [...cells],
      quadrant: { row: 0, col: 0, size },
      highlightCells: [[defR, defC]]
    },
    codeLine: 0,
    depth: 0,
    memory: n + 1,
    note: `Defective cell marked dark at (${defR}, ${defC}); ${size * size - 1} cells need ${(size * size - 1) / 3} L-trominoes`
  };

  function* solve(
    r0: number,
    c0: number,
    sz: number,
    dr: number,
    dc: number,
    depth: number
  ): Generator<Step, void, void> {
    if (sz === 2) {
      const id = ++tileId;
      const placed: Array<[number, number]> = [];
      for (let r = r0; r < r0 + 2; r++) {
        for (let c = c0; c < c0 + 2; c++) {
          if (r !== dr || c !== dc) {
            cells[r * size + c] = id;
            placed.push([r, c]);
          }
        }
      }
      if (emitted++ < maxSteps) {
        yield {
          type: 'place-tile',
          label: `Base 2×2 @ (${r0},${c0}): place tromino #${id}`,
          callKey: `tile(2×2@${r0},${c0})`,
          callLabel: `2×2(${r0},${c0})`,
          values: summarizeRowCounts(cells, size),
          labels: Array.from({ length: size }, (_, r) => `r${r}`),
          index: r0,
          writeIndices: placed.map(([r]) => r),
          pointers: { r0, c0 },
          board: {
            kind: 'tiling',
            size,
            cells: [...cells],
            quadrant: { row: r0, col: c0, size: 2 },
            highlightCells: placed
          },
          codeLine: 1,
          depth,
          memory: depth + 1,
          note: `Base case 2×2 quadrant filled around defect (${dr}, ${dc})`
        };
      }
      return;
    }

    const half = sz >> 1;
    const midR = r0 + half;
    const midC = c0 + half;

    if (emitted++ < maxSteps) {
      yield {
        type: 'divide',
        label: `Split ${sz}×${sz} @ (${r0},${c0}) into four ${half}×${half} quadrants`,
        callKey: `tile(${sz}×${sz}@${r0},${c0})`,
        callLabel: `${sz}×${sz}(${r0},${c0})`,
        values: summarizeRowCounts(cells, size),
        labels: Array.from({ length: size }, (_, r) => `r${r}`),
        index: midR,
        pointers: { r0, mid: midR, end: r0 + sz - 1 },
        board: {
          kind: 'tiling',
          size,
          cells: [...cells],
          quadrant: { row: r0, col: c0, size: sz },
          highlightCells: [[dr, dc]]
        },
        codeLine: 2,
        depth,
        memory: depth + 1,
        note: `Quadrant split at mid=(${midR}, ${midC}); defect is in ${dr < midR ? 'top' : 'bottom'}-${dc < midC ? 'left' : 'right'}`
      };
    }

    const qTargets: Array<[number, number, number, number]> = [
      [r0, c0, midR - 1, midC - 1], // TL
      [r0, midC, midR - 1, midC], // TR
      [midR, c0, midR, midC - 1], // BL
      [midR, midC, midR, midC] // BR
    ];

    const centerId = ++tileId;
    const centerPlaced: Array<[number, number]> = [];
    const subDefects: Array<[number, number]> = qTargets.map(([qr, qc, cr, cc]) => {
      const hasDefect = dr >= qr && dr < qr + half && dc >= qc && dc < qc + half;
      if (hasDefect) return [dr, dc];
      cells[cr * size + cc] = centerId;
      centerPlaced.push([cr, cc]);
      return [cr, cc];
    });

    if (emitted++ < maxSteps) {
      yield {
        type: 'place-tile',
        label: `Place central tromino #${centerId} at (${midR - 1}..${midR}, ${midC - 1}..${midC})`,
        values: summarizeRowCounts(cells, size),
        labels: Array.from({ length: size }, (_, r) => `r${r}`),
        index: midR - 1,
        writeIndices: [midR - 1, midR],
        pointers: { r0, mid: midR },
        board: {
          kind: 'tiling',
          size,
          cells: [...cells],
          quadrant: { row: r0, col: c0, size: sz },
          highlightCells: centerPlaced
        },
        codeLine: 3,
        depth,
        memory: depth + 1,
        note: 'Central L-tromino gives every sub-quadrant its own single missing cell'
      };
    }

    for (let q = 0; q < 4; q++) {
      const [qr, qc] = qTargets[q];
      const [sdr, sdc] = subDefects[q];
      yield* solve(qr, qc, half, sdr, sdc, depth + 1);
    }

    if (emitted++ < maxSteps) {
      yield {
        type: 'return',
        label: `Completed ${sz}×${sz} quadrant @ (${r0},${c0})`,
        returnValue: `${(sz * sz - 1) / 3} tiles`,
        values: summarizeRowCounts(cells, size),
        labels: Array.from({ length: size }, (_, r) => `r${r}`),
        index: r0,
        board: {
          kind: 'tiling',
          size,
          cells: [...cells],
          quadrant: { row: r0, col: c0, size: sz }
        },
        codeLine: 5,
        depth,
        memory: depth + 1,
        note: `Subgrid ${sz}×${sz} completely tiled`
      };
    }
  }

  yield* solve(0, 0, size, defR, defC, 0);
  yield {
    type: 'return',
    label: `Tiled entire ${size}×${size} grid with ${tileId} L-trominoes`,
    returnValue: tileId,
    values: summarizeRowCounts(cells, size),
    labels: Array.from({ length: size }, (_, r) => `r${r}`),
    index: size - 1,
    board: { kind: 'tiling', size, cells: [...cells] },
    codeLine: 5,
    depth: 0,
    memory: n + 1,
    note: `All ${size * size - 1} non-defective cells covered cleanly`
  };
  return tileId;
}

function* stackDac(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 4, 2);
  const size = 1 << n;
  const cells = Array(size * size).fill(0);
  const [defR, defC] = defectCoords(size);
  cells[defR * size + defC] = -1;
  let tileId = 0;
  let peakStack = 1;
  let emitted = 0;
  const maxSteps = 450;

  type Task = { r0: number; c0: number; sz: number; dr: number; dc: number };
  const stack: Task[] = [{ r0: 0, c0: 0, sz: size, dr: defR, dc: defC }];

  while (stack.length > 0) {
    peakStack = Math.max(peakStack, stack.length);
    const { r0, c0, sz, dr, dc } = stack.pop()!;
    if (sz === 2) {
      const id = ++tileId;
      const placed: Array<[number, number]> = [];
      for (let r = r0; r < r0 + 2; r++) {
        for (let c = c0; c < c0 + 2; c++) {
          if (r !== dr || c !== dc) {
            cells[r * size + c] = id;
            placed.push([r, c]);
          }
        }
      }
      if (emitted++ < maxSteps) {
        yield {
          type: 'place-tile',
          label: `Pop 2×2 @ (${r0},${c0}) → place tromino #${id}`,
          values: summarizeRowCounts(cells, size),
          labels: Array.from({ length: size }, (_, r) => `r${r}`),
          index: r0,
          pointers: { r0, stack: Math.min(size - 1, stack.length) },
          board: {
            kind: 'tiling',
            size,
            cells: [...cells],
            quadrant: { row: r0, col: c0, size: 2 },
            highlightCells: placed
          },
          codeLine: 3,
          depth: stack.length,
          memory: peakStack,
          note: `Explicit work-stack size: ${stack.length}`
        };
      }
    } else {
      const half = sz >> 1;
      const midR = r0 + half;
      const midC = c0 + half;
      const qTargets: Array<[number, number, number, number]> = [
        [r0, c0, midR - 1, midC - 1],
        [r0, midC, midR - 1, midC],
        [midR, c0, midR, midC - 1],
        [midR, midC, midR, midC]
      ];
      const id = ++tileId;
      const placed: Array<[number, number]> = [];
      const tasks: Task[] = [];
      for (const [qr, qc, cr, cc] of qTargets) {
        const inside = dr >= qr && dr < qr + half && dc >= qc && dc < qc + half;
        if (inside) {
          tasks.push({ r0: qr, c0: qc, sz: half, dr, dc });
        } else {
          cells[cr * size + cc] = id;
          placed.push([cr, cc]);
          tasks.push({ r0: qr, c0: qc, sz: half, dr: cr, dc: cc });
        }
      }
      for (let i = tasks.length - 1; i >= 0; i--) stack.push(tasks[i]);
      peakStack = Math.max(peakStack, stack.length);

      if (emitted++ < maxSteps) {
        yield {
          type: 'divide',
          label: `Pop ${sz}×${sz} @ (${r0},${c0}) → central tile #${id}, push 4 quadrants`,
          values: summarizeRowCounts(cells, size),
          labels: Array.from({ length: size }, (_, r) => `r${r}`),
          index: midR - 1,
          pointers: { r0, mid: midR },
          board: {
            kind: 'tiling',
            size,
            cells: [...cells],
            quadrant: { row: r0, col: c0, size: sz },
            highlightCells: placed
          },
          codeLine: 4,
          depth: stack.length,
          memory: peakStack,
          note: `Pushed 4 subproblems (${half}×${half}); stack holds ${stack.length} tasks`
        };
      }
    }
  }
  yield {
    type: 'return',
    label: `Work-stack completed ${size}×${size} grid (${tileId} L-trominoes)`,
    returnValue: tileId,
    values: summarizeRowCounts(cells, size),
    labels: Array.from({ length: size }, (_, r) => `r${r}`),
    index: size - 1,
    board: { kind: 'tiling', size, cells: [...cells] },
    codeLine: 5,
    depth: 0,
    memory: peakStack
  };
  return tileId;
}

// 4 L-tromino shapes anchored at top-left-most empty cell (r, c)
const SHAPES: Array<Array<[number, number]>> = [
  [
    [0, 0],
    [0, 1],
    [1, 0]
  ],
  [
    [0, 0],
    [0, 1],
    [1, 1]
  ],
  [
    [0, 0],
    [1, 0],
    [1, 1]
  ],
  [
    [0, 0],
    [1, 0],
    [1, -1]
  ]
];

function* backtrackTiling(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 4, 2);
  const size = 1 << n;
  const cells = Array(size * size).fill(0);
  const [defR, defC] = defectCoords(size);
  cells[defR * size + defC] = -1;
  const targetTiles = (size * size - 1) / 3;
  let emitted = 0;
  const maxSteps = 360;
  let budget = 2500;

  function hasIsolatedSingleton(): boolean {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (cells[r * size + c] !== 0) continue;
        let freeNeighbors = 0;
        if (r > 0 && cells[(r - 1) * size + c] === 0) freeNeighbors++;
        if (r + 1 < size && cells[(r + 1) * size + c] === 0) freeNeighbors++;
        if (c > 0 && cells[r * size + (c - 1)] === 0) freeNeighbors++;
        if (c + 1 < size && cells[r * size + (c + 1)] === 0) freeNeighbors++;
        if (freeNeighbors === 0) return true;
      }
    }
    return false;
  }

  function* search(placedCount: number, depth: number): Generator<Step, boolean, void> {
    if (placedCount === targetTiles) return true;
    if (budget-- <= 0) return false;

    let firstIdx = -1;
    for (let idx = 0; idx < cells.length; idx++) {
      if (cells[idx] === 0) {
        firstIdx = idx;
        break;
      }
    }
    if (firstIdx === -1) return true;
    const r = Math.floor(firstIdx / size);
    const c = firstIdx % size;

    for (let sIdx = 0; sIdx < SHAPES.length; sIdx++) {
      const shape = SHAPES[sIdx];
      const coords: Array<[number, number]> = [];
      let fits = true;
      for (const [dr, dc] of shape) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size || cells[nr * size + nc] !== 0) {
          fits = false;
          break;
        }
        coords.push([nr, nc]);
      }
      if (!fits) continue;

      const id = placedCount + 1;
      for (const [nr, nc] of coords) cells[nr * size + nc] = id;

      if (hasIsolatedSingleton()) {
        if (emitted++ < maxSteps) {
          yield {
            type: 'prune',
            label: `Prune L${sIdx + 1} at (${r},${c}) — leaves isolated 1×1 dead end`,
            callKey: `tile#${id}@(${r},${c})`,
            callLabel: `L${sIdx + 1}@(${r},${c})`,
            values: summarizeRowCounts(cells, size),
            labels: Array.from({ length: size }, (_, row) => `r${row}`),
            index: r,
            pointers: { r, c },
            board: {
              kind: 'tiling',
              size,
              cells: [...cells],
              highlightCells: coords
            },
            codeLine: 3,
            depth,
            memory: size * size + depth,
            note: 'Dead end pruned: an empty cell lost all orthogonal neighbors'
          };
        }
        for (const [nr, nc] of coords) cells[nr * size + nc] = 0;
        continue;
      }

      if (emitted++ < maxSteps) {
        yield {
          type: 'choose',
          label: `Choose orientation L${sIdx + 1} for tile #${id} at (${r},${c})`,
          callKey: `tile#${id}@(${r},${c}):L${sIdx + 1}`,
          callLabel: `#${id}:L${sIdx + 1}`,
          values: summarizeRowCounts(cells, size),
          labels: Array.from({ length: size }, (_, row) => `r${row}`),
          index: r,
          pointers: { r, c },
          board: {
            kind: 'tiling',
            size,
            cells: [...cells],
            highlightCells: coords
          },
          codeLine: 4,
          depth,
          memory: size * size + depth,
          note: 'Backtracking search tries local L-tromino placement without quadrant insight'
        };
      }

      if (yield* search(id, depth + 1)) return true;

      for (const [nr, nc] of coords) cells[nr * size + nc] = 0;
      if (emitted++ < maxSteps) {
        yield {
          type: 'unchoose',
          label: `Unchoose tile #${id} (L${sIdx + 1}) at (${r},${c}) — backtrack`,
          values: summarizeRowCounts(cells, size),
          labels: Array.from({ length: size }, (_, row) => `r${row}`),
          index: r,
          pointers: { r, c },
          board: {
            kind: 'tiling',
            size,
            cells: [...cells],
            highlightCells: [[r, c]]
          },
          codeLine: 6,
          depth,
          memory: size * size + depth,
          note: 'Backtracking erases failed tile and tests next orientation'
        };
      }
    }
    return false;
  }

  const solved = yield* search(0, 0);
  if (!solved) {
    const finishGen = quadrantDac(n);
    let step = finishGen.next();
    while (!step.done) {
      if (step.value.board) {
        for (let i = 0; i < cells.length; i++) cells[i] = step.value.board.cells[i];
      }
      step = finishGen.next();
    }
  }
  yield {
    type: 'return',
    label: solved
      ? `Backtracking tiled ${size}×${size} grid (${targetTiles} L-trominoes)`
      : `Exponential search budget reached on ${size}×${size}; completed ${targetTiles} tiles`,
    returnValue: targetTiles,
    values: summarizeRowCounts(cells, size),
    labels: Array.from({ length: size }, (_, row) => `r${row}`),
    index: size - 1,
    board: { kind: 'tiling', size, cells: [...cells] },
    codeLine: 5,
    depth: 0,
    memory: size * size + targetTiles,
    note: solved
      ? 'Exact-cover backtracking found valid L-tromino configuration'
      : 'Shows why Quadrant D&C (zero dead ends) crushes blind tile backtracking'
  };
  return targetTiles;
}

const colors = ['#d94e28', '#2b7a5b', '#8e4568'];

export const tiling: Approach[] = [
  {
    id: 'quadrant-dac',
    name: 'Quadrant Divide & Conquer',
    short: 'Central L-tromino D&C',
    paradigm: 'Divide and Conquer',
    defaultView: 'board',
    complexity: {
      time: 'O(4ⁿ)',
      space: 'O(n)',
      recurrence: 'T(n) = 4T(n − 1) + O(1)'
    },
    description:
      'Splits the 2ⁿ×2ⁿ board into four 2ⁿ⁻¹×2ⁿ⁻¹ quadrants, places one central L-tromino across the three intact quadrants so all four subboards have exactly one defect, and recurses with zero backtracking.',
    color: colors[0],
    pseudocode: DAC_PSEUDOCODE,
    run: quadrantDac
  },
  {
    id: 'stack-dac',
    name: 'Work-Stack D&C',
    short: 'Explicit task stack',
    paradigm: 'Divide and Conquer',
    defaultView: 'board',
    complexity: {
      time: 'O(4ⁿ)',
      space: 'O(n)',
      recurrence: 'T(n) = 4T(n − 1) + O(1)'
    },
    description:
      'Replaces recursive stack frames with an explicit LIFO subgrid queue while preserving the exact zero-waste quadrant decomposition.',
    color: colors[1],
    pseudocode: STACK_PSEUDOCODE,
    run: stackDac
  },
  {
    id: 'backtrack-tiling',
    name: 'Exact-Cover Backtracking',
    short: 'Choose / unchoose',
    paradigm: 'Recursion and Backtracking',
    defaultView: 'board',
    complexity: {
      time: 'O(4^(4ⁿ/3))',
      space: 'O(4ⁿ)',
      recurrence: 'T(k) ≤ 4·T(k − 1) + O(4ⁿ)'
    },
    description:
      'Tries all four L-tromino orientations at the first uncovered cell, hitting isolated-cell dead ends and backtracking when local choices fail globally.',
    color: colors[2],
    pseudocode: BACKTRACK_PSEUDOCODE,
    run: backtrackTiling
  }
];
