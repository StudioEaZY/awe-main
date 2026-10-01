import React, { useEffect, useRef, useState } from 'react';

/** Anchored popup. Flips to stay on screen; closes on outside click, Escape, or scroll. */
export default function Menu({ x, y, items, onClose }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: x, top: y, visibility: 'hidden' });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const r = el.getBoundingClientRect();
    setPos({
      left: Math.min(x, window.innerWidth - r.width - 8),
      top: Math.min(y, window.innerHeight - r.height - 8),
      visibility: 'visible',
    });
    const close = (e) => { if (!el.contains(e.target)) onClose(); };
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    // Defer so the click that opened the menu does not immediately close it.
    const t = setTimeout(() => {
      window.addEventListener('pointerdown', close);
      window.addEventListener('keydown', key);
    }, 0);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', key);
    };
  }, [x, y, onClose]);

  return (
    <div className="awe-menu" ref={ref} style={pos} role="menu">
      {items.map((item, i) => (
        item.separator ? <div className="awe-menu-sep" key={`s${i}`} />
          : item.header ? <div className="awe-menu-header" key={`h${i}`}>{item.header}</div>
            : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className="awe-menu-item"
                disabled={item.disabled}
                onClick={() => { onClose(); item.run(); }}
              >
                <span>{item.label}</span>
                {item.hint && <span className="awe-menu-hint">{item.hint}</span>}
              </button>
            )
      ))}
    </div>
  );
}
