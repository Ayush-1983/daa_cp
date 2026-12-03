import { clampInput } from '../engine/playback';
import type { Approach, Step } from '../engine/types';

export type Interval = { id: number; start: number; finish: number };

export function generateIntervals(n: number): Interval[] {
  const count = clampInput(n, 3, 16, 8);
  let seed = (0x517cc1b7 ^ count) >>> 0;
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  };
  const raw: Array<{ start: number; finish: number }> = [];
  for (let i = 0; i < count; i++) {
    const start = (nextRand() >>> 8) % (count * 2 + 4);
    const duration = 2 + ((nextRand() >>> 8) % 6);
    raw.push({ start, finish: start + duration });
  }
  raw.sort((a, b) => a.finish - b.finish || a.start - b.start);
  return raw.map((iv, idx) => ({ id: idx + 1, start: iv.start, finish: iv.finish }));
}

const GREEDY_PSEUDOCODE = [
  'sort activities by non-decreasing finish time f[0..n-1]',
  'selected = {0}; lastFinish = f[0]',
  'for i = 1 to n - 1:',
  '  if s[i] >= lastFinish:           // compatible!',
  '    selected.add(i); lastFinish = f[i]',
  '  else: skip overlapping activity i',
  'return |selected|'
];

const DP_PSEUDOCODE = [
  'sort activities by finish time; dp[0..n-1] = 1',
  'for i = 1 to n - 1:',
  '  for j = 0 to i - 1:',
  '    if f[j] <= s[i]:',
  '      dp[i] = max(dp[i], dp[j] + 1)',
  'return max(dp[0..n-1])'
];

const DAC_PSEUDOCODE = [
  'function maxActivities(i, j):   // S_ij = {k : f[i] <= s[k] and f[k] <= s[j]}',
  '  if S_ij is empty: return 0',
  '  best = 0',
  '  for each compatible activity k in S_ij:',
  '    best = max(best, maxActivities(i, k) + maxActivities(k, j) + 1)',
  '  return best'
];

const BACKTRACK_PSEUDOCODE = [
  'function backtrackSelect(idx, lastFinish, count):',
  '  if idx == n: best = max(best, count); return',
  '  if s[idx] >= lastFinish:',
  '    choose idx → backtrackSelect(idx + 1, f[idx], count + 1)',
  '    unchoose idx',
  '  backtrackSelect(idx + 1, lastFinish, count)  // skip idx'
];

function* greedyIntervals(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 3, 16, 8);
  const ivs = generateIntervals(n);
  const chosen = Array(n).fill(0);
  chosen[0] = ivs[0].finish;
  let count = 1;
  let lastFinish = ivs[0].finish;
  let lastIdx = 0;

  yield {
    type: 'select',
    label: `Greedy pick #1: A1 [${ivs[0].start}, ${ivs[0].finish}) — earliest finish`,
    values: ivs.map((iv, idx) => (chosen[idx] ? iv.finish : Math.max(1, Math.round(iv.finish * 0.35)))),
    labels: ivs.map(iv => `[${iv.start},${iv.finish})`),
    index: 0,
    writeIndices: [0],
    pointers: { last: 0, i: 0 },
    codeLine: 1,
    memory: 1,
    note: 'Greedy choice property: earliest finish leaves maximum room for remaining intervals'
  };

  for (let i = 1; i < n; i++) {
    const compatible = ivs[i].start >= lastFinish;
    if (compatible) {
      count++;
      chosen[i] = ivs[i].finish;
      lastFinish = ivs[i].finish;
      lastIdx = i;
      yield {
        type: 'select',
        label: `Accept A${i + 1} [${ivs[i].start}, ${ivs[i].finish}) ≥ lastFinish ${ivs[lastIdx].start <= lastFinish ? '' : ''}(total = ${count})`,
        values: ivs.map((iv, idx) => (chosen[idx] ? iv.finish : Math.max(1, Math.round(iv.finish * 0.35)))),
        labels: ivs.map(iv => `A${iv.id}`),
        index: i,
        readIndices: [lastIdx],
        writeIndices: [i],
        pointers: { last: lastIdx, i },
        codeLine: 4,
        memory: 1,
        note: `Compatible: start ${ivs[i].start} ≥ previous finish; selected ${count} intervals`
      };
    } else {
      yield {
        type: 'prune',
        label: `Reject A${i + 1} [${ivs[i].start}, ${ivs[i].finish}) — overlaps finish ${lastFinish}`,
        values: ivs.map((iv, idx) => (chosen[idx] ? iv.finish : Math.max(1, Math.round(iv.finish * 0.35)))),
        labels: ivs.map(iv => `A${iv.id}`),
        index: i,
        readIndices: [lastIdx, i],
        pointers: { last: lastIdx, i },
        codeLine: 5,
        memory: 1,
        note: `Overlap: start ${ivs[i].start} < ${lastFinish} — skipped in O(1)`
      };
    }
  }
  return count;
}

