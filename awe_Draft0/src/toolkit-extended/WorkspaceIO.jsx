import React, { useState } from 'react';
import { useWorkspace } from '../toolkit/WorkspaceContext.jsx';
import { serialize, deserialize } from '../toolkit/serialize.js';

/** Read and write the whole workspace as JSON — the same payload a backend would store. */
export default function WorkspaceIO({ onClose }) {
  const { state, api } = useWorkspace();
  const [text, setText] = useState(() => serialize(state));
  const [note, setNote] = useState('');

  const apply = () => {
    try {
      api.load(deserialize(text));
      setNote('Layout restored.');
      setTimeout(onClose, 450);
    } catch (err) {
      setNote(err.message);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNote('Copied to clipboard.');
    } catch (e) {
      setNote('Clipboard blocked — select the text and copy manually.');
    }
  };

  const bytes = new Blob([text]).size;

  return (
    <div className="awe-modal-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="awe-modal is-wide" role="dialog" aria-label="Workspace JSON">
        <header className="awe-modal-title">
          <strong>Workspace JSON</strong>
          <span>{(bytes / 1024).toFixed(1)} kB — tree, weights, tab order, window rects, z-order</span>
        </header>
        <textarea className="awe-json" value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} />
        <footer className="awe-modal-foot">
          <span className="awe-note">{note}</span>
          <div className="awe-btn-row">
            <button type="button" className="awe-btn" onClick={copy}>Copy</button>
            <button type="button" className="awe-btn" onClick={() => setText(serialize(state))}>Re-read current</button>
            <button type="button" className="awe-btn is-primary" onClick={apply}>Restore this layout</button>
          </div>
        </footer>
      </div>
    </div>
  );
}
