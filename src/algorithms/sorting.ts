import { clampInput } from '../engine/playback';
import type { Approach, Step } from '../engine/types';

export function sortingInput(rawN: number) {
  const n = clampInput(rawN, 1, 60, 14);
  let state = (0x9e3779b9 ^ n) >>> 0;
  return Array.from({ length: n }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 8) % 100;
  });
}

const answer = (values: number[]) => values.join(', ');

function* insertion(rawN: number): Generator<Step, string, void> {
  const n = clampInput(rawN, 2, 40, 14);
  const a = sortingInput(n);
  yield {
    type: 'cell-fill',
    label: `Initial deterministic input (${n} items)`,
    values: [...a],
    index: 0,
    pointers: { i: 1 },
    codeLine: 0,
    memory: 1,
    note: 'In-place prefix insertion (sorted prefix grows left to right)'
  };
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0) {
      yield {
        type: 'compare',
        label: `Compare a[${j}] = ${a[j]} with key ${key}`,
        values: [...a],
        index: j,
        readIndices: [j, i],
        pointers: { j, i },
        codeLine: 2,
        memory: 1,
        note: 'Scanning sorted prefix leftward'
      };
      if (a[j] <= key) break;
      a[j + 1] = a[j];
      yield {
        type: 'swap',
        label: `Shift ${a[j]} right to index ${j + 1}`,
        values: [...a],
        index: j + 1,
        readIndices: [j],
        writeIndices: [j + 1],
        pointers: { j, 'j+1': j + 1, i },
        codeLine: 3,
        memory: 1,
        note: 'Shifting larger prefix items right'
      };
      j--;
    }
    a[j + 1] = key;
    yield {
      type: 'cell-fill',
      label: `Insert key ${key} at index ${j + 1}`,
      values: [...a],
      index: j + 1,
      writeIndices: [j + 1],
      pointers: { ins: j + 1, i },
      codeLine: 4,
      memory: 1,
      note: `Prefix [0..${i}] is now ordered`
    };
  }
  return answer(a);
}

function* merge(rawN: number): Generator<Step, string, void> {
  const n = clampInput(rawN, 2, 40, 14);
  const a = sortingInput(n);
  const buffer = Array(n).fill(0);
  function* sort(left: number, right: number, depth: number): Generator<Step, void, void> {
    if (right - left < 2) return;
    const middle = Math.floor((left + right) / 2);
    yield {
      type: 'divide',
      label: `Divide [${left}..${right - 1}] at mid = ${middle}`,
      callKey: `merge(${left}..${right - 1})`,
      callLabel: `[${left}..${right - 1}]`,
      values: [...a],
      index: middle,
      pointers: { low: left, mid: middle, high: right - 1 },
      codeLine: 1,
      depth,
      memory: n,
      note: `Split [${left}, ${right}) into [${left}, ${middle}) and [${middle}, ${right})`
    };
    yield* sort(left, middle, depth + 1);
    yield* sort(middle, right, depth + 1);
    let i = left;
    let j = middle;
    let out = left;
    while (i < middle && j < right) {
      yield {
        type: 'compare',
        label: `Compare a[${i}]=${a[i]} with a[${j}]=${a[j]}`,
        values: [...a],
        index: i,
        readIndices: [i, j],
        pointers: { low: left, i, mid: middle, j, high: right - 1 },
        codeLine: 3,
        depth,
        memory: n,
        note: `Merging subarrays [${left}, ${middle}) and [${middle}, ${right})`
      };
      buffer[out++] = a[i] <= a[j] ? a[i++] : a[j++];
    }
    while (i < middle) buffer[out++] = a[i++];
    while (j < right) buffer[out++] = a[j++];
    const written: number[] = [];
    for (let k = left; k < right; k++) {
      a[k] = buffer[k];
      written.push(k);
    }
    yield {
      type: 'return',
      label: `Merged sorted span [${left}..${right - 1}]`,
      returnValue: `${right - left} items`,
      values: [...a],
      index: left,
      writeIndices: written,
      pointers: { low: left, mid: middle, high: right - 1 },
      codeLine: 4,
      depth,
      memory: n,
      note: 'Auxiliary linear buffer copied back into array'
    };
  }
  yield* sort(0, n, 0);
  return answer(a);
}

