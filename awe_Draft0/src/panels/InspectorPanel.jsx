import React from 'react';
import { useStore } from '../demos/store.jsx';

const FIELDS = [
  { key: 'spin', label: 'Rotation speed', min: 0, max: 2, step: 0.01 },
  { key: 'tilt', label: 'Camera pitch', min: 0, max: 1, step: 0.01 },
  { key: 'zoom', label: 'Zoom', min: 0.4, max: 2, step: 0.01 },
  { key: 'density', label: 'Grid density', min: 1, max: 10, step: 1 },
];

export default function InspectorPanel() {
  const { scene, setScene, objects } = useStore();
  const sel = objects.find((o) => o.id === scene.selected);

  return (
    <div className="pv-pad pv-scroll">
      <div className="pv-selected">
        <strong>{sel ? sel.name : 'Nothing selected'}</strong>
        {sel && <span>{sel.kind}{sel.tris ? ` · ${sel.tris.toLocaleString()} tris` : ''}</span>}
      </div>

      {FIELDS.map((f) => (
        <label className="pv-field" key={f.key}>
          <span className="pv-field-head">
            {f.label}
            <code>{Number(scene[f.key]).toFixed(f.step < 1 ? 2 : 0)}</code>
          </span>
          <input
            type="range"
            min={f.min}
            max={f.max}
            step={f.step}
            value={scene[f.key]}
            onChange={(e) => setScene({ [f.key]: Number(e.target.value) })}
          />
        </label>
      ))}

      <label className="pv-check">
        <input type="checkbox" checked={scene.wire} onChange={(e) => setScene({ wire: e.target.checked })} />
        Wireframe only
      </label>

      <p className="pv-hint">
        These controls live in a different panel from the canvas they drive. Tear either one
        off into a window — the link holds, because panel contents never own layout state.
      </p>
    </div>
  );
}
