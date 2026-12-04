import type { VisualizerFrameTelemetry } from '../toolkit/VisualizerOverlayHost';
import type { SeamZone } from '../toolkit/engine/types';
import { getConcentricEdgeLadder } from '../toolkit/engine/seamZoneEngine';

export interface VisualizerSnapshot {
  readonly id: number;
  readonly label: string;
  readonly capturedAt: number;
  readonly frame: VisualizerFrameTelemetry;
}

export interface VisualizerTelemetryState {
  readonly telemetryEnabled: boolean;
  readonly latestFrame: VisualizerFrameTelemetry | null;
  readonly lastDragFrame: VisualizerFrameTelemetry | null;
  readonly lastHoveredZoneFrame: VisualizerFrameTelemetry | null;
  readonly snapshots: readonly VisualizerSnapshot[];
  readonly hudEnabled: boolean;
  readonly toastMessage: string | null;
}

type TelemetryListener = (state: VisualizerTelemetryState) => void;

const HUD_STORAGE_KEY = 'AWE_DEV_VIZ_HUD';
const TELEMETRY_STORAGE_KEY = 'AWE_DEV_VIZ_TELEMETRY';
const MAX_SNAPSHOTS = 12;

function loadBoolPref(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function syncGlobalTelemetryFlag(enabled: boolean): void {
  if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).__AWE_VIZ_TELEMETRY_ENABLED__ = enabled;
  }
}

class VisualizerTelemetryStore {
  private state: VisualizerTelemetryState = {
    telemetryEnabled: loadBoolPref(TELEMETRY_STORAGE_KEY) || loadBoolPref(HUD_STORAGE_KEY),
    latestFrame: null,
    lastDragFrame: null,
    lastHoveredZoneFrame: null,
    snapshots: [],
    hudEnabled: loadBoolPref(HUD_STORAGE_KEY),
    toastMessage: null,
  };

  private listeners = new Set<TelemetryListener>();
  private initialized = false;
  private nextSnapshotId = 1;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  public init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    syncGlobalTelemetryFlag(this.state.telemetryEnabled || this.state.hudEnabled);
    window.addEventListener('awe:visualizer-frame', this.handleFrameEvent);
    if (this.state.telemetryEnabled || this.state.hudEnabled) {
      window.dispatchEvent(new CustomEvent('awe:visualizer-frame-query'));
    }
  }

  public requestFrameSync(): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('awe:visualizer-frame-query'));
  }

  public getState(): VisualizerTelemetryState {
    return this.state;
  }

  public subscribe(listener: TelemetryListener): () => void {
    this.init();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setTelemetryEnabled(enabled: boolean): void {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(TELEMETRY_STORAGE_KEY, enabled ? '1' : '0');
        if (!enabled) window.localStorage.setItem(HUD_STORAGE_KEY, '0');
      } catch {
        // ignore storage quota errors
      }
    }
    const nextHud = enabled ? this.state.hudEnabled : false;
    syncGlobalTelemetryFlag(enabled);
    this.update({ telemetryEnabled: enabled, hudEnabled: nextHud });
    if (enabled) {
      this.requestFrameSync();
    }
  }

  public setHudEnabled(enabled: boolean): void {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(HUD_STORAGE_KEY, enabled ? '1' : '0');
        if (enabled) window.localStorage.setItem(TELEMETRY_STORAGE_KEY, '1');
      } catch {
        // ignore storage quota errors
      }
    }
    const nextTelemetry = enabled ? true : this.state.telemetryEnabled;
    syncGlobalTelemetryFlag(nextTelemetry);
    this.update({ hudEnabled: enabled, telemetryEnabled: nextTelemetry });
    if (enabled) {
      this.requestFrameSync();
    }
  }

  public showToast(message: string, durationMs = 2400): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.update({ toastMessage: message });
    this.toastTimer = setTimeout(() => {
      this.toastTimer = null;
      this.update({ toastMessage: null });
    }, durationMs);
  }

  public getBestInspectableFrame(): VisualizerFrameTelemetry | null {
    if (this.state.latestFrame?.isDragging) return this.state.latestFrame;
    return this.state.lastHoveredZoneFrame ?? this.state.lastDragFrame ?? this.state.latestFrame;
  }

  public captureSnapshot(label?: string): VisualizerSnapshot | null {
    // Pull a synchronous one-shot frame from VisualizerOverlayHost even when live telemetry is OFF
    this.requestFrameSync();
    const frame = this.getBestInspectableFrame();
    if (!frame) return null;

    const id = this.nextSnapshotId++;
    const az = frame.activeZone;
    const autoLabel =
      label ??
      (az
        ? `#${id} · ${az.spanCount}P·${az.side.toUpperCase()} (${az.spanKind})`
        : frame.draggedPanel
          ? `#${id} · Dragging ${frame.draggedPanel.title} (no zone)`
          : `#${id} · Idle (${frame.activeProfileId})`);

    const snapshot: VisualizerSnapshot = {
      id,
      label: autoLabel,
      capturedAt: Date.now(),
      frame,
    };

    const nextSnapshots = [snapshot, ...this.state.snapshots].slice(0, MAX_SNAPSHOTS);
    this.update({ snapshots: nextSnapshots });
    return snapshot;
  }

  public clearSnapshots(): void {
    this.update({ snapshots: [] });
  }

  public clearAll(): void {
    this.nextSnapshotId = 1;
    this.update({
      latestFrame: null,
      lastDragFrame: null,
      lastHoveredZoneFrame: null,
      snapshots: [],
    });
  }

  private handleFrameEvent = (ev: Event): void => {
    const detail = (ev as CustomEvent<VisualizerFrameTelemetry>).detail;
    if (!detail) return;

    const nextDrag = detail.isDragging ? detail : this.state.lastDragFrame;
    const nextHovered = detail.isDragging && detail.activeZone ? detail : this.state.lastHoveredZoneFrame;

    this.update({
      latestFrame: detail,
      lastDragFrame: nextDrag,
      lastHoveredZoneFrame: nextHovered,
    });
  };

  private update(patch: Partial<VisualizerTelemetryState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}

