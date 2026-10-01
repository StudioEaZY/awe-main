/**
 * Binary-ish space partitioning tree.
 *
 * Two node kinds, and that is the whole vocabulary:
 *   leaf  -> { id, type:'leaf', tabs:[panelId], active:Number }
 *   split -> { id, type:'split', dir:'row'|'col', children:[Node], sizes:[Number] }
 *
 * `sizes` are proportional weights that always sum to 1, never pixels. A split may
 * hold more than two children (a 3-column row is one node, not two nested splits),
 * which keeps the tree shallow and makes sibling resizing local and obvious.
 */

let _seq = 0;
export function uid(prefix) {
  _seq += 1;
  return `${prefix}_${_seq.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export function leaf(tabs, active) {
  return { id: uid('leaf'), type: 'leaf', tabs: tabs ? tabs.slice() : [], active: active || 0 };
}

export function split(dir, children, sizes) {
  const n = children.length;
  return {
    id: uid('split'),
    type: 'split',
    dir,
    children,
    sizes: normalize(sizes || new Array(n).fill(1 / n)),
  };
}

export function normalize(sizes) {
  const total = sizes.reduce((a, b) => a + b, 0) || 1;
  return sizes.map((s) => s / total);
}

export function clone(node) {
  return node ? JSON.parse(JSON.stringify(node)) : null;
}

/* ------------------------------------------------------------------ lookups */

export function walk(node, fn, parent) {
  if (!node) return;
  fn(node, parent);
  if (node.type === 'split') node.children.forEach((c) => walk(c, fn, node));
}

export function findNode(root, id) {
  let hit = null;
  walk(root, (n) => { if (n.id === id) hit = n; });
  return hit;
}

export function findParent(root, id) {
  let res = null;
  walk(root, (n, p) => { if (n.id === id && p) res = { parent: p, index: p.children.indexOf(n) }; });
  return res;
}

export function allLeaves(root) {
  const out = [];
  walk(root, (n) => { if (n.type === 'leaf') out.push(n); });
  return out;
}

export function leafOfPanel(root, panelId) {
  return allLeaves(root).find((l) => l.tabs.includes(panelId)) || null;
}

export function countPanels(root) {
  return allLeaves(root).reduce((a, l) => a + l.tabs.length, 0);
}

/* ---------------------------------------------------------------- mutations */
/* Every mutation takes a root and returns a NEW root. Callers never mutate in place. */

/**
 * Insert `panelId` relative to the leaf `targetId`.
 * zone 'center' tabs it; the four directions split the target.
 */
export function insertPanel(root, targetId, panelId, zone, index) {
  const next = clone(root);
  const target = findNode(next, targetId);
  if (!target || target.type !== 'leaf') return root;

  if (zone === 'center' || !zone) {
    const at = index == null ? target.tabs.length : Math.max(0, Math.min(index, target.tabs.length));
    target.tabs.splice(at, 0, panelId);
    target.active = at;
    return next;
  }

  const dir = zone === 'left' || zone === 'right' ? 'row' : 'col';
  const before = zone === 'left' || zone === 'top';
  const fresh = leaf([panelId]);
  const found = findParent(next, targetId);

  // Same-axis parent: become a sibling rather than nesting another split.
  // This is what stops the tree turning into a staircase of two-child splits.
  if (found && found.parent.dir === dir) {
    const { parent, index: i } = found;
    const at = before ? i : i + 1;
    const share = parent.sizes[i] / 2;
    parent.children.splice(at, 0, fresh);
    parent.sizes.splice(at, 0, share);
    parent.sizes[before ? i + 1 : i] = share;
    parent.sizes = normalize(parent.sizes);
    return next;
  }

  const replacement = split(dir, before ? [fresh, target] : [target, fresh], [0.5, 0.5]);
  if (!found) return replacement;                    // target was the root
  found.parent.children[found.index] = replacement;
  return next;
}

/** Dock against an outer edge of the whole workspace. */
export function dockToEdge(root, panelId, edge) {
  const dir = edge === 'left' || edge === 'right' ? 'row' : 'col';
  const before = edge === 'left' || edge === 'top';
  const fresh = leaf([panelId]);
  if (!root) return fresh;
  if (root.type === 'split' && root.dir === dir) {
    const next = clone(root);
    const share = before ? next.sizes[0] : next.sizes[next.sizes.length - 1];
    const at = before ? 0 : next.children.length;
    next.children.splice(at, 0, fresh);
    next.sizes.splice(at, 0, share * 0.4);
    next.sizes = normalize(next.sizes);
    return next;
  }
  const kids = before ? [fresh, clone(root)] : [clone(root), fresh];
  return split(dir, kids, before ? [0.25, 0.75] : [0.75, 0.25]);
}

/** Remove a panel, collapsing any leaf or split left empty or redundant. */
export function removePanel(root, panelId) {
  const next = clone(root);
  const host = allLeaves(next).find((l) => l.tabs.includes(panelId));
  if (!host) return root;

  host.tabs.splice(host.tabs.indexOf(panelId), 1);
  host.active = Math.max(0, Math.min(host.active, host.tabs.length - 1));
  if (host.tabs.length > 0) return next;
  return pruneNode(next, host.id);
}

/** Detach an empty node and re-flow its weight into its siblings. */
export function pruneNode(root, nodeId) {
  const found = findParent(root, nodeId);
  if (!found) return null;                            // pruned the root itself
  const { parent, index } = found;

  parent.children.splice(index, 1);
  const freed = parent.sizes.splice(index, 1)[0];
  parent.sizes = normalize(parent.sizes.map((s) => s + (freed * s) / (1 - freed || 1)));

  if (parent.children.length === 1) {
    // A split with one child is noise; hoist the survivor.
    const survivor = parent.children[0];
    const up = findParent(root, parent.id);
    if (!up) return survivor;
    up.parent.children[up.index] = survivor;
    if (survivor.type === 'split' && survivor.dir === up.parent.dir) {
      // Same axis as grandparent — flatten so resizing stays intuitive.
      const share = up.parent.sizes[up.index];
      up.parent.children.splice(up.index, 1, ...survivor.children);
      up.parent.sizes.splice(up.index, 1, ...survivor.sizes.map((s) => s * share));
      up.parent.sizes = normalize(up.parent.sizes);
    }
    return root;
  }
  return root;
}

/** Apply a splitter drag: shift weight between children i and i+1 only. */
export function resizeSplit(root, nodeId, index, deltaFraction, minFraction) {
  const next = clone(root);
  const node = findNode(next, nodeId);
  if (!node || node.type !== 'split') return root;
  const a = node.sizes[index];
  const b = node.sizes[index + 1];
  const lo = minFraction || 0.04;
  const d = Math.max(-(a - lo), Math.min(b - lo, deltaFraction));
  node.sizes[index] = a + d;
  node.sizes[index + 1] = b - d;
  return next;
}

/** Distribute a split's children evenly — the "even out" context action. */
export function equalize(root, nodeId) {
  const next = clone(root);
  const node = findNode(next, nodeId);
  if (!node || node.type !== 'split') return root;
  node.sizes = new Array(node.children.length).fill(1 / node.children.length);
  return next;
}
