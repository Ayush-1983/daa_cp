import { clampInput } from '../engine/playback';
import type { Approach, Step } from '../engine/types';

function* naive(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 0, 16, 8);
  const calls = Array(n + 1).fill(0);
  function* solve(k: number, depth = 0): Generator<Step, number, void> {
    calls[k]++;
    yield {
      type: 'call',
      label: `fib(${k}) — call #${calls[k]}`,
      callKey: `fib(${k})`,
      callLabel: `fib(${k})`,
      values: [...calls],
      index: k,
      writeIndices: [k],
      pointers: { k },
      codeLine: 0,
      depth,
      memory: depth + 1,
      note: 'Bar height = recursive invocations of fib(k) for k = 0..n'
    };
    if (k < 2) {
      yield {
        type: 'return',
        label: `base fib(${k}) = ${k}`,
        returnValue: k,
        values: [...calls],
        index: k,
        pointers: { k },
        codeLine: 1,
        depth,
        memory: depth + 1,
        note: 'Base case returns k directly'
      };
      return k;
    }
    const a = yield* solve(k - 1, depth + 1);
    const b = yield* solve(k - 2, depth + 1);
    yield {
      type: 'return',
      label: `fib(${k}) = ${a} + ${b} = ${a + b}`,
      returnValue: a + b,
      values: [...calls],
      index: k,
      readIndices: [k - 1, k - 2],
      pointers: { k },
      codeLine: 2,
      depth,
      memory: depth + 1,
      note: 'Combines fib(k−1) + fib(k−2)'
    };
    return a + b;
  }
  return yield* solve(n, 0);
}

function* memoized(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 0, 16, 8);
  const cache = new Map<number, number>();
  const table = Array(n + 1).fill(0);
  function* memo(k: number, depth = 0): Generator<Step, number, void> {
    yield {
      type: 'call',
      label: `fib(${k})`,
      callKey: `fib(${k})`,
      callLabel: `fib(${k})`,
      values: [...table],
      index: k,
      pointers: { k },
      codeLine: 0,
      depth,
      memory: cache.size + depth + 1,
      note: 'Cached Fibonacci values F(0..n)'
    };
    if (cache.has(k)) {
      const v = cache.get(k)!;
      yield {
        type: 'cache-hit',
        label: `cache[${k}] → ${v}`,
        returnValue: v,
        values: [...table],
        index: k,
        readIndices: [k],
        pointers: { k },
        codeLine: 1,
        depth,
        memory: cache.size + depth + 1,
        note: 'O(1) cache hit avoids recomputing subtree'
      };
      return v;
    }
    if (k < 2) {
      table[k] = k;
      cache.set(k, k);
      yield {
        type: 'return',
        label: `base cache[${k}] = ${k}`,
        returnValue: k,
        values: [...table],
        index: k,
        writeIndices: [k],
        pointers: { k },
        codeLine: 2,
        depth,
        memory: cache.size + depth + 1,
        note: 'Store base case in memo table'
      };
      return k;
    }
    const v = (yield* memo(k - 1, depth + 1)) + (yield* memo(k - 2, depth + 1));
    cache.set(k, v);
    table[k] = v;
    yield {
      type: 'return',
      label: `store cache[${k}] = ${v}`,
      returnValue: v,
      values: [...table],
      index: k,
      readIndices: [k - 1, k - 2],
      writeIndices: [k],
      pointers: { k },
      codeLine: 3,
      depth,
      memory: cache.size + depth + 1,
      note: 'Cached Fibonacci values F(0..n)'
    };
    return v;
  }
  return yield* memo(n, 0);
}