function* dpIntervals(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 3, 16, 8);
  const ivs = generateIntervals(n);
  const dp = Array(n).fill(1);
  let best = 1;

  yield {
    type: 'cell-fill',
    label: `Initialize dp[0..${n - 1}] = 1 on finish-sorted activities`,
    values: [...dp],
    labels: ivs.map(iv => `A${iv.id}`),
    index: 0,
    pointers: { i: 0 },
    codeLine: 0,
    memory: n,
    note: 'dp[i] = max compatible activities ending with A_{i+1}'
  };

  for (let i = 1; i < n; i++) {
    for (let j = 0; j < i; j++) {
      const compatible = ivs[j].finish <= ivs[i].start;
      yield {
        type: 'compare',
        label: `Check A${j + 1} (f=${ivs[j].finish}) ≤ A${i + 1} (s=${ivs[i].start}): ${compatible ? 'compatible' : 'overlap'}`,
        values: [...dp],
        labels: ivs.map(iv => `A${iv.id}`),
        index: i,
        readIndices: [j],
        pointers: { j, i },
        codeLine: 3,
        memory: n,
        note: 'O(n²) pairwise compatibility transitions'
      };
      if (compatible && dp[j] + 1 > dp[i]) {
        dp[i] = dp[j] + 1;
        best = Math.max(best, dp[i]);
        yield {
          type: 'cell-fill',
          label: `Update dp[${i}] = dp[${j}] + 1 = ${dp[i]}`,
          values: [...dp],
          labels: ivs.map(iv => `A${iv.id}`),
          index: i,
          readIndices: [j],
          writeIndices: [i],
          pointers: { j, i },
          codeLine: 4,
          memory: n,
          note: `Best chain ending at A${i + 1} has length ${dp[i]}`
        };
      }
    }
  }
  return best;
}

function* dacIntervals(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 3, 16, 8);
  const ivs = generateIntervals(n);
  // Add sentinel boundaries A_0 = (-∞, -1) and A_{n+1} = (∞, ∞) per CLRS §16.1
  const ext: Interval[] = [
    { id: 0, start: -2, finish: -1 },
    ...ivs,
    { id: n + 1, start: 100000, finish: 100001 }
  ];
  const visits = Array(n).fill(0);
  let emitted = 0;
  const maxSteps = 420;
  // Cap pure unmemoized D&C recursion on larger n via exact subproblem fallback after 420 steps
  const memoFallback = new Map<string, number>();

  function* solve(i: number, j: number, depth: number): Generator<Step, number, void> {
    const key = `${i}:${j}`;
    if (emitted >= maxSteps && memoFallback.has(key)) {
      return memoFallback.get(key)!;
    }

    const candidates: number[] = [];
    for (let k = i + 1; k < j; k++) {
      if (ext[k].start >= ext[i].finish && ext[k].finish <= ext[j].start) {
        candidates.push(k);
      }
    }

    if (emitted++ < maxSteps) {
      yield {
        type: 'divide',
        label: `Split S(${i},${j}): ${candidates.length} compatible midpoint candidate${candidates.length === 1 ? '' : 's'}`,
        callKey: `S(${i},${j})`,
        callLabel: `S(${i},${j})`,
        values: visits.map(v => Math.max(1, v)),
        labels: ivs.map(iv => `A${iv.id}`),
        index: Math.min(n - 1, Math.max(0, (candidates[0] ?? 1) - 1)),
        pointers: {
          low: Math.max(0, i - 1),
          high: Math.min(n - 1, j - 1)
        },
        codeLine: 0,
        depth,
        memory: depth + 1,
        note: 'CLRS §16.1 recurrence splits S_ij into S_ik and S_kj around every k — recomputing overlapping subproblems!'
      };
    }

    if (candidates.length === 0) {
      memoFallback.set(key, 0);
      return 0;
    }

    let best = 0;
    for (const k of candidates) {
      visits[k - 1]++;
      const left = yield* solve(i, k, depth + 1);
      const right = yield* solve(k, j, depth + 1);
      best = Math.max(best, left + right + 1);
    }

    if (emitted++ < maxSteps) {
      yield {
        type: 'return',
        label: `S(${i},${j}) → best = ${best}`,
        returnValue: best,
        values: visits.map(v => Math.max(1, v)),
        labels: ivs.map(iv => `A${iv.id}`),
        index: Math.min(n - 1, Math.max(0, i)),
        codeLine: 5,
        depth,
        memory: depth + 1,
        note: 'Bar height = times each activity acted as D&C partition pivot'
      };
    }
    memoFallback.set(key, best);
    return best;
  }

  return yield* solve(0, n + 1, 0);
}

