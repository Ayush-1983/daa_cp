import { clampInput } from '../engine/playback';
import type { Approach, Step } from '../engine/types';

function ordinal(k: number): string {
  if (k % 100 >= 11 && k % 100 <= 13) return `${k}th`;
  if (k % 10 === 1) return `${k}st`;
  if (k % 10 === 2) return `${k}nd`;
  if (k % 10 === 3) return `${k}rd`;
  return `${k}th`;
}

function* arraySimulation(rawN: number, rawK = 2): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 64, 12);
  const k = clampInput(rawK, 1, 30, 2);
  const people = Array.from({ length: n }, (_, i) => i + 1);
  const jotapata = n === 41 && k === 3;
  let index = 0;
  yield {
    type: 'select',
    label: jotapata
      ? 'Jotapata cave, 67 AD: Josephus & 40 comrades (41 men, step k = 3)'
      : `Initial circle of ${n} people (1..${n}), step k = ${k}`,
    values: [...people],
    labels: people.map(p => `#${p}`),
    index: 0,
    memory: people.length,
    note: jotapata
      ? 'Historical setup: positions #16 and #31 will outlast all 39 prior eliminations'
      : `Contiguous array (1-based IDs); eliminating every ${ordinal(k)} person`
  };
  while (people.length > 1) {
    index = (index + k - 1) % people.length;
    const [removed] = people.splice(index, 1);
    if (index >= people.length) index = 0;
    const finalTwo = jotapata && people.length === 2;
    const finalOne = jotapata && people.length === 1;
    yield {
      type: 'eliminate',
      label: finalTwo
        ? `Eliminate #${removed} — final two standing in Jotapata: #16 & #31!`
        : finalOne
          ? `Final count eliminates #${removed} → Flavius Josephus (#31) survives!`
          : `Count ${k} → eliminate #${removed}; ${people.length} remain`,
      values: [...people],
      labels: people.map(p => `#${p}`),
      index,
      memory: people.length,
      note: finalTwo
        ? '67 AD climax: Josephus (#31) and his comrade (#16) persuade each other to surrender'
        : finalOne
          ? 'J(41, 3) = 31 — Flavius Josephus’s exact historical position'
          : 'Array splice shifts trailing elements after each removal'
    };
  }
  return people[0];
}

function* linkedList(rawN: number, rawK = 2): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 64, 12);
  const k = clampInput(rawK, 1, 30, 2);
  const next = Array.from({ length: n }, (_, i) => (i + 1) % n);
  const jotapata = n === 41 && k === 3;
  let prev = n - 1;
  let remaining = n;
  const initial = Array.from({ length: n }, (_, i) => i + 1);
  yield {
    type: 'select',
    label: jotapata
      ? 'Jotapata cave, 67 AD: circular ring of 41 men, step k = 3'
      : `Initial circular list of ${n} people, step k = ${k}`,
    values: initial,
    labels: initial.map(p => `#${p}`),
    index: 0,
    memory: n,
    note: 'Circular pointer traversal ordered from current head'
  };
  while (remaining > 1) {
    for (let step = 1; step < k; step++) {
      prev = next[prev];
    }
    const removed = next[prev];
    next[prev] = next[removed];
    remaining--;
    const head = next[prev];
    const alive: number[] = [];
    let cursor = head;
    for (let i = 0; i < remaining; i++) {
      alive.push(cursor + 1);
      cursor = next[cursor];
    }
    const finalTwo = jotapata && remaining === 2;
    const finalOne = jotapata && remaining === 1;
    yield {
      type: 'eliminate',
      label: finalTwo
        ? `Unlink #${removed + 1} — final two standing in Jotapata: #16 & #31!`
        : finalOne
          ? `Unlink #${removed + 1} → Flavius Josephus (#31) survives!`
          : `Traverse ${k - 1} link${k - 1 === 1 ? '' : 's'}, unlink #${removed + 1}; next at #${head + 1}`,
      values: alive,
      labels: alive.map(p => `#${p}`),
      index: 0,
      memory: n,
      note: finalTwo
        ? '67 AD climax: only #16 and #31 remain in the circular ring'
        : `O(k) pointer hops per removal → O(nk) total time`
    };
  }
  return next[prev] + 1;
}

function* recurrence(rawN: number, rawK = 2): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 64, 12);
  const k = clampInput(rawK, 1, 30, 2);
  let survivor = 1;
  const jotapata = n === 41 && k === 3;
  const history = [1];
  yield {
    type: 'cell-fill',
    label: `Base case: J(1, ${k}) = 1  [0-based: J₀(1, ${k}) = 0]`,
    values: [...history],
    labels: [1],
    index: 0,
    memory: 1,
    note: `1-based: J(m, ${k}) = (J(m−1, ${k}) + ${k} − 1) mod m + 1`
  };
  for (let size = 2; size <= n; size++) {
    const prev = survivor;
    survivor = ((prev + k - 1) % size) + 1;
    const zeroBased = survivor - 1;
    history.push(survivor);
    const isJotapataFinal = jotapata && size === 41;
    yield {
      type: 'cell-fill',
      label: isJotapataFinal
        ? `J(41, 3) = (${prev} + 3 − 1) mod 41 + 1 = 31 — Flavius Josephus’s seat!`
        : `J(${size}, ${k}) = (${prev} + ${k} − 1) mod ${size} + 1 = ${survivor}  [0-based: ${zeroBased}]`,
      values: [...history],
      labels: history.map((_, idx) => idx + 1),
      index: history.length - 1,
      memory: 1,
      note: isJotapataFinal
        ? '67 AD Jotapata verified in O(n) time & O(1) space: 1-based #31 [0-based index 30]'
        : `0-based: J₀(m, ${k}) = (J₀(m−1, ${k}) + ${k}) mod m · 1-based: J = J₀ + 1`
    };
  }
  return survivor;
}

