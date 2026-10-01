import React from 'react';

/** Shows the actual inference function the drag controller runs, so the demo and
 *  the explanation cannot drift apart. */
const SOURCE = `// toolkit/dropMath.js — the whole of zone inference

export function inferZone(rect, x, y) {
  const nx = (x - rect.left) / rect.width  - 0.5;   // -0.5 … 0.5
  const ny = (y - rect.top)  / rect.height - 0.5;

  // centre square → group as a tab
  if (Math.abs(nx) <= CENTER_RATIO &&
      Math.abs(ny) <= CENTER_RATIO) return 'center';

  // otherwise: whichever axis the cursor has committed to further wins.
  // this is a Voronoi partition over four edges, in normalised space,
  // so a 200px palette and a 1400px editor feel identical.
  return Math.abs(nx) > Math.abs(ny)
    ? (nx < 0 ? 'left' : 'right')
    : (ny < 0 ? 'top'  : 'bottom');
}

// There is no fourth case. Every point inside the leaf resolves to
// exactly one intent, so a drop can never silently cancel.`;

const KEYWORDS = /\b(const|return|function|export|if|else|new|let)\b/g;

function highlight(line) {
  const parts = [];
  const comment = line.indexOf('//');
  const code = comment >= 0 ? line.slice(0, comment) : line;
  const rest = comment >= 0 ? line.slice(comment) : '';
  let last = 0;
  code.replace(KEYWORDS, (m, _g, i) => {
    if (i > last) parts.push(code.slice(last, i));
    parts.push(<b key={i}>{m}</b>);
    last = i + m.length;
    return m;
  });
  parts.push(code.slice(last));
  if (rest) parts.push(<i key="c">{rest}</i>);
  return parts;
}

export default function CodePanel() {
  const lines = SOURCE.split('\n');
  return (
    <div className="pv-code pv-scroll">
      <pre>
        {lines.map((l, i) => (
          <div className="pv-code-line" key={i}>
            <span className="pv-gutter">{i + 1}</span>
            <code>{highlight(l)}</code>
          </div>
        ))}
      </pre>
    </div>
  );
}