function* heap(rawN: number): Generator<Step, string, void> {
  const n = clampInput(rawN, 2, 40, 14);
  const a = sortingInput(n);
  yield {
    type: 'cell-fill',
    label: `Initial array (${n} items) — building max-heap`,
    values: [...a],
    index: 0,
    pointers: { root: 0, end: n - 1 },
    codeLine: 0,
    memory: 1,
    note: 'In-place binary max-heap in O(1) auxiliary space'
  };

  function* siftDown(root: number, end: number, phase: string): Generator<Step, void, void> {
    let curr = root;
    while (true) {
      const left = 2 * curr + 1;
      if (left >= end) break;
      let largest = curr;
      yield {
        type: 'compare',
        label: `Compare parent a[${curr}]=${a[curr]} with child a[${left}]=${a[left]}`,
        values: [...a],
        index: left,
        readIndices: [curr, left],
        pointers: { i: curr, left, end: end - 1 },
        codeLine: 2,
        memory: 1,
        note: phase
      };
      if (a[left] > a[largest]) largest = left;
      const right = left + 1;
      if (right < end) {
        yield {
          type: 'compare',
          label: `Compare candidate a[${largest}]=${a[largest]} with right a[${right}]=${a[right]}`,
          values: [...a],
          index: right,
          readIndices: [largest, right],
          pointers: { i: curr, right, end: end - 1 },
          codeLine: 2,
          memory: 1,
          note: phase
        };
        if (a[right] > a[largest]) largest = right;
      }
      if (largest === curr) break;
      [a[curr], a[largest]] = [a[largest], a[curr]];
      yield {
        type: 'swap',
        label: `Sift down: swap index ${curr} ↔ ${largest}`,
        values: [...a],
        index: largest,
        writeIndices: [curr, largest],
        pointers: { i: curr, swap: largest },
        codeLine: 3,
        memory: 1,
        note: phase
      };
      curr = largest;
    }
  }

  for (let start = Math.floor(n / 2) - 1; start >= 0; start--) {
    yield* siftDown(start, n, 'Phase 1: Floyd bottom-up heapify');
  }

  for (let end = n - 1; end > 0; end--) {
    [a[0], a[end]] = [a[end], a[0]];
    yield {
      type: 'select',
      label: `Extract max ${a[end]} to sorted index ${end}`,
      values: [...a],
      index: end,
      writeIndices: [0, end],
      pointers: { root: 0, sorted: end },
      codeLine: 4,
      memory: 1,
      note: `Suffix [${end}..${n - 1}] is sorted in final order`
    };
    yield* siftDown(0, end, `Phase 2: Restore max-heap on [0..${end - 1}]`);
  }

  return answer(a);
}

function quickGenerator(randomized: boolean) {
  return function* (rawN: number): Generator<Step, string, void> {
    const n = clampInput(rawN, 2, 40, 14);
    const a = sortingInput(n);
    let seed = n * 7919 + 17;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    function* sort(low: number, high: number, depth: number): Generator<Step, void, void> {
      if (low >= high) return;
      yield {
        type: 'divide',
        label: `Partition subarray [${low}..${high}]`,
        callKey: `quick(${low}..${high})`,
        callLabel: `[${low}..${high}]`,
        values: [...a],
        index: high,
        pointers: { low, high },
        codeLine: 0,
        depth,
        memory: depth + 1,
        note: `Divide & conquer partition on range [${low}..${high}]`
      };
      if (randomized) {
        const pivotIndex = low + Math.floor(random() * (high - low + 1));
        [a[pivotIndex], a[high]] = [a[high], a[pivotIndex]];
        yield {
          type: 'select',
          label: `Sampled pivot ${a[high]} from [${low}..${high}]`,
          values: [...a],
          index: high,
          writeIndices: [pivotIndex, high],
          pointers: { low, rand: pivotIndex, pivot: high },
          codeLine: 1,
          depth,
          memory: depth + 1,
          note: 'Randomized pivot protects against adversarial input order'
        };
      }
      const pivot = a[high];
      let boundary = low;
      for (let i = low; i < high; i++) {
        yield {
          type: 'compare',
          label: `Compare a[${i}] = ${a[i]} with pivot ${pivot}`,
          values: [...a],
          index: i,
          readIndices: [i, high],
          pointers: { low, j: boundary, i, pivot: high },
          codeLine: 2,
          depth,
          memory: depth + 1,
          note: `Lomuto partition on [${low}..${high}]`
        };
        if (a[i] <= pivot) {
          [a[i], a[boundary]] = [a[boundary], a[i]];
          yield {
            type: 'swap',
            label: `Place ${a[boundary]} at partition index ${boundary}`,
            values: [...a],
            index: boundary,
            writeIndices: [i, boundary],
            pointers: { low, j: boundary, i, pivot: high },
            codeLine: 3,
            depth,
            memory: depth + 1,
            note: `Items ≤ ${pivot} gathered in [${low}..${boundary}]`
          };
          boundary++;
        }
      }
      [a[boundary], a[high]] = [a[high], a[boundary]];
      yield {
        type: 'return',
        label: `Pivot ${pivot} locked at index ${boundary}`,
        returnValue: `p@${boundary}`,
        values: [...a],
        index: boundary,
        writeIndices: [boundary, high],
        pointers: { low, pivot: boundary, high },
        codeLine: 4,
        depth,
        memory: depth + 1,
        note: 'Pivot is now in its globally sorted position'
      };
      yield* sort(low, boundary - 1, depth + 1);
      yield* sort(boundary + 1, high, depth + 1);
    }
    yield* sort(0, n - 1, 0);
    return answer(a);
  };
}

