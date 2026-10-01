import React, { useState, useRef, useEffect } from 'react';
import { useStore } from '../demos/store.jsx';
import { useWorkspace } from '../toolkit/WorkspaceContext.jsx';
import { nodeByAddress } from '../toolkit/zoning.js';
import { allLeaves } from '../toolkit/tree.js';
import { listPanelDefs, getPanelDef } from '../toolkit/PanelRegistry.js';
import { saveLocal, loadLocal } from '../toolkit/serialize.js';

/**
 * Proof that EaZY zone addresses are a real handle, not decoration: every docking
 * operation the mouse can perform is reachable by name from here.
 */
export default function TerminalPanel() {
  const { lines, print, clear, scratch } = useStore();
  const { state, api, zones } = useWorkspace();
  const [input, setInput] = useState(scratch.current.term || '');
  const [history, setHistory] = useState([]);
  const [hi, setHi] = useState(-1);
  const end = useRef(null);

  useEffect(() => { if (end.current) end.current.scrollIntoView({ block: 'end' }); }, [lines]);

  const findPanel = (needle) => Object.values(state.panels).find(
    (p) => p.type === needle || p.title.toLowerCase().startsWith(String(needle).toLowerCase()),
  );

  const run = (raw) => {
    const [cmd, ...args] = raw.trim().split(/\s+/);
    if (!cmd) return;
    print(`› ${raw}`, 'in');

    switch (cmd) {
      case 'help':
        print('zones                       list every zone address and its panels');
        print('panels                      list registered panel types');
        print('add <type> [addr] [zone]    create a panel (zone: center|left|right|top|bottom)');
        print('dock <panel> <addr> [zone]  move an existing panel');
        print('float <panel>               tear a panel off into a window');
        print('close <panel>               close a panel');
        print('save | restore | clear');
        break;

      case 'zones':
        allLeaves(state.root).forEach((l) => {
          const names = l.tabs.map((t) => (state.panels[t] || {}).title).join(', ') || '(empty)';
          print(`${(zones[l.id] || '?').padEnd(6)} ${names}`);
        });
        state.floats.forEach((f) => print(`float  ${f.tabs.map((t) => (state.panels[t] || {}).title).join(', ')}`));
        break;

      case 'panels':
        listPanelDefs().forEach((d) => print(`${d.type.padEnd(12)} ${d.title}`));
        break;

      case 'add': {
        const def = getPanelDef(args[0]);
        if (!def) { print(`Unknown panel type "${args[0] || ''}". Try: panels`, 'err'); break; }
        if (args[1] === 'float') { api.createPanel(def.type, { kind: 'float' }); print(`${def.title} floated.`); break; }
        const node = args[1] ? nodeByAddress(state.root, args[1]) : null;
        const leafId = node && node.type === 'leaf' ? node.id : state.activeSurface;
        api.createPanel(def.type, { kind: 'leaf', leafId, zone: args[2] || 'center' });
        print(`${def.title} → zone ${zones[leafId] || '?'} (${args[2] || 'center'})`);
        break;
      }

      case 'dock': {
        const panel = findPanel(args[0]);
        if (!panel) { print(`No open panel matches "${args[0] || ''}".`, 'err'); break; }
        const node = nodeByAddress(state.root, args[1]);
        if (!node || node.type !== 'leaf') { print(`Zone "${args[1] || ''}" is not a leaf. Try: zones`, 'err'); break; }
        // Exactly the action the drag controller dispatches on release.
        api.movePanelTo(panel.id, node.id, args[2] || 'center');
        print(`${panel.title} → zone ${args[1].toUpperCase()} (${args[2] || 'center'})`);
        break;
      }

      case 'float': {
        const panel = findPanel(args[0]);
        if (!panel) { print(`No open panel matches "${args[0] || ''}".`, 'err'); break; }
        api.tearOff(panel.id, { x: 200, y: 180, w: 460, h: 320 });
        print(`${panel.title} is now a floating window.`);
        break;
      }

      case 'close': {
        const panel = findPanel(args[0]);
        if (!panel) { print(`No open panel matches "${args[0] || ''}".`, 'err'); break; }
        api.closePanel(panel.id);
        print(`Closed ${panel.title}.`);
        break;
      }

      case 'save':
        print(saveLocal(api.snapshot()) ? 'Workspace saved to this browser.' : 'Storage unavailable.', saveLocal ? 'out' : 'err');
        break;

      case 'restore': {
        const s = loadLocal();
        if (s) { api.load(s); print('Workspace restored.'); } else print('Nothing saved yet.', 'err');
        break;
      }

      case 'clear':
        clear();
        break;

      default:
        print(`${cmd}: not a command. Try "help".`, 'err');
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    setHistory((h) => [...h, input]);
    setHi(-1);
    run(input);
    setInput('');
    scratch.current.term = '';
  };

  return (
    <div className="pv-term">
      <div className="pv-term-out">
        {lines.map((l, i) => <div key={i} className={`pv-line is-${l.t}`}>{l.text}</div>)}
        <div ref={end} />
      </div>
      <form className="pv-term-in" onSubmit={submit}>
        <span>›</span>
        <input
          value={input}
          spellCheck={false}
          placeholder="help"
          onChange={(e) => { setInput(e.target.value); scratch.current.term = e.target.value; }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && history.length) {
              const n = hi < 0 ? history.length - 1 : Math.max(0, hi - 1);
              setHi(n); setInput(history[n]);
            }
            if (e.key === 'ArrowDown' && hi >= 0) {
              const n = hi + 1;
              if (n >= history.length) { setHi(-1); setInput(''); } else { setHi(n); setInput(history[n]); }
            }
          }}
        />
      </form>
    </div>
  );
}
