import type { Step } from './types';

export type TreeNodeStatus = 'active' | 'returned' | 'cached' | 'pruned' | 'backtracked' | 'pending';

export type CallTreeNode = {
  id: number;
  parentId: number | null;
  depth: number;
  label: string;
  key: string;
  returnVal?: string;
  status: TreeNodeStatus;
  repeated: boolean;
  stepCreated: number;
  x: number;
  y: number;
};

export type BuiltTree = {
  nodes: CallTreeNode[];
  edges: Array<{ from: CallTreeNode; to: CallTreeNode }>;
  totalNodes: number;
  capped: boolean;
  repeatedCount: number;
  prunedCount: number;
  isIterative: boolean;
};

const MAX_RENDERED_NODES = 52;

function extractSignature(step: Step): string {
  if (step.callKey) return step.callKey;
  const m = step.label.match(/^([A-Za-z0-9_]+\([^)]*\))/);
  if (m) return m[1];
  return step.callLabel ?? step.label.split('—')[0].trim().slice(0, 22);
}

export function buildCallTree(steps: Step[], upToIndex: number): BuiltTree {
  const sliceEnd = Math.min(steps.length - 1, Math.max(0, upToIndex));
  const hasRecursiveEvents = steps.some(
    s =>
      s.type === 'call' ||
      s.type === 'divide' ||
      s.type === 'choose' ||
      s.type === 'explore' ||
      (s.depth !== undefined && s.depth > 0)
  );

  const allNodes: CallTreeNode[] = [];
  const stack: CallTreeNode[] = [];
  const seenKeys = new Map<string, number>();
  let repeatedCount = 0;
  let prunedCount = 0;

  if (!hasRecursiveEvents) {
    // Iterative execution chain: represent states cleanly along a single pass
    const root: CallTreeNode = {
      id: 0,
      parentId: null,
      depth: 0,
      label: 'iter(0..n)',
      key: 'iter-root',
      status: sliceEnd >= steps.length - 1 ? 'returned' : 'active',
      returnVal:
        sliceEnd >= steps.length - 1 && steps[steps.length - 1].result !== undefined
          ? String(steps[steps.length - 1].result).slice(0, 14)
          : undefined,
      repeated: false,
      stepCreated: 0,
      x: 360,
      y: 52
    };
    allNodes.push(root);
    const sampleStride = Math.max(1, Math.ceil((sliceEnd + 1) / 10));
    for (let i = 0; i <= sliceEnd; i += sampleStride) {
      const s = steps[i];
      if (s.type === 'complete') continue;
      const isCurr = i + sampleStride > sliceEnd && sliceEnd < steps.length - 1;
      allNodes.push({
        id: allNodes.length,
        parentId: 0,
        depth: 1,
        label: s.label.slice(0, 18),
        key: `step-${i}`,
        status: isCurr ? 'active' : 'returned',
        repeated: false,
        stepCreated: i,
        x: 0,
        y: 0
      });
    }
    layoutNodes(allNodes);
    const byId = new Map(allNodes.map(n => [n.id, n]));
    const edges = allNodes
      .filter(n => n.parentId !== null && byId.has(n.parentId))
      .map(n => ({ from: byId.get(n.parentId!)!, to: n }));
    return {
      nodes: allNodes,
      edges,
      totalNodes: allNodes.length,
      capped: false,
      repeatedCount: 0,
      prunedCount: 0,
      isIterative: true
    };
  }

  for (let i = 0; i <= sliceEnd; i++) {
    const s = steps[i];
    const targetDepth = s.depth ?? stack.length;

    if (s.type === 'call' || s.type === 'divide' || s.type === 'choose' || s.type === 'explore') {
      while (stack.length > targetDepth) {
        const popped = stack.pop()!;
        if (popped.status === 'active') popped.status = 'returned';
      }
      const sig = extractSignature(s);
      const count = seenKeys.get(sig) ?? 0;
      const isRepeated =
        count > 0 && (s.type === 'call' || s.type === 'divide') && !sig.startsWith('row');
      seenKeys.set(sig, count + 1);
      if (isRepeated) repeatedCount++;

      const parent = stack.length > 0 ? stack[stack.length - 1] : null;
      const node: CallTreeNode = {
        id: allNodes.length,
        parentId: parent ? parent.id : null,
        depth: parent ? parent.depth + 1 : 0,
        label: s.callLabel ?? sig,
        key: sig,
        status: 'active',
        repeated: isRepeated,
        stepCreated: i,
        x: 0,
        y: 0
      };
      allNodes.push(node);
      stack.push(node);
    } else if (s.type === 'cache-hit') {
      const top = stack[stack.length - 1];
      if (top) {
        top.status = 'cached';
        const m = s.label.match(/[=→]\s*([-\d.]+)/);
        if (m) top.returnVal = m[1];
        stack.pop();
      }
    } else if (s.type === 'prune') {
      prunedCount++;
      const top = stack[stack.length - 1];
      if (top && (s.depth === undefined || top.depth >= s.depth)) {
        top.status = 'pruned';
        top.returnVal = '✗';
        stack.pop();
      } else {
        const parent = stack.length > 0 ? stack[stack.length - 1] : null;
        allNodes.push({
          id: allNodes.length,
          parentId: parent ? parent.id : null,
          depth: parent ? parent.depth + 1 : 0,
          label: s.callLabel ?? extractSignature(s),
          key: `prune-${i}`,
          returnVal: '✗',
          status: 'pruned',
          repeated: false,
          stepCreated: i,
          x: 0,
          y: 0
        });
      }
    } else if (s.type === 'unchoose') {
      const top = stack[stack.length - 1];
      if (top) {
        if (top.status !== 'pruned') top.status = 'backtracked';
        stack.pop();
      }
    } else if (s.type === 'return') {
      while (stack.length > 0 && s.depth !== undefined && stack[stack.length - 1].depth > s.depth) {
        const inner = stack.pop()!;
        if (inner.status === 'active') inner.status = 'returned';
      }
      const top = stack.pop();
      if (top) {
        top.status = 'returned';
        if (s.returnValue !== undefined) {
          top.returnVal = String(s.returnValue);
        } else {
          const m = s.label.match(/(?:=|→|return)\s*([-\d.]+|\([^)]+\))/i);
          if (m) top.returnVal = m[1];
        }
      }
    } else if (s.type === 'complete') {
      while (stack.length > 0) {
        const n = stack.pop()!;
        if (n.status === 'active') n.status = 'returned';
      }
      if (allNodes.length > 0 && s.result !== undefined) {
        const resStr = String(s.result);
        if (resStr.length <= 12) allNodes[0].returnVal = resStr;
      }
    }
  }

  // Mark only the deepest currently open stack frame as active; ancestors are pending-active
  for (let idx = 0; idx < stack.length - 1; idx++) {
    if (stack[idx].status === 'active') stack[idx].status = 'pending';
  }

  let visible = allNodes;
  let capped = false;
  if (allNodes.length > MAX_RENDERED_NODES) {
    capped = true;
    // Always preserve active stack ancestry + root + most recent window of nodes
    const keepIds = new Set<number>([0]);
    for (const frame of stack) {
      let curr: CallTreeNode | undefined = frame;
      while (curr) {
        keepIds.add(curr.id);
        curr = curr.parentId !== null ? allNodes[curr.parentId] : undefined;
      }
    }
    // Fill remaining budget with recent nodes so active neighborhood is intact
    for (let idx = allNodes.length - 1; idx >= 0 && keepIds.size < MAX_RENDERED_NODES; idx--) {
      keepIds.add(allNodes[idx].id);
    }
    visible = allNodes.filter(n => keepIds.has(n.id));
  }

  layoutNodes(visible);
  const visibleMap = new Map(visible.map(n => [n.id, n]));
  const edges = visible
    .filter(n => n.parentId !== null && visibleMap.has(n.parentId))
    .map(n => ({ from: visibleMap.get(n.parentId!)!, to: n }));

  return {
    nodes: visible,
    edges,
    totalNodes: allNodes.length,
    capped,
    repeatedCount,
    prunedCount,
    isIterative: false
  };
}

function layoutNodes(nodes: CallTreeNode[]) {
  if (nodes.length === 0) return;
  const maxDepth = Math.max(...nodes.map(n => n.depth), 1);
  const byDepth = new Map<number, CallTreeNode[]>();
  for (const n of nodes) {
    const arr = byDepth.get(n.depth) ?? [];
    arr.push(n);
    byDepth.set(n.depth, arr);
  }
  const topPad = 42;
  const bottomPad = 266;
  const levelStep = maxDepth === 0 ? 0 : (bottomPad - topPad) / Math.max(1, maxDepth);

  for (const [depth, row] of byDepth.entries()) {
    const y = Math.round(topPad + depth * Math.min(58, levelStep));
    const leftPad = 46;
    const width = 628;
    const count = row.length;
    row.forEach((node, idx) => {
      node.x = count === 1 ? 360 : Math.round(leftPad + (idx / (count - 1)) * width);
      node.y = Math.min(274, y);
    });
  }
}
