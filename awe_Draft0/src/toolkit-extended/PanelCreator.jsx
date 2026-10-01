import React, { useState, useEffect, useRef } from 'react';
import { useWorkspace } from '../toolkit/WorkspaceContext.jsx';
import { listPanelDefs } from '../toolkit/PanelRegistry.js';
import { allLeaves } from '../toolkit/tree.js';

/** Add a panel: pick a type, pick where it lands. Same destinations the drag system uses. */
export default function PanelCreator({ onClose }) {
  const { state, api, zones } = useWorkspace();
  const [q, setQ] = useState('');
  const [target, setTarget] = useState(state.activeSurface);
  const [zone, setZone] = useState('center');
  const input = useRef(null);

  useEffect(() => { if (input.current) input.current.focus(); }, []);

  const leaves = allLeaves(state.root);
  const defs = listPanelDefs().filter(
    (d) => d.title.toLowerCase().includes(q.toLowerCase()) || d.type.includes(q.toLowerCase()),
  );

  const add = (type) => {
    api.createPanel(type, zone === 'float'
      ? { kind: 'float' }
      : { kind: 'leaf', leafId: leaves.some((l) => l.id === target) ? target : leaves[0].id, zone });
    onClose();
  };

  return (
    <div className="awe-modal-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="awe-modal" role="dialog" aria-label="Add a panel">
        <header>
          <input
            ref={input}
            value={q}
            placeholder="Search panels"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && defs[0]) add(defs[0].type);
            }}
          />
        </header>

        <div className="awe-modal-grid">
          {defs.map((d) => (
            <button key={d.type} type="button" className="awe-panel-card" onClick={() => add(d.type)}>
              <span className="awe-panel-card-glyph">{d.glyph}</span>
              <strong>{d.title}</strong>
              <small>{d.blurb || d.type}</small>
            </button>
          ))}
          {defs.length === 0 && <p className="awe-empty">Nothing matches “{q}”.</p>}
        </div>

        <footer className="awe-modal-foot">
          <label>
            Place in
            <select value={target} onChange={(e) => setTarget(e.target.value)} disabled={zone === 'float'}>
              {leaves.map((l) => (
                <option key={l.id} value={l.id}>
                  zone {zones[l.id]} ({l.tabs.length} {l.tabs.length === 1 ? 'panel' : 'panels'})
                </option>
              ))}
            </select>
          </label>
          <label>
            As
            <select value={zone} onChange={(e) => setZone(e.target.value)}>
              <option value="center">a tab</option>
              <option value="left">a split on the left</option>
              <option value="right">a split on the right</option>
              <option value="top">a split above</option>
              <option value="bottom">a split below</option>
              <option value="float">a floating window</option>
            </select>
          </label>
        </footer>
      </div>
    </div>
  );
}