function* binaryClosedForm(rawN: number, rawK = 2): Generator<Step, number, void> {
  const n = clampInput(rawN, 1, 64, 12);
  const k = clampInput(rawK, 1, 30, 2);
  const highestBit = 31 - Math.clz32(n);
  const power = 1 << highestBit;
  const remainder = n - power;
  const survivorK2 = 2 * remainder + 1;

  if (k !== 2) {
    yield {
      type: 'select',
      label: `Restricted to k = 2 (current k = ${k}): 2^⌊log₂ ${n}⌋ = ${power}, J(${n}, 2) = ${survivorK2}`,
      values: [n, power, remainder, survivorK2],
      labels: ['n', `2^${highestBit}`, 'l=n−2^m', 'J(n,2)'],
      index: 3,
      memory: 1,
      note: `O(1) bitwise identity 2(n − 2^⌊log₂ n⌋) + 1 applies only when k = 2 (inapplicable at k = ${k})`
    };
    return survivorK2;
  }

  yield {
    type: 'select',
    label: `MSB via clz32(${n}): 2^${highestBit} = ${power}, remainder l = ${n} − ${power} = ${remainder}`,
    values: [n, power, remainder],
    labels: ['n', `2^${highestBit}`, 'l'],
    index: 1,
    memory: 1,
    note: 'O(1) hardware leading-zero count isolates highest power of 2 ≤ n'
  };
  yield {
    type: 'return',
    label: `J(${n}, 2) = 2·${remainder} + 1 = ${survivorK2}  [0-based: ${2 * remainder}]`,
    values: [n, power, remainder, survivorK2],
    labels: ['n', `2^${highestBit}`, 'l', 'J(n,2)'],
    index: 3,
    memory: 1,
    note: 'Closed-form O(1) time & O(1) space identity for the special case k = 2'
  };
  return survivorK2;
}

const colors = ['#d94e28', '#2b7a5b', '#c4841d', '#3b6ea5'];

export const josephus: Approach[] = [
  {
    id: 'array',
    name: 'Array simulation',
    short: 'Contiguous array',
    paradigm: 'Simulation / Iterative',
    complexity: { time: 'O(n²)', space: 'O(n)' },
    description: 'Eliminates every kth person from a contiguous array, shifting O(n) trailing elements each round.',
    color: colors[0],
    pseudocode: [
      'people = [1..n]; idx = 0',
      'while |people| > 1:',
      '  idx = (idx + k - 1) mod |people|',
      '  people.splice(idx, 1)  // O(n) shift',
      'return people[0]'
    ],
    run: arraySimulation
  },
  {
    id: 'list',
    name: 'Linked list',
    short: 'Circular links',
    paradigm: 'Simulation / Iterative',
    complexity: { time: 'O(nk)', space: 'O(n)' },
    description: 'Traverses k − 1 circular links per round and unlinks every kth person in constant pointer updates.',
    color: colors[1],
    pseudocode: [
      'build circular ring next[0..n-1]; prev = n - 1',
      'while remaining > 1:',
      '  advance prev forward (k - 1) links',
      '  next[prev] = next[next[prev]]; remaining--',
      'return next[prev] + 1'
    ],
    run: linkedList
  },
  {
    id: 'recurrence',
    name: 'Recurrence relation',
    short: 'General k shift',
    paradigm: 'Dynamic Programming',
    complexity: { time: 'O(n)', space: 'O(1)', recurrence: 'J(n,k) = (J(n−1,k) + k − 1) mod n + 1' },
    description:
      'Evaluates J₀(n, k) = (J₀(n−1, k) + k) mod n [1-based: (J(n−1, k) + k − 1) mod n + 1] for any k in O(1) space.',
    color: colors[2],
    pseudocode: [
      'J = 1  // 1-based base case J(1, k) = 1',
      'for m = 2 to n:',
      '  J = (J + k - 1) mod m + 1',
      'return J'
    ],
    run: recurrence
  },
  {
    id: 'binary',
    name: 'Bitwise (k = 2)',
    short: 'k = 2 special case',
    paradigm: 'Divide and Conquer',
    complexity: { time: 'O(1)', space: 'O(1)' },
    onlyParam: 2,
    description:
      'Special case k = 2 only: isolates 2^⌊log₂ n⌋ via hardware leading-zero count to compute 2(n − 2^⌊log₂ n⌋) + 1 in O(1) time.',
    color: colors[3],
    pseudocode: [
      'require k == 2  // closed form valid for k = 2 only',
      'm = 31 - clz32(n); power = 1 << m',
      'l = n - power',
      'return 2 * l + 1'
    ],
    run: binaryClosedForm
  }
];
