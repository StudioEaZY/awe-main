import React, { createContext, useContext, useMemo, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  PraxisBadge,
  PraxisButton,
  PraxisProvider,
  PraxisSegmented,
  PraxisSlider,
  PraxisSwitch,
  RotaryKnob,
  type PraxisBuiltInPlatform,
} from '@praxis/core';
import type { PraxisColorMode } from '@praxis/themes';
import { praxisVars } from '@praxis/themes/tokens.stylex';
import {
  registerCircleShapeAdapter,
  type Panel,
  type WorkspaceController,
} from '@awe/core';
import { computeRadialDistribution } from '@awe/core/shapes';
import type { WindowChromeMode } from '@awe/dom';
import { AweWorkspace, useAwePanel } from '@awe/react';

registerCircleShapeAdapter();

const AWE_PRAXIS_THEME_VARS: React.CSSProperties = {
  '--awe-bg-canvas': praxisVars.surfaceCanvas,
  '--awe-bg-panel': praxisVars.surfacePanel,
  '--awe-bg-chrome': praxisVars.surfaceStage,
  '--awe-bg-elevated': praxisVars.surfaceElevated,
  '--awe-bg-inset': praxisVars.surfaceInset,
  '--awe-border': praxisVars.borderSubtle,
  '--awe-border-strong': praxisVars.borderStrong,
  '--awe-text-primary': praxisVars.textPrimary,
  '--awe-text-secondary': praxisVars.textSecondary,
  '--awe-text-muted': praxisVars.textMuted,
  '--awe-accent': praxisVars.accentPrimary,
  '--awe-accent-soft': praxisVars.accentSoft,
  '--awe-accent-contrast': praxisVars.accentContrast,
  '--awe-radius-inner': praxisVars.radiusInner,
  '--awe-radius-control': praxisVars.radiusControl,
  '--awe-radius-panel': praxisVars.radiusPanel,
  '--awe-shadow-floating': praxisVars.panelShadow,
  '--awe-backdrop-filter': praxisVars.backdropFilter,
  '--awe-font-ui': praxisVars.fontUi,
  '--awe-font-mono': praxisVars.fontMono,
} as React.CSSProperties;