function* bottom(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 0, 16, 8);
  if (n < 2) {
    const base = n === 0 ? [0] : [0, 1];
    yield {
      type: 'cell-fill',
      label: `Base case F${n} = ${n}`,
      values: base,
      index: n,
      writeIndices: [n],
      pointers: { i: n },
      codeLine: 0,
      memory: base.length,
      note: 'Bottom-up DP array F(0..n)'
    };
    return n;
  }
  const a = Array(n + 1).fill(0);
  a[1] = 1;
  yield {
    type: 'cell-fill',
    label: 'Seed base cases F₀ = 0, F₁ = 1',
    values: [...a],
    index: 1,
    writeIndices: [0, 1],
    pointers: { i: 1 },
    codeLine: 1,
    memory: a.length,
    note: 'Bottom-up DP array F(0..n)'
  };
  for (let i = 2; i <= n; i++) {
    a[i] = a[i - 1] + a[i - 2];
    yield {
      type: 'cell-fill',
      label: `F${i} = ${a[i - 1]} + ${a[i - 2]} = ${a[i]}`,
      values: [...a],
      index: i,
      readIndices: [i - 2, i - 1],
      writeIndices: [i],
      pointers: { 'i-2': i - 2, 'i-1': i - 1, i },
      codeLine: 3,
      memory: a.length,
      note: 'Reads F[i−2] and F[i−1], writes F[i]'
    };
  }
  return a[n];
}

function* optimized(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 0, 16, 8);
  let a = 0;
  let b = 1;
  if (n === 0) {
    yield {
      type: 'cell-fill',
      label: 'Base case F₀ = 0',
      values: [0, 1],
      labels: ['F₀', 'F₁'],
      index: 0,
      pointers: { prev: 0, curr: 1 },
      codeLine: 0,
      memory: 2,
      note: 'Constant-space rolling pair (only 2 values retained)'
    };
    return 0;
  }
  yield {
    type: 'cell-fill',
    label: 'Initial window (F₀ = 0, F₁ = 1)',
    values: [a, b],
    labels: ['F₀', 'F₁'],
    index: 1,
    writeIndices: [0, 1],
    pointers: { prev: 0, curr: 1 },
    codeLine: 1,
    memory: 2,
    note: 'Constant-space rolling pair (only 2 values retained)'
  };
  for (let i = 2; i <= n; i++) {
    [a, b] = [b, a + b];
    yield {
      type: 'cell-fill',
      label: `step ${i}: window → (${a}, ${b})`,
      values: [a, b],
      labels: [`F${i - 1}`, `F${i}`],
      index: 1,
      readIndices: [0],
      writeIndices: [1],
      pointers: { prev: 0, curr: 1 },
      codeLine: 3,
      memory: 2,
      note: 'Constant-space rolling pair (only 2 values retained)'
    };
  }
  return b;
}

function* doubling(rawN: number): Generator<Step, number, void> {
  const n = clampInput(rawN, 0, 16, 8);
  const stack: number[] = [];
  function* f(k: number, d = 0): Generator<Step, [number, number], void> {
    stack.push(k);
    yield {
      type: 'divide',
      label: `pair(${k}) → halve to ⌊${k}/2⌋ = ${Math.floor(k / 2)}`,
      callKey: `pair(${k})`,
      callLabel: `pair(${k})`,
      values: [...stack],
      labels: stack.map(x => `k=${x}`),
      index: stack.length - 1,
      pointers: { top: stack.length - 1 },
      codeLine: 0,
      depth: d,
      memory: (d + 1) * 2,
      note: 'Divide & conquer halves exponent k at every call'
    };
    if (k === 0) {
      stack.pop();
      yield {
        type: 'return',
        label: 'pair(0) → (0, 1)',
        returnValue: '(0,1)',
        values: [0, 1],
        labels: ['F₀', 'F₁'],
        index: 0,
        codeLine: 1,
        depth: d,
        memory: (d + 1) * 2,
        note: 'Base pair (F₀ = 0, F₁ = 1)'
      };
      return [0, 1];
    }
    const [a, b] = yield* f(Math.floor(k / 2), d + 1);
    const c = a * (2 * b - a);
    const e = a * a + b * b;
    const r: [number, number] = k % 2 ? [e, c + e] : [c, e];
    stack.pop();
    yield {
      type: 'return',
      label: `pair(${k}) → (F${k}=${r[0]}, F${k + 1}=${r[1]})`,
      returnValue: `${r[0]}`,
      values: [r[0], r[1]],
      labels: [`F${k}`, `F${k + 1}`],
      index: 0,
      writeIndices: [0, 1],
      pointers: { Fk: 0, 'Fk+1': 1 },
      codeLine: 4,
      depth: d,
      memory: (d + 1) * 2,
      note: 'Fast-doubling identity combines half-step in O(1)'
    };
    return r;
  }
  const result = yield* f(n, 0);
  return result[0];
}

