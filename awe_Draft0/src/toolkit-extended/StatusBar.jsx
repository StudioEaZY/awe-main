import React, { useEffect, useRef } from 'react';
import { useWorkspace } from '../toolkit/WorkspaceContext.jsx';
import { telemetryBus } from '../toolkit/bus.js';
import { allLeaves } from '../toolkit/tree.js';

const VERDICT = {
  center: 'group as tab', left: 'split left', right: 'split right',
  top: 'split above', bottom: 'split below',
};

/**
 * The docking math, printed. While you drag, this shows the cursor, the zone the
 * engine resolved, how confident that resolution is, and whether the compass took
 * over. It is a debugging instrument that happens to also teach the interaction.
 */
export default function StatusBar() {
  const { state, zones } = useWorkspace();
  const coords = useRef(null);
  const zone = useRef(null);
  const meter = useRef(null);

  useEffect(() => telemetryBus.on((t) => {
    if (!coords.current) return;
    if (!t) {
      coords.current.textContent = 'idle';
      zone.current.textContent = 'no drag in flight';
      zone.current.className = 'awe-status-verdict';
      meter.current.style.setProperty('--fill', '0');
      return;
    }
    const d = t.drop;
    coords.current.textContent = `${Math.round(t.x)}, ${Math.round(t.y)}`;
    const text = !d ? 'float'
      : d.kind === 'edge' ? `edge · ${d.edge}`
        : d.kind === 'float-tab' ? 'window · group as tab'
          : d.kind === 'float' ? 'float · new window'
            : `${zones[d.leafId] || '?'} · ${VERDICT[d.zone]}${d.magnetic ? ' · compass' : ''}`;
    zone.current.textContent = text;
    zone.current.className = `awe-status-verdict is-live${d && d.magnetic ? ' is-magnetic' : ''}`;
    meter.current.style.setProperty('--fill', String(d ? d.confidence : 1));
  }), [zones]);

  let depth = 0;
  let splits = 0;
  const measure = (n, d) => {
    depth = Math.max(depth, d);
    if (n.type === 'split') { splits += 1; n.children.forEach((c) => measure(c, d + 1)); }
  };
  if (state.root) measure(state.root, 1);
  const leaves = allLeaves(state.root).length;
  const docked = allLeaves(state.root).reduce((a, l) => a + l.tabs.length, 0);
  const floating = state.floats.reduce((a, f) => a + f.tabs.length, 0);

  return (
    <footer className="awe-status">
      <span className="awe-status-cell">
        <label>cursor</label>
        <code ref={coords}>idle</code>
      </span>
      <span className="awe-status-cell awe-status-grow">
        <label>resolved</label>
        <code className="awe-status-verdict" ref={zone}>no drag in flight</code>
        <span className="awe-meter" ref={meter} />
      </span>
      <span className="awe-status-cell">
        <label>tree</label>
        <code>{splits} splits · {leaves} zones · depth {depth}</code>
      </span>
      <span className="awe-status-cell">
        <label>panels</label>
        <code>{docked} docked · {floating} floating</code>
      </span>
    </footer>
  );
}
