import React from 'react';
import { useStore } from '../demos/store.jsx';

const GLYPH = { mesh: '◆', light: '☀', camera: '⬡' };

export default function OutlinerPanel() {
  const { objects, scene, select, toggleObject } = useStore();
  return (
    <div className="pv-scroll">
      <ul className="pv-tree">
        {objects.map((o) => (
          <li key={o.id}>
            <button
              type="button"
              className={`pv-tree-row${scene.selected === o.id ? ' is-on' : ''}`}
              onClick={() => select(o.id)}
            >
              <span className="pv-tree-glyph">{GLYPH[o.kind]}</span>
              <span className="pv-tree-name">{o.name}</span>
              <span
                className={`pv-eye${o.visible ? '' : ' is-off'}`}
                role="button"
                aria-label={`Toggle ${o.name}`}
                onClick={(e) => { e.stopPropagation(); toggleObject(o.id); }}
              >
                {o.visible ? '◉' : '○'}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
