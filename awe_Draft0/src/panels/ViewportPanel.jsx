import React, { useEffect, useRef } from 'react';
import { useStore } from '../demos/store.jsx';

/**
 * A live canvas is the honest stress test for a layout engine: it has to keep
 * drawing correctly while its container is being resized, torn off, or docked.
 */
export default function ViewportPanel() {
  const { scene, objects } = useStore();
  const canvasRef = useRef(null);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const visible = objects.filter((o) => o.kind === 'mesh' && o.visible).length;
  const visRef = useRef(visible);
  visRef.current = visible;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;
    let a = 0;

    const ro = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    ro.observe(canvas);

    const css = getComputedStyle(document.documentElement);
    const draw = () => {
      const s = sceneRef.current;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      a += 0.004 * s.spin;
      ctx.clearRect(0, 0, w, h);

      const line = css.getPropertyValue('--grid').trim() || '#2a2f3a';
      const accent = css.getPropertyValue('--accent').trim() || '#6f8dff';
      const ink = css.getPropertyValue('--text-dim').trim() || '#8d95a6';
      const cx = w / 2;
      const cy = h / 2;
      const scale = Math.min(w, h) * 0.3 * s.zoom;

      const project = (p) => {
        const ct = Math.cos(s.tilt * 2 - 1);
        const st = Math.sin(s.tilt * 2 - 1);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const x = p[0] * ca - p[2] * sa;
        const z = p[0] * sa + p[2] * ca;
        const y = p[1] * ct - z * st;
        const zz = p[1] * st + z * ct;
        const k = 2.8 / (2.8 + zz);
        return [cx + x * scale * k, cy + y * scale * k];
      };

      // ground grid
      const n = Math.round(s.density) * 2;
      ctx.strokeStyle = line;
      ctx.lineWidth = 1;
      for (let i = -n; i <= n; i += 1) {
        const t = i / n;
        ctx.beginPath();
        let p = project([t, 0.9, -1]);
        ctx.moveTo(p[0], p[1]);
        p = project([t, 0.9, 1]);
        ctx.lineTo(p[0], p[1]);
        p = project([-1, 0.9, t]);
        ctx.moveTo(p[0], p[1]);
        p = project([1, 0.9, t]);
        ctx.lineTo(p[0], p[1]);
        ctx.stroke();
      }

      // the "hull": a wireframe solid, repeated per visible mesh
      for (let m = 0; m < Math.max(1, visRef.current); m += 1) {
        const off = m * 0.34;
        const v = [];
        for (let i = 0; i < 8; i += 1) {
          v.push([
            ((i & 1) ? 0.55 : -0.55) + off * 0.2,
            (i & 2) ? 0.55 : -0.55,
            ((i & 4) ? 0.55 : -0.55) - off * 0.2,
          ]);
        }
        const edges = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
        ctx.strokeStyle = m === 0 ? accent : ink;
        ctx.lineWidth = m === 0 ? 1.6 : 1;
        ctx.globalAlpha = m === 0 ? 1 : 0.45;
        ctx.beginPath();
        edges.forEach(([i, j]) => {
          const p = project(v[i]);
          const q = project(v[j]);
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(q[0], q[1]);
        });
        ctx.stroke();
        if (!s.wire) {
          ctx.globalAlpha = 0.09;
          ctx.fillStyle = accent;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return (
    <div className="pv-viewport">
      <canvas ref={canvasRef} />
      <div className="pv-viewport-hud">
        <span>persp</span>
        <span>{Math.round(scene.zoom * 100)}%</span>
        <span>{visible} mesh</span>
      </div>
    </div>
  );
}