const colors = ['#d94e28', '#2b7a5b', '#8e4568', '#c4841d', '#3b6ea5'];

export const sorting: Approach[] = [
  {
    id: 'insertion',
    name: 'Insertion sort',
    short: 'Incremental',
    paradigm: 'Simulation / Iterative',
    complexity: { time: 'O(n²)', space: 'O(1)' },
    description: 'Inserts each element into an already-ordered prefix using constant extra state.',
    color: colors[0],
    pseudocode: [
      'for i = 1 to n - 1:',
      '  key = a[i]; j = i - 1',
      '  while j >= 0 and a[j] > key:',
      '    a[j + 1] = a[j]; j--',
      '  a[j + 1] = key'
    ],
    run: insertion
  },
  {
    id: 'merge',
    name: 'Merge sort',
    short: 'Divide & merge',
    paradigm: 'Divide and Conquer',
    complexity: { time: 'O(n log n)', space: 'O(n)', recurrence: 'T(n) = 2T(n/2) + O(n)' },
    description: 'Recursively sorts halves and merges them deterministically via a linear auxiliary buffer.',
    color: colors[1],
    pseudocode: [
      'function mergeSort(low, high):',
      '  if high - low < 2: return; mid = (low + high) / 2',
      '  mergeSort(low, mid); mergeSort(mid, high)',
      '  merge sorted halves via buffer[low..high]',
      '  copy buffer back to a[low..high]'
    ],
    run: merge
  },
  {
    id: 'heap',
    name: 'Heap sort',
    short: 'Binary max-heap',
    paradigm: 'Simulation / Iterative',
    complexity: { time: 'O(n log n)', space: 'O(1)' },
    description: 'Builds an in-place max-heap and extracts maxima iteratively in guaranteed O(n log n) time and O(1) space.',
    color: colors[2],
    pseudocode: [
      'for i = ⌊n/2⌋ - 1 down to 0: siftDown(i, n)',
      'for end = n - 1 down to 1:',
      '  compare parent with left/right children',
      '  swap with larger child until heap property holds',
      '  swap(a[0], a[end]); siftDown(0, end)'
    ],
    run: heap
  },
  {
    id: 'quick',
    name: 'Quick sort',
    short: 'Fixed pivot',
    paradigm: 'Divide and Conquer',
    complexity: { time: 'O(n log n)*', space: 'O(log n)', recurrence: 'T(n) = T(k) + T(n−k−1) + O(n)' },
    description: 'Partitions in-place around the last item; fast on average, O(n²) worst-case (*expected).',
    color: colors[3],
    pseudocode: [
      'function quickSort(low, high):',
      '  pivot = a[high]; j = low',
      '  for i = low to high - 1: if a[i] <= pivot:',
      '    swap(a[i], a[j]); j++',
      '  swap(a[j], a[high]); recurse(low, j-1); recurse(j+1, high)'
    ],
    run: quickGenerator(false)
  },
  {
    id: 'random-quick',
    name: 'Randomized quick',
    short: 'Sampled pivot',
    paradigm: 'Divide and Conquer',
    complexity: { time: 'O(n log n)', space: 'O(log n)', recurrence: 'E[T(n)] = 2/n ∑ E[T(k)] + O(n)' },
    description: 'Samples pseudo-random pivots to achieve expected O(n log n) runtime across arbitrary inputs.',
    color: colors[4],
    pseudocode: [
      'function randQuickSort(low, high):',
      '  r = random(low, high); swap(a[r], a[high])',
      '  for i = low to high - 1: if a[i] <= a[high]:',
      '    swap(a[i], a[j]); j++',
      '  swap(a[j], a[high]); recurse left & right'
    ],
    run: quickGenerator(true)
  }
];