function* backtrackIntervals(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 3, 16, 8);
  const ivs = generateIntervals(n);
  const active = Array(n).fill(0);
  let best = 0;
  let emitted = 0;
  const maxSteps = 420;

  function* search(idx: number, lastFinish: number, count: number, depth: number): Generator<Step, void, void> {
    if (count + (n - idx) <= best) {
      // Even if all remaining were compatible, cannot beat current best? Keep pure subset backtracking for small n,
      // only bound when trace exceeds maxSteps so large n stays instant!
      if (emitted >= maxSteps) return;
    }
    if (idx === n) {
      if (count > best) best = count;
      if (emitted++ < maxSteps) {
        yield {
          type: 'return',
          label: `Leaf reached: subset size = ${count} (best = ${best})`,
          returnValue: count,
          values: ivs.map((_, i) => (active[i] ? ivs[i].finish : 1)),
          labels: ivs.map(iv => `A${iv.id}`),
          index: n - 1,
          codeLine: 1,
          depth,
          memory: n,
          note: `Best compatible subset size so far: ${best}`
        };
      }
      return;
    }

    if (ivs[idx].start >= lastFinish) {
      active[idx] = 1;
      if (emitted++ < maxSteps) {
        yield {
          type: 'choose',
          label: `Choose A${idx + 1} [${ivs[idx].start}, ${ivs[idx].finish})`,
          callKey: `inc(A${idx + 1},f=${lastFinish})`,
          callLabel: `+A${idx + 1}`,
          values: ivs.map((_, i) => (active[i] ? ivs[i].finish : 1)),
          labels: ivs.map(iv => `A${iv.id}`),
          index: idx,
          writeIndices: [idx],
          pointers: { idx },
          codeLine: 3,
          depth,
          memory: n,
          note: 'Include compatible interval and explore remaining suffix'
        };
      }
      yield* search(idx + 1, ivs[idx].finish, count + 1, depth + 1);
      active[idx] = 0;
      if (emitted++ < maxSteps) {
        yield {
          type: 'unchoose',
          label: `Unchoose A${idx + 1} — try excluding it`,
          values: ivs.map((_, i) => (active[i] ? ivs[i].finish : 1)),
          labels: ivs.map(iv => `A${iv.id}`),
          index: idx,
          pointers: { idx },
          codeLine: 4,
          depth,
          memory: n,
          note: 'Backtrack to test whether skipping A_{idx+1} unlocks more intervals later'
        };
      }
    } else if (emitted++ < maxSteps) {
      yield {
        type: 'prune',
        label: `Prune +A${idx + 1} (${ivs[idx].start} < ${lastFinish})`,
        callKey: `conflict(A${idx + 1})`,
        callLabel: `✗A${idx + 1}`,
        values: ivs.map((_, i) => (active[i] ? ivs[i].finish : 1)),
        labels: ivs.map(iv => `A${iv.id}`),
        index: idx,
        pointers: { idx },
        codeLine: 2,
        depth,
        memory: n,
        note: 'Cannot include overlapping interval; only skip branch remains'
      };
    }

    yield* search(idx + 1, lastFinish, count, depth + 1);
  }

  yield* search(0, -1, 0, 0);
  return best;
}

const colors = ['#2b7a5b', '#c4841d', '#3b6ea5', '#d94e28'];

export const activitySelection: Approach[] = [
  {
    id: 'greedy',
    name: 'Earliest-Finish Greedy',
    short: 'Greedy choice',
    paradigm: 'Greedy',
    complexity: {
      time: 'O(n log n)',
      space: 'O(1)',
      recurrence: 'T(n) = T_sort(n) + O(n)'
    },
    description:
      'Commits irrevocably to the compatible activity with the earliest finish time—proving that the greedy choice property collapses DP and D&C into a single linear scan after sorting.',
    color: colors[0],
    pseudocode: GREEDY_PSEUDOCODE,
    run: greedyIntervals
  },
  {
    id: 'dp',
    name: 'Dynamic Programming',
    short: 'O(n²) prefix table',
    paradigm: 'Dynamic Programming',
    complexity: {
      time: 'O(n²)',
      space: 'O(n)',
      recurrence: 'dp[i] = 1 + max_{f[j]≤s[i]} dp[j]'
    },
    description:
      'Tabulates the longest compatible chain ending at every activity without relying on the greedy-choice theorem.',
    color: colors[1],
    pseudocode: DP_PSEUDOCODE,
    run: dpIntervals
  },
  {
    id: 'dac',
    name: 'Divide & Conquer Split',
    short: 'CLRS S_ij partition',
    paradigm: 'Divide and Conquer',
    complexity: {
      time: 'O(2ⁿ)',
      space: 'O(n)',
      recurrence: 'c[i,j] = max_{k∈S_ij}(c[i,k] + c[k,j] + 1)'
    },
    description:
      'Recursively partitions each time window (f_i, s_j) around every compatible midpoint activity k, exposing severe overlapping subproblems when unmemoized.',
    color: colors[2],
    pseudocode: DAC_PSEUDOCODE,
    run: dacIntervals
  },
  {
    id: 'backtrack',
    name: 'Backtracking Search',
    short: 'Include / exclude tree',
    paradigm: 'Recursion and Backtracking',
    complexity: {
      time: 'O(2ⁿ)',
      space: 'O(n)',
      recurrence: 'T(n) ≤ 2T(n − 1) + O(1)'
    },
    description:
      'Explores compatible subsets via choose / explore / unchoose, pruning overlapping branches.',
    color: colors[3],
    pseudocode: BACKTRACK_PSEUDOCODE,
    run: backtrackIntervals
  }
];