export const visualizerTelemetryStore = new VisualizerTelemetryStore();

function fmtRect(r: { x: number; y: number; width: number; height: number }): string {
  return `x:${Math.round(r.x)} y:${Math.round(r.y)} w:${Math.round(r.width)} h:${Math.round(r.height)}`;
}

export function computeVisualizerDiagnostics(frame: VisualizerFrameTelemetry): string[] {
  const notes: string[] = [];
  const az = frame.activeZone;

  if (frame.isDragging && frame.zones.length === 0) {
    notes.push('No drop zones computed while dragging.');
  }
  if (frame.zones.length > 40) {
    notes.push(`High zone density (${frame.zones.length} zones in one frame).`);
  }
  if (az) {
    if (az.ghostRect.width < 180) {
      notes.push(`Narrow ghostRect width (${Math.round(az.ghostRect.width)}px) — helper pill must float outside ghost box.`);
    }
    if (az.ghostRect.height < 48) {
      notes.push(`Short ghostRect height (${Math.round(az.ghostRect.height)}px).`);
    }
    if (
      az.ghostRect.x < 16 ||
      az.ghostRect.y < 16 ||
      az.ghostRect.x + az.ghostRect.width > frame.viewport.width - 16 ||
      az.ghostRect.y + az.ghostRect.height > frame.viewport.height - 16
    ) {
      notes.push('Active ghostRect touches viewport boundary (helper pill clamping active).');
    }
    if (az.flagged) {
      const blocked = !frame.dropPolicy.allowFlaggedZones;
      notes.push(
        `Zone is flagged (${blocked ? 'BLOCKED' : 'ALLOWED'} by policy): trueHeight=${Math.round(az.trueHeight)}px < minHeightThreshold=${frame.dropPolicy.minHeightThreshold}px.`
      );
    }
  }
  if (frame.activeVisualizers.length > 1) {
    notes.push(
      `Multiple concurrent visualizers active (${frame.activeVisualizers.map((v) => v.id).join(' + ')}).`
    );
  }
  if (notes.length === 0) {
    notes.push('No automatic geometry anomalies detected.');
  }
  return notes;
}

export interface FormatDebugMarkdownOptions {
  readonly includeAllZones?: boolean;
  readonly activeDemo?: string;
  readonly note?: string;
}

