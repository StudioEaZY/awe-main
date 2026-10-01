import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../toolkit/WorkspaceContext.jsx';
import { saveLocal, loadLocal, saveSlot, listSlots, deleteSlot } from '../toolkit/serialize.js';
import Menu from '../toolkit/Menu.jsx';

/** Top chrome. Knows nothing about what a panel contains — only about layouts. */
export default function LayoutBar({ presets, activePreset, onPreset, onCreate, onJson }) {
  const { state, api } = useWorkspace();
  const [menu, setMenu] = useState(null);
  const [flash, setFlash] = useState('');
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute('data-theme') || 'dark',
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('awe.theme', theme); } catch (e) { /* ignore */ }
  }, [theme]);

  const say = (msg) => { setFlash(msg); setTimeout(() => setFlash(''), 1800); };

  const openSlots = (e) => {
    const slots = listSlots();
    const names = Object.keys(slots);
    setMenu({
      x: e.currentTarget.getBoundingClientRect().left,
      y: e.currentTarget.getBoundingClientRect().bottom + 4,
      items: [
        { header: 'Saved layouts' },
        ...(names.length ? names.map((n) => ({
          label: n,
          hint: 'restore',
          run: () => { api.load(slots[n]); say(`Restored “${n}”.`); },
        })) : [{ label: 'Nothing saved yet', disabled: true, run: () => {} }]),
        { separator: true },
        {
          label: 'Save current as…',
          run: () => {
            const name = window.prompt('Name this layout', `Layout ${names.length + 1}`);
            if (name) { saveSlot(name, api.snapshot()); say(`Saved “${name}”.`); }
          },
        },
        ...(names.length ? [{
          label: 'Forget the last one',
          run: () => { deleteSlot(names[names.length - 1]); say('Removed.'); },
        }] : []),
      ],
    });
  };

  return (
    <div className="awe-layoutbar">
      <div className="awe-presets" role="tablist" aria-label="Workspace presets">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={activePreset === p.id}
            className={`awe-preset${activePreset === p.id ? ' is-on' : ''}`}
            onClick={() => onPreset(p.id)}
            title={p.blurb}
          >
            {p.name}
          </button>
        ))}
      </div>

      <div className="awe-bar-spacer" />
      {flash && <span className="awe-flash">{flash}</span>}

      <button type="button" className="awe-btn" onClick={onCreate} title="Add a panel (Ctrl+K)">＋ Panel</button>
      <button type="button" className="awe-btn" onClick={openSlots}>Layouts</button>
      <button
        type="button"
        className="awe-btn"
        onClick={() => say(saveLocal(api.snapshot()) ? 'Session saved.' : 'Storage unavailable.')}
        title="Save this session (Ctrl+S)"
      >
        Save
      </button>
      <button
        type="button"
        className="awe-btn"
        onClick={() => { const s = loadLocal(); if (s) { api.load(s); say('Session restored.'); } else say('No saved session.'); }}
      >
        Restore
      </button>
      <button type="button" className="awe-btn" onClick={onJson}>JSON</button>
      <button
        type="button"
        className="awe-btn awe-theme-btn"
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        title="Switch theme"
      >
        {theme === 'dark' ? '◑' : '◐'}
      </button>
      {menu && <Menu {...menu} onClose={() => setMenu(null)} />}
    </div>
  );
}
