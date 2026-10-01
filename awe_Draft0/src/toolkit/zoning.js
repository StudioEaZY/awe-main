/**
 * EaZY Zoning
 * -----------
 * Gives every node a readable, spreadsheet-style address derived from its
 * position inside its own parent — never from a global flex-basis table.
 *
 * Columns (children of a 'row' split) get letters:  A B C …
 * Rows    (children of a 'col' split) get numbers:  1 2 3 …
 * Nesting concatenates, alternating naturally: B2, B2a, C1.3
 *
 * The point: a node's identity is local. Re-weighting a sibling, or resizing the
 * window, cannot silently change what "B2" refers to — only a structural move can.
 * That makes layouts addressable by humans ("dock the terminal to B2") and makes
 * diffing two saved workspaces legible instead of a wall of fractions.
 */

import { walk } from './tree.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function token(dir, index, depth) {
  if (dir === 'row') {
    const l = LETTERS[index % 26];
    return depth > 1 ? l.toLowerCase() : l;
  }
  return String(index + 1);
}

const isDigit = (c) => c >= '0' && c <= '9';

function join(prefix, tok) {
  if (!prefix) return tok;
  const same = isDigit(prefix[prefix.length - 1]) === isDigit(tok[0]);
  return prefix + (same ? '.' : '') + tok;
}

/** @returns {Object} map of nodeId -> address string */
export function zoneMap(root) {
  const map = {};
  if (!root) return map;
  const assign = (node, prefix, depth) => {
    map[node.id] = prefix || 'R';
    if (node.type !== 'split') return;
    node.children.forEach((child, i) => {
      assign(child, join(prefix, token(node.dir, i, depth)), depth + 1);
    });
  };
  assign(root, '', 0);
  return map;
}

export function nodeByAddress(root, address) {
  const map = zoneMap(root);
  const wanted = String(address).trim().toUpperCase();
  let hit = null;
  walk(root, (n) => {
    if ((map[n.id] || '').toUpperCase() === wanted) hit = n;
  });
  return hit;
}

/** Human-readable shape summary, used by the status bar and the terminal panel. */
export function describeZone(root, nodeId) {
  const map = zoneMap(root);
  return map[nodeId] || '—';
}
