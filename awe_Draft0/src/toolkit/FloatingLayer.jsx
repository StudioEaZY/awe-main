import React from 'react';
import { useWorkspace } from './WorkspaceContext.jsx';
import FloatingWindow from './FloatingWindow.jsx';

/** Hosts every un-docked viewport plus the tray of minimised ones. */
export default function FloatingLayer() {
  const { state, dispatch } = useWorkspace();
  const minimized = state.floats.filter((f) => f.minimized);

  return (
    <div className="awe-float-layer">
      {state.floats.map((f) => <FloatingWindow key={f.id} win={f} />)}
      {minimized.length > 0 && (
        <div className="awe-tray">
          {minimized.map((f) => (
            <button
              key={f.id}
              type="button"
              className="awe-tray-item"
              onClick={() => dispatch({ type: 'float-toggle', floatId: f.id, mode: 'minimize' })}
            >
              {f.tabs.map((t) => (state.panels[t] || {}).title).join(' · ')}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