const colors = ['#d94e28', '#2b7a5b', '#c4841d', '#3b6ea5', '#8e4568'];

export const fibonacci: Approach[] = [
  {
    id: 'naive',
    name: 'Naive recursion',
    short: 'Recursive tree',
    paradigm: 'Recursion and Backtracking',
    complexity: { time: 'O(2ⁿ)', space: 'O(n)', recurrence: 'T(n) = T(n−1) + T(n−2) + O(1)' },
    description: 'The recurrence translated literally. Elegant, yet it recomputes identical subtrees exponentially.',
    color: colors[0],
    pseudocode: [
      'function fib(k):',
      '  if k < 2: return k',
      '  return fib(k - 1) + fib(k - 2)'
    ],
    run: naive
  },
  {
    id: 'memo',
    name: 'Memoized recursion',
    short: 'Cached tree',
    paradigm: 'Dynamic Programming',
    complexity: { time: 'O(n)', space: 'O(n)', recurrence: 'n unique states × O(1) lookup' },
    description: 'A lookup table turns repeated recursive calls into constant-time cache hits.',
    color: colors[1],
    pseudocode: [
      'function fibMemo(k):',
      '  if k in cache: return cache[k]',
      '  if k < 2: return cache[k] = k',
      '  return cache[k] = fibMemo(k - 1) + fibMemo(k - 2)'
    ],
    run: memoized
  },
  {
    id: 'bottom',
    name: 'Bottom-up DP',
    short: 'Table fill',
    paradigm: 'Dynamic Programming',
    complexity: { time: 'O(n)', space: 'O(n)' },
    description: 'Builds every state iteratively once, ascending from F₀ and F₁ without recursion.',
    color: colors[2],
    pseudocode: [
      'if n < 2: return n',
      'dp[0] = 0; dp[1] = 1',
      'for i = 2 to n:',
      '  dp[i] = dp[i - 1] + dp[i - 2]',
      'return dp[n]'
    ],
    run: bottom
  },
  {
    id: 'space',
    name: 'Space-optimized',
    short: 'Rolling pair',
    paradigm: 'Dynamic Programming',
    complexity: { time: 'O(n)', space: 'O(1)' },
    description: 'Retains only the two immediately preceding Fibonacci numbers required for the next step.',
    color: colors[3],
    pseudocode: [
      'if n == 0: return 0',
      'prev = 0; curr = 1',
      'for i = 2 to n:',
      '  (prev, curr) = (curr, prev + curr)',
      'return curr'
    ],
    run: optimized
  },
  {
    id: 'double',
    name: 'Fast doubling',
    short: 'Divide & conquer',
    paradigm: 'Divide and Conquer',
    complexity: { time: 'O(log n)', space: 'O(log n)', recurrence: 'T(n) = T(⌊n/2⌋) + O(1)' },
    description: 'Applies matrix-derived Fibonacci identities to halve the exponent at every recursive step.',
    color: colors[4],
    pseudocode: [
      'function pair(k):',
      '  if k == 0: return (0, 1)',
      '  (a, b) = pair(⌊k / 2⌋)',
      '  c = a * (2b - a); d = a² + b²',
      '  return (d, c + d) if k odd else (c, d)'
    ],
    run: doubling
  }
];
