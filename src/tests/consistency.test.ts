import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import App from '../App';
import { ComparisonArena } from '../components/ComparisonArena';
import { problems } from '../algorithms/problems';
import { materialize } from '../engine/playback';
import { buildCallTree } from '../engine/tree';
import { benchmarkRows } from '../data/benchmarks';

describe('editorial numbering, paradigm coverage, tree engine, and resilience', () => {
  it('numbers problem chapters sequentially from 02 to 09 and covers all 4 required paradigms', () => {
    expect(problems.map(p => p.number)).toEqual(['02', '03', '04', '05', '06', '07', '08', '09']);
    const paradigms = new Set(
      problems.flatMap(p => p.approaches.map(a => a.paradigm).filter(Boolean))
    );
    expect(paradigms.has('Divide and Conquer')).toBe(true);
    expect(paradigms.has('Recursion and Backtracking')).toBe(true);
    expect(paradigms.has('Greedy')).toBe(true);
    expect(paradigms.has('Dynamic Programming')).toBe(true);
  });

  it('assigns distinct colors, pseudocode, and covers all 32 approaches', () => {
    const total = problems.reduce((sum, p) => sum + p.approaches.length, 0);
    expect(total).toBe(32);
    for (const p of problems) {
      const colors = new Set(p.approaches.map(a => a.color));
      expect(colors.size).toBe(p.approaches.length);
      for (const a of p.approaches) {
        expect(a.pseudocode?.length, `${p.id}/${a.id} pseudocode`).toBeGreaterThan(2);
      }
    }
  });

  it('emits real values, aligned slot labels, valid code lines, and handles out-of-range/NaN inputs safely', () => {
    for (const p of problems) {
      const minIn = p.minInput ?? 3;
      const params = p.secondaryInput
        ? [p.secondaryInput.min, p.secondaryInput.defaultValue, p.secondaryInput.max]
        : [undefined];
      for (const a of p.approaches) {
        for (const n of [minIn, p.defaultInput, NaN, -50, 9999]) {
          for (const param of params) {
            const steps = materialize(() => a.run(n, param), a.pseudocode?.length ?? 6);
            expect(steps.length).toBeGreaterThan(1);
            const last = steps[steps.length - 1];
            expect(last.type).toBe('complete');
            expect(last.values?.length).toBeGreaterThan(0);

            for (const step of steps) {
              expect(step.values, `${p.id}/${a.id} at n=${n}`).toBeDefined();
              const vals = step.values!;
              expect(vals.length).toBeGreaterThan(0);
              if (step.index !== undefined) {
                expect(step.index, `${p.id}/${a.id} index bounds`).toBeGreaterThanOrEqual(0);
                expect(step.index, `${p.id}/${a.id} index bounds`).toBeLessThan(vals.length);
              }
              if (step.labels !== undefined) {
                expect(step.labels.length, `${p.id}/${a.id} labels length`).toBe(vals.length);
              }
              if (a.pseudocode) {
                expect(step.codeLine).toBeGreaterThanOrEqual(0);
                expect(step.codeLine).toBeLessThan(a.pseudocode.length);
              }
            }
          }
        }
      }
    }
  });

  it('builds capped recursion trees with repeated-subproblem and pruned-branch detection', () => {
    const fibNaiveSteps = materialize(() => problems[0].approaches[0].run(7));
    const fibTree = buildCallTree(fibNaiveSteps, fibNaiveSteps.length - 1);
    expect(fibTree.repeatedCount).toBeGreaterThan(0);
    expect(fibTree.nodes.length).toBeLessThanOrEqual(52);

    const queensSteps = materialize(() => problems[6].approaches[0].run(4));
    const queensTree = buildCallTree(queensSteps, queensSteps.length - 1);
    expect(queensTree.prunedCount).toBeGreaterThan(0);
  });

  it('resolves C++ benchmark rows across every problem size and secondary parameter range', () => {
    for (const p of problems) {
      const minIn = p.minInput ?? 3;
      const ids = p.approaches.map(a => a.id);
      const params = p.secondaryInput
        ? Array.from(
            { length: p.secondaryInput.max - p.secondaryInput.min + 1 },
            (_, idx) => p.secondaryInput!.min + idx
          )
        : [undefined];
      for (let size = minIn; size <= p.maxInput; size++) {
        for (const param of params) {
          const rows = benchmarkRows(p.id, ids, size, param);
          expect(rows).toHaveLength(ids.length);
        }
      }
    }
  });

  it('renders App and ComparisonArena cleanly across board, tree, and array views', () => {
    const html = renderToStaticMarkup(createElement(App));
    expect(html).toContain('00 · PROLOGUE');
    expect(html).toContain('Fig. 00');
    expect(html).toContain('CHAPTER 01');
    expect(html).toContain('Fig. 01');
    for (const num of ['02', '03', '04', '05', '06', '07', '08', '09']) {
      expect(html).toContain(`Fig. ${num}a`);
      expect(html).toContain(`Fig. ${num}b`);
      expect(html).toContain(`Fig. ${num}c`);
    }
    expect(html).toContain('CHAPTER 10');
    expect(html).toContain('Fig. 10');
    expect(html).toContain('CHAPTER 11');

    for (const view of ['board', 'tree', 'array'] as const) {
      const arenaHtml = renderToStaticMarkup(
        createElement(ComparisonArena, { preferredView: view, onViewChange: () => {} })
      );
      expect(arenaHtml).toContain('HEAD-TO-HEAD SUMMARY');
    }
  });
});
