import type { LedgerNode } from '@/api/ledger';

/** The ledger tree logic of the web's `LedgerHeadPanel`: build from the flat list, path, search. */

export type TreeNode = LedgerNode & { children: TreeNode[] };

export function buildTree(nodes: LedgerNode[]): { roots: TreeNode[]; byId: Map<number, TreeNode> } {
  const byId = new Map<number, TreeNode>();
  nodes.forEach((n) => byId.set(n.id, { ...n, children: [] }));
  const roots: TreeNode[] = [];
  byId.forEach((n) => {
    const parent = n.parent_id !== null ? byId.get(n.parent_id) : undefined;
    (parent ? parent.children : roots).push(n);
  });
  return { roots, byId };
}

/** "Master / Folder / Head". */
export function pathOf(byId: Map<number, TreeNode>, id: number): string {
  const parts: string[] = [];
  let cur = byId.get(id);
  while (cur) {
    parts.unshift(cur.name);
    cur = cur.parent_id !== null ? byId.get(cur.parent_id) : undefined;
  }
  return parts.join(' / ');
}

/** The folders to open so the selected head is visible. */
export function ancestorsOf(byId: Map<number, TreeNode>, id: number | null): Set<number> {
  const open = new Set<number>();
  let cur = id === null ? undefined : byId.get(id);
  while (cur && cur.parent_id !== null) {
    open.add(cur.parent_id);
    cur = byId.get(cur.parent_id);
  }
  return open;
}

/** Whether a node, or anything under it, matches the search text. */
export function matches(n: TreeNode, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return n.name.toLowerCase().includes(q) || n.children.some((c) => matches(c, q));
}

export function countHeads(n: TreeNode): { heads: number; used: number } {
  return n.children.reduce(
    (acc, c) => {
      const r = countHeads(c);
      return { heads: acc.heads + r.heads, used: acc.used + r.used };
    },
    n.node_type === 'head' ? { heads: 1, used: n.usage_count || 0 } : { heads: 0, used: 0 },
  );
}

/** The web's delete confirmation text. */
export function deleteMessage(n: TreeNode): string {
  const { heads, used } = countHeads(n);
  const inside =
    n.node_type === 'folder' && heads > 0
      ? ` and ${heads} ledger head${heads > 1 ? 's' : ''} inside it`
      : '';
  const lost =
    used > 0 ? ` ${used} transaction${used > 1 ? 's' : ''} will lose this ledger head.` : '';
  return `Delete ${n.name}${inside}?${lost}`;
}
