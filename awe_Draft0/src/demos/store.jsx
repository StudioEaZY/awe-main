import React, { createContext, useContext, useMemo, useRef, useState } from 'react';

/**
 * Host-app state, deliberately outside the engine.
 *
 * It also demonstrates something the engine gets for free: because panel contents
 * read from here rather than from local component state, a panel can be torn off,
 * re-docked and re-mounted without losing its place — the viewport keeps spinning
 * at the same angle, the terminal keeps its scrollback.
 */
const StoreCtx = createContext(null);
export function useStore() { return useContext(StoreCtx); }

const SEED_OBJECTS = [
  { id: 'obj-hull', name: 'Hull', kind: 'mesh', tris: 18432, visible: true },
  { id: 'obj-strut', name: 'Strut array', kind: 'mesh', tris: 6120, visible: true },
  { id: 'obj-key', name: 'Key light', kind: 'light', tris: 0, visible: true },
  { id: 'obj-rim', name: 'Rim light', kind: 'light', tris: 0, visible: false },
  { id: 'obj-cam', name: 'Camera 01', kind: 'camera', tris: 0, visible: true },
];

export function StoreProvider({ children }) {
  const [scene, setScene] = useState({
    spin: 0.6, tilt: 0.42, zoom: 1, density: 4, wire: true, selected: 'obj-hull',
  });
  const [objects, setObjects] = useState(SEED_OBJECTS);
  const [lines, setLines] = useState([
    { t: 'out', text: 'Adaptive Workspace Engine — proof of concept build.' },
    { t: 'out', text: 'Type "help" for commands that talk to the layout engine.' },
  ]);
  const scratch = useRef({});   // per-panel scratch that survives re-mounts

  const value = useMemo(() => ({
    scene,
    setScene: (patch) => setScene((s) => ({ ...s, ...patch })),
    objects,
    toggleObject: (id) => setObjects((o) => o.map((x) => (x.id === id ? { ...x, visible: !x.visible } : x))),
    select: (id) => setScene((s) => ({ ...s, selected: id })),
    lines,
    print: (text, t) => setLines((l) => [...l.slice(-200), { t: t || 'out', text }]),
    clear: () => setLines([]),
    scratch,
  }), [scene, objects, lines]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
