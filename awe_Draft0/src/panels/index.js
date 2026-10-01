import React from 'react';
import { registerPanel } from '../toolkit/PanelRegistry.js';
import ViewportPanel from './ViewportPanel.jsx';
import InspectorPanel from './InspectorPanel.jsx';
import OutlinerPanel from './OutlinerPanel.jsx';
import TerminalPanel from './TerminalPanel.jsx';
import CodePanel from './CodePanel.jsx';
import DocsPanel from './DocsPanel.jsx';
import TourPanel from './TourPanel.jsx';
import { AssetsPanel, TimelinePanel } from './ShelfPanels.jsx';

/**
 * Every panel type in one table. Nothing here knows about docking, floating,
 * serialisation or hotkeys — registering is the whole contract.
 */
export function registerDemoPanels() {
  registerPanel({
    type: 'viewport', title: 'Viewport', glyph: '◈', minW: 220, minH: 160,
    blurb: 'Live canvas', defaultFloatSize: { w: 520, h: 380 },
    render: () => <ViewportPanel />,
  });
  registerPanel({
    type: 'inspector', title: 'Inspector', glyph: '⚙', minW: 220, minH: 140,
    blurb: 'Drives the viewport', defaultFloatSize: { w: 320, h: 400 },
    render: () => <InspectorPanel />,
  });
  registerPanel({
    type: 'outliner', title: 'Outliner', glyph: '☰', minW: 180, minH: 120,
    blurb: 'Scene contents', defaultFloatSize: { w: 300, h: 320 },
    render: () => <OutlinerPanel />,
  });
  registerPanel({
    type: 'terminal', title: 'Terminal', glyph: '▸', minW: 280, minH: 120,
    blurb: 'Command the layout', defaultFloatSize: { w: 560, h: 280 },
    render: () => <TerminalPanel />,
  });
  registerPanel({
    type: 'code', title: 'dropMath.js', glyph: '⌗', minW: 260, minH: 140,
    blurb: 'Engine source', defaultFloatSize: { w: 560, h: 420 },
    render: () => <CodePanel />,
  });
  registerPanel({
    type: 'assets', title: 'Assets', glyph: '▤', minW: 160, minH: 140,
    blurb: 'Narrow shelf', defaultFloatSize: { w: 280, h: 360 },
    render: () => <AssetsPanel />,
  });
  registerPanel({
    type: 'timeline', title: 'Timeline', glyph: '⏲', minW: 300, minH: 96,
    blurb: 'Wide and short', defaultFloatSize: { w: 620, h: 180 },
    render: () => <TimelinePanel />,
  });
  registerPanel({
    type: 'docs', title: 'How docking works', glyph: '❖', minW: 300, minH: 200,
    blurb: 'The spatial model', singleton: true, defaultFloatSize: { w: 600, h: 520 },
    render: () => <DocsPanel />,
  });
  registerPanel({
    type: 'tour', title: 'Try this', glyph: '✦', minW: 260, minH: 180,
    blurb: 'Guided tour', singleton: true, defaultFloatSize: { w: 480, h: 460 },
    render: () => <TourPanel />,
  });
}