const styles = stylex.create({
  rootFill: {
    width: '100vw',
    height: '100vh',
    overflow: 'hidden',
    position: 'relative',
  },
  pane: {
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    height: '100%',
    overflow: 'auto',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    flexWrap: 'wrap',
  },
  heading: {
    fontSize: '12px',
    fontWeight: 600,
    color: praxisVars.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  viewportCard: {
    flex: 1,
    borderRadius: praxisVars.radiusPanel,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: praxisVars.borderSubtle,
    backgroundColor: praxisVars.surfaceInset,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    padding: '20px',
  },
  radialShell: {
    position: 'relative',
    width: '100%',
    height: '100%',
    borderRadius: '9999px',
    backgroundColor: praxisVars.surfaceElevated,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: praxisVars.borderStrong,
    boxShadow: praxisVars.panelShadow,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    zIndex: 900,
    padding: '10px 14px',
    borderRadius: praxisVars.radiusControl,
    backgroundColor: praxisVars.surfaceElevated,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: praxisVars.borderStrong,
    boxShadow: praxisVars.panelShadow,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
});

interface DemoDocState {
  gain: number;
  tone: number;
  bypass: boolean;
  selectedTool: string;
}

interface DemoCtxValue {
  colorMode: PraxisColorMode;
  setColorMode: (m: PraxisColorMode) => void;
  platform: PraxisBuiltInPlatform;
  setPlatform: (p: PraxisBuiltInPlatform) => void;
  windowChrome: WindowChromeMode;
  setWindowChrome: (m: WindowChromeMode) => void;
  doc: DemoDocState;
  updateDoc: (patch: Partial<DemoDocState>) => void;
  controllerRef: React.MutableRefObject<WorkspaceController | null>;
}

const DemoContext = createContext<DemoCtxValue | null>(null);

function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error('DemoContext missing');
  return ctx;
}

function ExplorerPanel() {
  const { panel, controller } = useAwePanel();
  const { colorMode, setColorMode, platform, setPlatform, windowChrome, setWindowChrome } = useDemo();

  return (
    <div {...stylex.props(styles.pane)}>
      <div {...stylex.props(styles.row)}>
        <span {...stylex.props(styles.heading)}>Theme & Shell</span>
        <PraxisBadge label="Praxis" variant="info" />
      </div>

      <PraxisSegmented<PraxisColorMode>
        ariaLabel="Color mode"
        value={colorMode}
        onChange={setColorMode}
        options={[
          { value: 'dark', label: 'Dark' },
          { value: 'light', label: 'Light' },
        ]}
      />

      <PraxisSegmented<PraxisBuiltInPlatform>
        ariaLabel="Praxis platform"
        value={platform}
        onChange={setPlatform}
        options={[
          { value: 'desktop', label: 'Desktop' },
          { value: 'web', label: 'Web' },
          { value: 'mobile', label: 'Mobile' },
        ]}
      />

      <PraxisSegmented<WindowChromeMode>
        ariaLabel="Window Chrome"
        value={windowChrome}
        onChange={setWindowChrome}
        options={[
          { value: 'embedded', label: 'Embedded' },
          { value: 'custom', label: 'Custom OS' },
          { value: 'native', label: 'Native OS' },
        ]}
      />

      <div {...stylex.props(styles.row)}>
        <PraxisButton
          label="Popout Panel"
          variant="secondary"
          onClick={() => void controller.popoutPanel(panel.id)}
        />
        <PraxisButton
          label="Reset Layout"
          variant="ghost"
          onClick={() => controller.resetLayout()}
        />
      </div>
    </div>
  );
}

function ViewportPanel() {
  const { controller } = useAwePanel();
  const { doc, updateDoc } = useDemo();

  return (
    <div {...stylex.props(styles.pane)}>
      <div {...stylex.props(styles.row)}>
        <span {...stylex.props(styles.heading)}>Zero-Bridge Viewport</span>
        <PraxisBadge label={`Tool: ${doc.selectedTool}`} variant="success" />
      </div>
      <div {...stylex.props(styles.viewportCard)}>
        <RotaryKnob
          label="Master Gain"
          value={doc.gain}
          onChange={(gain) => updateDoc({ gain })}
        />
        <div {...stylex.props(styles.row)}>
          <PraxisButton
            label="Undo (Ctrl+Z)"
            variant="secondary"
            onClick={() => controller.undo()}
          />
          <PraxisButton
            label="Redo (Ctrl+Shift+Z)"
            variant="secondary"
            onClick={() => controller.redo()}
          />
        </div>
      </div>
    </div>
  );
}

function InspectorPanel() {
  const { doc, updateDoc, controllerRef } = useDemo();

  return (
    <div {...stylex.props(styles.pane)}>
      <span {...stylex.props(styles.heading)}>Praxis Inspector</span>
      <PraxisSlider
        label="Tone"
        value={doc.tone}
        min={0}
        max={100}
        unit="%"
        onChange={(tone) => updateDoc({ tone: Number(tone) })}
      />
      <PraxisSwitch
        label="Bypass Processing"
        checked={doc.bypass}
        onChange={(bypass) => updateDoc({ bypass })}
      />
      <PraxisButton
        label="Spawn Radial Circle Wheel"
        variant="primary"
        onClick={() => {
          const ctrl = controllerRef.current;
          if (!ctrl) return;
          if (ctrl.getState().panels.some((p) => p.id === 'praxis-wheel')) return;
          ctrl.addPanel({
            id: 'praxis-wheel',
            type: 'praxis.wheel',
            title: 'Radial Wheel',
            zone: 'floating',
            variant: 'standard',
            floatingPos: { x: 420, y: 180, width: 210, height: 210, zIndex: 650 },
            state: { shape: 'circle', dockedBehavior: 'revert-to-variant' },
          });
        }}
      />
    </div>
  );
}

/**
 * Custom CirclePanel built purely with AWE's headless CIRCLE_SHAPE_ADAPTER +
 * computeRadialDistribution + Praxis controls.
 */
function PraxisRadialWheel() {
  const { panel, controller } = useAwePanel();
  const { doc, updateDoc } = useDemo();
  const tools = ['Select', 'Brush', 'Slice', 'Zoom', 'Mask', 'Crop'];
  const size = panel.floatingPos?.width ?? 210;
  const radius = Math.max(48, size * 0.34);
  const coords = computeRadialDistribution(tools.length, size / 2, size / 2, radius);

  if (panel.zone !== 'floating') {
    return (
      <div {...stylex.props(styles.pane)}>
        {tools.map((t) => (
          <PraxisButton
            key={t}
            label={t}
            variant={doc.selectedTool === t ? 'primary' : 'secondary'}
            onClick={() => updateDoc({ selectedTool: t })}
          />
        ))}
      </div>
    );
  }

  return (
    <div {...stylex.props(styles.radialShell)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span
          data-awe-dock-handle="true"
          title="Drag to dock into any seam"
          style={{
            cursor: 'grab',
            padding: '2px 6px',
            borderRadius: '4px',
            border: '1px solid var(--awe-border-strong)',
            fontSize: '11px',
            userSelect: 'none',
          }}
        >
          ⋮⋮
        </span>
        <PraxisButton
          label="Close"
          variant="ghost"
          onClick={() => controller.closePanel(panel.id)}
        />
      </div>
      {tools.map((tool, i) => {
        const pt = coords[i];
        return (
          <div
            key={tool}
            style={{
              position: 'absolute',
              left: `${pt.x}px`,
              top: `${pt.y}px`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <PraxisButton
              label={tool}
              variant={doc.selectedTool === tool ? 'primary' : 'secondary'}
              onClick={() => updateDoc({ selectedTool: tool })}
            />
          </div>
        );
      })}
    </div>
  );
}

const PANELS_MAP = {
  'praxis.explorer': ExplorerPanel,
  'praxis.viewport': ViewportPanel,
  'praxis.inspector': InspectorPanel,
  'praxis.wheel': PraxisRadialWheel,
};

const INITIAL_PANELS: Panel[] = [
  { id: 'app-root', title: 'AWE × Praxis Studio', type: 'app-frame', zone: 'center', variant: 'app-frame' },
  {
    id: 'explorer',
    parentId: 'app-root',
    title: 'Controls',
    type: 'praxis.explorer',
    zone: 'left',
    variant: 'standard',
    state: { sizing: { dockedSizing: 'flex', minWidth: 200 } },
  },
  { id: 'viewport', parentId: 'app-root', title: 'Viewport', type: 'praxis.viewport', zone: 'center', variant: 'core' },
  {
    id: 'inspector',
    parentId: 'app-root',
    title: 'Inspector',
    type: 'praxis.inspector',
    zone: 'right',
    variant: 'standard',
    state: { sizing: { dockedSizing: 'flex', minWidth: 200 } },
  },
  {
    id: 'praxis-wheel',
    title: 'Radial Wheel',
    type: 'praxis.wheel',
    zone: 'floating',
    variant: 'standard',
    floatingPos: { x: 460, y: 180, width: 210, height: 210, zIndex: 650 },
    state: { shape: 'circle', dockedBehavior: 'revert-to-variant' },
  },
];

export default function App() {
  const [colorMode, setColorMode] = useState<PraxisColorMode>('dark');
  const [platform, setPlatform] = useState<PraxisBuiltInPlatform>('desktop');
  const [windowChrome, setWindowChrome] = useState<WindowChromeMode>('embedded');
  const [doc, setDoc] = useState<DemoDocState>({ gain: 65, tone: 42, bypass: false, selectedTool: 'Select' });

  const undoStackRef = useRef<DemoDocState[]>([]);
  const redoStackRef = useRef<DemoDocState[]>([]);
  const controllerRef = useRef<WorkspaceController | null>(null);

  const updateDoc = (patch: Partial<DemoDocState>) => {
    setDoc((prev) => {
      undoStackRef.current.push(prev);
      redoStackRef.current = [];
      controllerRef.current?.recordDocumentChange();
      return { ...prev, ...patch };
    });
  };

  const documentAdapter = useMemo(
    () => ({
      canUndo: () => undoStackRef.current.length > 0,
      canRedo: () => redoStackRef.current.length > 0,
      undo: () => {
        const prev = undoStackRef.current.pop();
        if (!prev) return;
        setDoc((curr) => {
          redoStackRef.current.push(curr);
          return prev;
        });
      },
      redo: () => {
        const next = redoStackRef.current.pop();
        if (!next) return;
        setDoc((curr) => {
          undoStackRef.current.push(curr);
          return next;
        });
      },
    }),
    []
  );

  const demoCtxValue = useMemo<DemoCtxValue>(
    () => ({
      colorMode,
      setColorMode,
      platform,
      setPlatform,
      windowChrome,
      setWindowChrome,
      doc,
      updateDoc,
      controllerRef,
    }),
    [colorMode, platform, windowChrome, doc]
  );

  return (
    <DemoContext.Provider value={demoCtxValue}>
      <PraxisProvider platform={platform} colorMode={colorMode} withAstryxTheme>
        <div {...stylex.props(styles.rootFill)} style={AWE_PRAXIS_THEME_VARS}>
          <AweWorkspace
            appTitle="AWE × Praxis Zero-Bridge Studio"
            windowChrome={windowChrome}
            theme={colorMode}
            touchMode={platform === 'mobile'}
            initialPanels={INITIAL_PANELS}
            panels={PANELS_MAP}
            history={{ documentAdapter }}
            onControllerReady={(ctrl) => {
              controllerRef.current = ctrl;
            }}
            renderBoundaryPrompt={(prompt, actions) => (
              <div {...stylex.props(styles.toast)}>
                <PraxisBadge label="History" variant="info" />
                <span>{prompt.message}</span>
                {prompt.kind === 'document-to-layout-gate' && (
                  <PraxisButton label="Undo Layout" variant="primary" onClick={actions.enterLayoutUndo} />
                )}
                <PraxisButton label="Dismiss" variant="ghost" onClick={actions.dismiss} />
              </div>
            )}
          />
        </div>
      </PraxisProvider>
    </DemoContext.Provider>
  );
}
