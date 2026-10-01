import React, { useState } from 'react';
import { useStore } from '../demos/store.jsx';

const ASSETS = [
  'hull_base', 'hull_worn', 'strut_a', 'strut_b', 'glass_frost', 'glass_clear',
  'paint_matte', 'paint_gloss', 'decal_01', 'decal_02', 'noise_r', 'noise_b',
];

/** A narrow asset shelf. Proves the point about "everything is a panel": this is
 *  the kind of element most apps hardcode as a fixed rail. */
export function AssetsPanel() {
  const [pick, setPick] = useState(ASSETS[0]);
  return (
    <div className="pv-scroll pv-pad">
      <div className="pv-assets">
        {ASSETS.map((a, i) => (
          <button
            key={a}
            type="button"
            className={`pv-asset${pick === a ? ' is-on' : ''}`}
            onClick={() => setPick(a)}
            title={a}
          >
            <span style={{ '--h': `${(i * 37) % 360}deg` }} />
            <small>{a}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

/** A wide, short panel — the shape that exposes bad min-size clamping fastest. */
export function TimelinePanel() {
  const { scene, setScene } = useStore();
  const frame = Math.round(scene.tilt * 240);
  return (
    <div className="pv-timeline">
      <div className="pv-transport">
        <button type="button" onClick={() => setScene({ spin: scene.spin > 0 ? 0 : 0.6 })}>
          {scene.spin > 0 ? '❚❚' : '▶'}
        </button>
        <code>{String(frame).padStart(4, '0')} / 0240</code>
      </div>
      <div className="pv-track">
        {Array.from({ length: 48 }, (_, i) => (
          <span key={i} className={i % 8 === 0 ? 'is-major' : ''} />
        ))}
        <div className="pv-playhead" style={{ left: `${(frame / 240) * 100}%` }} />
      </div>
      <input
        type="range" min="0" max="240" value={frame}
        onChange={(e) => setScene({ tilt: Number(e.target.value) / 240 })}
      />
    </div>
  );
}