export function formatVisualizerDebugMarkdown(
  frame: VisualizerFrameTelemetry,
  options: FormatDebugMarkdownOptions = {}
): string {
  const { includeAllZones = false, activeDemo, note } = options;
  const counts = { full: 0, multi: 0, single: 0, flagged: 0 };
  for (const z of frame.zones) {
    counts[z.spanKind] = (counts[z.spanKind] ?? 0) + 1;
  }

  const lines: string[] = [];
  lines.push('### AWE Visualizer Debug Snapshot');
  if (note && note.trim()) {
    lines.push(`> **Issue Note:** ${note.trim()}`);
  }
  lines.push('');
  lines.push('**Environment**');
  lines.push(`- **Timestamp:** \`${new Date(frame.timestamp).toISOString()}\``);
  if (activeDemo) lines.push(`- **Demo:** \`${activeDemo}\``);
  lines.push(`- **Viewport:** \`${frame.viewport.width}x${frame.viewport.height}\` | **Panels:** \`${frame.panelCount}\``);
  lines.push(`- **Engine:** \`${frame.engineId}\` (${frame.engineName})`);
  lines.push(`- **Profile:** \`${frame.activeProfileId}\``);
  lines.push(
    `- **Visualizers:** ${
      frame.activeVisualizers.length > 0
        ? frame.activeVisualizers.map((v) => `\`${v.id}\` (p=${v.priority})`).join(', ')
        : '`none`'
    }`
  );
  lines.push(
    `- **Drop Policy:** \`allowFlaggedZones=${frame.dropPolicy.allowFlaggedZones}\`, \`minHeightThreshold=${frame.dropPolicy.minHeightThreshold}px\`, \`allowFloatingClusters=${frame.dropPolicy.allowFloatingClusters ?? true}\`, \`disabledRules=[${(frame.dropPolicy.disabledRuleIds ?? []).join(', ')}]\`, \`extraRules=[${(frame.dropPolicy.extraRules ?? []).map((r) => r.id).join(', ')}]\``
  );

  lines.push('');
  lines.push('**Drag & Hit State**');
  lines.push(
    `- **Dragged Panel:** ${
      frame.draggedPanel
        ? `\`${frame.draggedPanel.id}\` ("${frame.draggedPanel.title}", role=\`${frame.draggedPanel.role}\`, zone=\`${frame.draggedPanel.zone}\`)`
        : '`none`'
    }`
  );
  lines.push(
    `- **Pointer:** ${
      frame.pointerPos ? `\`(${Math.round(frame.pointerPos.x)}, ${Math.round(frame.pointerPos.y)})\`` : '`null`'
    }`
  );
  lines.push(
    `- **Hovered Panel Target:** ${
      frame.hoveredPanelTarget
        ? `\`${frame.hoveredPanelTarget.panelId}\` (${fmtRect(frame.hoveredPanelTarget.rect)})`
        : '`null`'
    }`
  );
  lines.push(
    `- **Computed Zones:** \`${frame.zones.length}\` (full:\`${counts.full}\`, multi:\`${counts.multi}\`, single:\`${counts.single}\`, flagged:\`${counts.flagged}\`)`
  );

  lines.push('');
  lines.push('**Active Zone**');
  if (frame.activeZone) {
    const az = frame.activeZone;
    const ladder = getConcentricEdgeLadder(az, frame.zones);
    const ladderIdx = Math.max(0, ladder.findIndex((item) => item.key === az.key));
    lines.push(`- **Key:** \`${az.key}\``);
    lines.push(
      `- **Target:** host=\`${az.hostPanelId}\` ("${az.hostPanelTitle}"), side=\`${az.side}\`, span=\`${az.spanCount}P\` (\`${az.spanKind}\`, fullEdge=\`${az.isFullEdge}\`, ring=\`${ladderIdx + 1}/${Math.max(1, ladder.length)}\`)`
    );
    lines.push(`- **Cells:** ${az.cellNames.map((n) => `\`${n}\``).join(' + ')}`);
    lines.push(
      `- **Flags:** \`flagged=${az.flagged}\`, \`trueHeight=${Math.round(az.trueHeight)}px\`${az.badgeOverride ? `, \`badgeOverride="${az.badgeOverride}"\`` : ''}`
    );
    lines.push(`- **Hit Rect:** \`${fmtRect(az.rect)}\``);
    lines.push(`- **Ghost Rect:** \`${fmtRect(az.ghostRect)}\``);
    lines.push(
      `- **Axis / Span:** \`axisPos=${Math.round(az.axisPos)}\`, \`span=${Math.round(az.spanStart)}..${Math.round(az.spanEnd)}\` (\`${az.isHorizEdge ? 'horiz' : 'vert'}\`)`
    );
  } else {
    lines.push('- `null` (pointer not inside any drop zone)');
  }

  lines.push('');
  lines.push('**Auto-Diagnostics**');
  for (const diag of computeVisualizerDiagnostics(frame)) {
    lines.push(`- ${diag}`);
  }

  const zonesToShow: readonly SeamZone[] = includeAllZones
    ? frame.zones
    : frame.activeZone
      ? getConcentricEdgeLadder(frame.activeZone, frame.zones)
      : frame.zones.slice(0, 12);

  if (zonesToShow.length > 0) {
    lines.push('');
    lines.push(
      includeAllZones
        ? `**All Computed Zones (${zonesToShow.length})**`
        : `**Concentric Ladder / Sample Zones (${zonesToShow.length} of ${frame.zones.length})**`
    );
    lines.push('| Active | Key | Side | Kind | Span | Flagged | Hit Rect | Ghost Rect | Cells |');
    lines.push('| :---: | --- | :---: | :---: | :---: | :---: | --- | --- | --- |');
    for (const z of zonesToShow) {
      const isAct = frame.activeZone?.key === z.key ? '★' : '';
      lines.push(
        `| ${isAct} | \`${z.key}\` | \`${z.side}\` | \`${z.spanKind}\` | \`${z.spanCount}P${z.isFullEdge ? ' FULL' : ''}\` | \`${z.flagged ? `LOW-H ${Math.round(z.trueHeight)}px` : 'no'}\` | \`${fmtRect(z.rect)}\` | \`${fmtRect(z.ghostRect)}\` | ${z.cellNames.join(' + ')} |`
      );
    }
  }

  return lines.join('\n');
}

export function formatVisualizerDebugJson(frame: VisualizerFrameTelemetry): string {
  return JSON.stringify(frame, null, 2);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
