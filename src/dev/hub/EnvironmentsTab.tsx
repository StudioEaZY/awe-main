import React, { useState, useEffect, useMemo } from 'react';
import { 
  Monitor, 
  Palette, 
  Layers, 
  Check,
  Sparkles
} from 'lucide-react';
import { globalSystemRegistry, PanelSystemMode, SYSTEM_DEFINITIONS } from '../../toolkit-extended/labs/system-switcher';
import { globalZoningRegistry } from '../../toolkit-extended/zoning';
import { useAweAnimations, AnimationSpeed, AnimationEasing } from '../../toolkit-extended/animations';
import {
  DEFAULT_VISUALIZER_IDS,
  registerDefaultVisualizers,
} from '../../toolkit-extended/visualizers';
import {
  SEAM_EDGE_LINE_VISUALIZER_ID,
  registerSeamEdgeLineExperiment,
} from '../../toolkit-extended/labs/experiments';
import { globalVisualizerRegistry } from '../../toolkit/engine/visualizerRegistry';
import { DEFAULT_SEAM_DROP_POLICY, SeamDropPolicy } from '../../toolkit/engine/types';
import {
  SEAM_PROFILE_IDS,
  getGlobalSeamProfileRegistry,
} from '../../toolkit/engine/seamProfiles';
import { 
  globalPlatformRegistry, 
  PlatformType, 
  PlatformConfig, 
  detectHostPlatform 
} from '../../toolkit/platform';

interface EnvironmentsTabProps {
  activeDemo: string;
  onSwitchDemo: (demoId: string) => void;
  onClose: () => void;
  searchQuery: string;
}

export default function EnvironmentsTab({
  activeDemo,
  onSwitchDemo,
  onClose,
  searchQuery,
}: EnvironmentsTabProps) {
  const [systemMode, setSystemMode] = useState<PanelSystemMode>(() => globalSystemRegistry.getMode());
  const [platformMode, setPlatformMode] = useState<PlatformType>(() => globalPlatformRegistry.getMode());
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(() => globalPlatformRegistry.getConfig());
  const [selectedZoningCat, setSelectedZoningCat] = useState<'all' | 'core' | 'operational' | 'template'>('all');
  const [activeVisualizerIds, setActiveVisualizerIds] = useState<readonly string[]>(() => {
    registerDefaultVisualizers();
    registerSeamEdgeLineExperiment(false);
    return globalVisualizerRegistry.getActiveIds();
  });
  const [allowLowH, setAllowLowH] = useState<boolean>(DEFAULT_SEAM_DROP_POLICY.allowFlaggedZones);
  const [activeProfileId, setActiveProfileId] = useState<string>(SEAM_PROFILE_IDS.SEAM_MOSAIC);
  const [activeEngineKind, setActiveEngineKind] = useState<'seam-grid' | 'classic-ide'>('seam-grid');
  const seamProfiles = useMemo(() => getGlobalSeamProfileRegistry().getAll(), []);
  const animations = useAweAnimations();

  useEffect(() => {
    return globalVisualizerRegistry.subscribe((ids) => {
      setActiveVisualizerIds([...ids]);
    });
  }, []);

  useEffect(() => {
    const onPolicyChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<SeamDropPolicy>).detail;
      if (detail && typeof detail.allowFlaggedZones === 'boolean') {
        setAllowLowH(detail.allowFlaggedZones);
      }
      if (detail?.profileId) {
        setActiveProfileId(detail.profileId);
      }
    };
    const onProfileChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ profileId?: string; engineId?: string }>).detail;
      if (detail?.profileId) setActiveProfileId(detail.profileId);
      if (detail?.engineId === 'awe.engine.classic-ide') setActiveEngineKind('classic-ide');
      else if (detail?.engineId) setActiveEngineKind('seam-grid');
    };
    const onEngineChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ engine?: 'seam-grid' | 'classic-ide'; profileId?: string }>).detail;
      if (detail?.engine) setActiveEngineKind(detail.engine);
      if (detail?.profileId) setActiveProfileId(detail.profileId);
    };

    window.addEventListener('awe:seam-drop-policy-changed', onPolicyChanged);
    window.addEventListener('awe:seam-profile-changed', onProfileChanged);
    window.addEventListener('awe:layout-engine-changed', onEngineChanged);
    window.dispatchEvent(new CustomEvent('awe:seam-drop-policy-query'));
    window.dispatchEvent(new CustomEvent('awe:seam-profile-query'));
    window.dispatchEvent(new CustomEvent('awe:layout-engine-query'));
    return () => {
      window.removeEventListener('awe:seam-drop-policy-changed', onPolicyChanged);
      window.removeEventListener('awe:seam-profile-changed', onProfileChanged);
      window.removeEventListener('awe:layout-engine-changed', onEngineChanged);
    };
  }, []);

  const isEdgeLineActive = activeVisualizerIds.includes(SEAM_EDGE_LINE_VISUALIZER_ID);
  const isBandsActive = activeVisualizerIds.includes(DEFAULT_VISUALIZER_IDS.SEAM_BANDS);
  const isCompassActive = activeVisualizerIds.includes(DEFAULT_VISUALIZER_IDS.COMPASS_DOCK);
  const isFlexActive = activeVisualizerIds.includes(DEFAULT_VISUALIZER_IDS.FLEX_SPLIT);
  const isXRayActive = isEdgeLineActive && isBandsActive;

  const handleSelectVisualizer = (mode: 'bands' | 'edge-line' | 'compass' | 'flex') => {
    registerDefaultVisualizers();
    registerSeamEdgeLineExperiment(false);
    if (mode === 'bands') {
      globalVisualizerRegistry.setActiveIds([DEFAULT_VISUALIZER_IDS.SEAM_BANDS]);
    } else if (mode === 'compass') {
      globalVisualizerRegistry.setActiveIds([DEFAULT_VISUALIZER_IDS.COMPASS_DOCK]);
    } else if (mode === 'flex') {
      globalVisualizerRegistry.setActiveIds([DEFAULT_VISUALIZER_IDS.FLEX_SPLIT]);
    } else {
      globalVisualizerRegistry.setActiveIds(
        isXRayActive
          ? [DEFAULT_VISUALIZER_IDS.SEAM_BANDS, SEAM_EDGE_LINE_VISUALIZER_ID]
          : [SEAM_EDGE_LINE_VISUALIZER_ID]
      );
    }
  };

  const handleSelectSeamProfile = (profileId: string, preferredVisualizerId?: string) => {
    registerDefaultVisualizers();
    registerSeamEdgeLineExperiment(false);
    setActiveEngineKind('seam-grid');
    setActiveProfileId(profileId);
    window.dispatchEvent(
      new CustomEvent('awe:layout-engine-switch', {
        detail: {
          engine: 'seam-grid',
          profileId,
          preferredVisualizerId,
        },
      })
    );
    window.dispatchEvent(
      new CustomEvent('awe:seam-profile-update', {
        detail: { profileId },
      })
    );
    if (preferredVisualizerId) {
      globalVisualizerRegistry.setActiveIds([preferredVisualizerId]);
    }
  };

  const handleSelectClassicIdeEngine = () => {
    registerDefaultVisualizers();
    setActiveEngineKind('classic-ide');
    setActiveProfileId('classic-ide');
    window.dispatchEvent(
      new CustomEvent('awe:layout-engine-switch', {
        detail: {
          engine: 'classic-ide',
          preferredVisualizerId: DEFAULT_VISUALIZER_IDS.COMPASS_DOCK,
        },
      })
    );
  };

  const handleToggleXRay = () => {
    registerDefaultVisualizers();
    registerSeamEdgeLineExperiment(false);
    if (isXRayActive) {
      globalVisualizerRegistry.setActiveIds([SEAM_EDGE_LINE_VISUALIZER_ID]);
    } else {
      globalVisualizerRegistry.setActiveIds([
        DEFAULT_VISUALIZER_IDS.SEAM_BANDS,
        SEAM_EDGE_LINE_VISUALIZER_ID,
      ]);
    }
  };

  const handleToggleLowH = () => {
    const nextVal = !allowLowH;
    setAllowLowH(nextVal);
    window.dispatchEvent(
      new CustomEvent('awe:seam-drop-policy-update', {
        detail: { allowFlaggedZones: nextVal },
      })
    );
  };

  useEffect(() => {
    return globalSystemRegistry.subscribe((mode) => {
      setSystemMode(mode);
    });
  }, []);

  useEffect(() => {
    return globalPlatformRegistry.subscribe((cfg, mode) => {
      setPlatformConfig(cfg);
      setPlatformMode(mode);
    });
  }, []);

  const filteredZoning = useMemo(() => {
    const all = globalZoningRegistry.getAll();
    return all.filter((zone) => {
      const matchesCat = selectedZoningCat === 'all' || zone.category === selectedZoningCat;
      const matchesQuery = !searchQuery ||
        zone.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        zone.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        zone.metadata?.tags?.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCat && matchesQuery;
    });
  }, [selectedZoningCat, searchQuery]);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
      {/* SECTION 1: Platform & OS Simulator (Sleek Segmented Grid) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-bold text-neutral-200 uppercase tracking-wide">
            <Monitor size={14} className="text-sky-400" />
            <span>Platform & OS Simulator</span>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">
            Host: <strong className="text-neutral-200">{detectHostPlatform().toUpperCase()}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['auto', 'macos', 'windows', 'linux'] as PlatformType[]).map((pType) => {
            const isSelected = platformMode === pType;
            const labels: Record<PlatformType, { title: string; subtitle: string; icon: string }> = {
              auto: { title: 'Auto Host', subtitle: `Matches ${detectHostPlatform()}`, icon: '⚡' },
              macos: { title: 'macOS', subtitle: 'Top Bar + Traffic Lights', icon: '🍎' },
              windows: { title: 'Windows', subtitle: 'In-Window + Right Controls', icon: '🪟' },
              linux: { title: 'Linux', subtitle: 'In-Window Menu Bar', icon: '🐧' },
            };
            const item = labels[pType];

            return (
              <button
                key={pType}
                type="button"
                onClick={() => globalPlatformRegistry.setMode(pType)}
                className={`p-3 rounded-lg border text-left flex items-start justify-between transition-all ${
                  isSelected
                    ? 'border-sky-500 bg-sky-950/30 ring-1 ring-sky-500 text-white'
                    : 'border-neutral-800 bg-neutral-900/50 hover:border-neutral-700 text-neutral-300'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <span>{item.icon}</span>
                    <span>{item.title}</span>
                  </div>
                  <div className="text-[10px] text-neutral-400 mt-0.5">
                    {item.subtitle}
                  </div>
                </div>
                {isSelected && <Check size={14} className="text-sky-400 shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: Dynamic OS Accent Color Palette */}
      <div className="space-y-2.5 pt-4 border-t border-neutral-800">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-bold text-neutral-200 uppercase tracking-wide">
            <Palette size={14} className="text-sky-400" />
            <span>OS Accent Color & Visual Tone</span>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">
            Active: <strong className="text-sky-400">{platformConfig.accentColor}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { id: 'system', name: 'System', color: 'bg-neutral-500', desc: 'OS Host Accent' },
            { id: 'sky', name: 'Sky Blue', color: 'bg-sky-500', desc: 'Default Light' },
            { id: 'blue', name: 'macOS Blue', color: 'bg-blue-600', desc: 'Cocoa Standard' },
            { id: 'indigo', name: 'Indigo', color: 'bg-indigo-500', desc: 'Deep Tech' },
            { id: 'purple', name: 'Purple', color: 'bg-purple-500', desc: 'Creative / 3D' },
            { id: 'pink', name: 'Pink', color: 'bg-pink-500', desc: 'High Contrast' },
            { id: 'emerald', name: 'Emerald', color: 'bg-emerald-500', desc: 'Linux / Focus' },
            { id: 'amber', name: 'Amber', color: 'bg-amber-500', desc: 'Warm Studio' },
            { id: 'rose', name: 'Rose', color: 'bg-rose-500', desc: 'Vibrant Crimson' },
            { id: 'slate', name: 'Graphite', color: 'bg-slate-500', desc: 'Pro Monochrome' },
          ].map((accent) => {
            const isSelected = platformConfig.accentColor === accent.id;

            return (
              <button
                key={accent.id}
                type="button"
                onClick={() => globalPlatformRegistry.setAccentColor(accent.id)}
                className={`p-2.5 rounded-lg border text-left flex items-center justify-between transition-all ${
                  isSelected
                    ? 'border-sky-500 bg-sky-950/30 ring-1 ring-sky-500 text-white'
                    : 'border-neutral-800 bg-neutral-900/50 hover:border-neutral-700 text-neutral-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-3 h-3 rounded-full shrink-0 ${accent.color}`} />
                  <div className="min-w-0 truncate">
                    <div className="text-xs font-bold truncate">{accent.name}</div>
                    <div className="text-[10px] text-neutral-400 truncate">{accent.desc}</div>
                  </div>
                </div>
                {isSelected && <Check size={12} className="text-sky-400 shrink-0 ml-1" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: Panel System Architecture (Alt+1/2/3) */}
      <div className="space-y-2.5 pt-4 border-t border-neutral-800">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-neutral-200 uppercase tracking-wide">
            Panel System Architecture (Demo 3 Dynamic Switcher)
          </span>
          <span className="text-[11px] font-mono text-sky-400">
            Alt + 1 / 2 / 3
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(['system1', 'system2', 'system3'] as PanelSystemMode[]).map((sysKey) => {
            const def = SYSTEM_DEFINITIONS[sysKey];
            const isActive = systemMode === sysKey;

            return (
              <button
                key={sysKey}
                type="button"
                onClick={() => globalSystemRegistry.setMode(sysKey)}
                className={`p-3 rounded-lg border text-left flex flex-col justify-between transition-all ${
                  isActive
                    ? 'border-sky-500 bg-sky-950/30 ring-1 ring-sky-500 text-white'
                    : 'border-neutral-800 bg-neutral-900/50 hover:border-neutral-700 text-neutral-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-mono font-bold text-sky-400 uppercase">
                      {def.hotkey}
                    </span>
                    {isActive && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-sky-500 text-white flex items-center gap-0.5">
                        <Check size={10} /> Active
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-neutral-100">
                    {def.name.split(':')[1]?.trim() || def.name}
                  </div>
                  <div className="text-[11px] text-neutral-400 mt-1 line-clamp-2">
                    {def.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 4: Active Workspace Demos */}
      <div className="space-y-2.5 pt-4 border-t border-neutral-800">
        <span className="text-xs font-bold text-neutral-200 uppercase tracking-wide">
          Active Workspace Engine Demos
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { id: 'demo3', name: 'Demo 3: EaZY Zoning & App Frame', tag: 'PRIMARY DEFAULT', isPrimary: true, desc: 'Addressable node-based layout with inward core canvas docking, proportional splitters, and native App Frame shell.' },
            { id: 'demo1', name: 'Demo 1: Classic IDE Docking', tag: 'Reference', isPrimary: false, desc: 'Classic 5-zone peripheral IDE layout (top/left/right/bottom static rails + center deck).' },
          ].map((demo) => {
            const isCurrent = activeDemo === demo.id;

            return (
              <div
                key={demo.id}
                className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 transition-all ${
                  isCurrent
                    ? 'border-sky-500 bg-sky-950/20'
                    : 'border-neutral-800 bg-neutral-900/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-xs font-bold text-neutral-100 truncate">
                      {demo.name}
                    </span>
                    {demo.isPrimary && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40">
                        DEFAULT
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-400 line-clamp-2">
                    {demo.desc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSwitchDemo(demo.id);
                    onClose();
                  }}
                  disabled={isCurrent}
                  className={`shrink-0 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-neutral-800 text-neutral-500 cursor-default'
                      : 'bg-neutral-100 hover:bg-white text-neutral-900'
                  }`}
                >
                  {isCurrent ? 'Active' : 'Launch'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 5: Docking Engine Profiles, Standalone Adapters & Visualizers */}
      <div className="space-y-3 pt-4 border-t border-neutral-800">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-neutral-200 uppercase tracking-wide flex items-center gap-1.5">
            <Layers size={14} className="text-purple-400" />
            <span>Docking Engine, Spatial Profiles & Visualizers</span>
          </span>
          <span className="text-[10px] font-mono text-neutral-400">
            Engine: <strong className="text-sky-400">{activeEngineKind === 'classic-ide' ? 'Classic IDE (Standalone)' : activeProfileId}</strong>
          </span>
        </div>

        {/* 1. 5 SeamGrid Rule Profiles + 1 Standalone Zero-SeamGrid Engine */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {seamProfiles.map((prof) => {
            const isSelected = activeEngineKind === 'seam-grid' && activeProfileId === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => handleSelectSeamProfile(prof.id, prof.preferredVisualizerId)}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  isSelected
                    ? 'border-sky-500 bg-sky-950/35 ring-1 ring-sky-500 text-white'
                    : 'border-neutral-800 bg-neutral-900/50 hover:border-neutral-700 text-neutral-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className="text-xs font-bold truncate">{prof.name}</span>
                  <span className="text-[9px] font-mono px-1 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0">
                    RULE PROFILE
                  </span>
                </div>
                <div className="text-[10px] text-neutral-400 line-clamp-2">{prof.description}</div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleSelectClassicIdeEngine}
            className={`p-2.5 rounded-lg border text-left transition-all ${
              activeEngineKind === 'classic-ide'
                ? 'border-emerald-500 bg-emerald-950/35 ring-1 ring-emerald-500 text-white'
                : 'border-neutral-800 bg-neutral-900/50 hover:border-neutral-700 text-neutral-300'
            }`}
          >
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-xs font-bold truncate">Classic IDE (4-Zone Rails)</span>
              <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                STANDALONE ENGINE
              </span>
            </div>
            <div className="text-[10px] text-neutral-400 line-clamp-2">
              Zero-SeamGrid LayoutEngineAdapter proving 100% tree-shakeable custom engine swapping.
            </div>
          </button>
        </div>

        {/* 2. Visualizer Override & Composable Rule Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-lg border border-neutral-800 bg-neutral-900/40">
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-neutral-400 flex items-center justify-between">
              <span>Visualizer Override</span>
              <span className="text-[10px] font-mono text-sky-400">
                {isXRayActive ? 'Edge Line + X-Ray' : isEdgeLineActive ? 'Edge Line [EXP]' : isCompassActive ? 'Compass' : isFlexActive ? 'Flex Split' : 'Seam Bands'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectVisualizer('bands')}
                className={`px-2 py-1.5 rounded-md border text-left transition-colors ${
                  isBandsActive && !isEdgeLineActive
                    ? 'border-sky-500 bg-sky-950/40 text-white'
                    : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-700'
                }`}
              >
                <div className="text-[11px] font-bold truncate">Seam Bands</div>
              </button>
              <button
                type="button"
                onClick={() => handleSelectVisualizer('compass')}
                className={`px-2 py-1.5 rounded-md border text-left transition-colors ${
                  isCompassActive
                    ? 'border-sky-500 bg-sky-950/40 text-white'
                    : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-700'
                }`}
              >
                <div className="text-[11px] font-bold truncate">Compass</div>
              </button>
              <button
                type="button"
                onClick={() => handleSelectVisualizer('flex')}
                className={`px-2 py-1.5 rounded-md border text-left transition-colors ${
                  isFlexActive
                    ? 'border-sky-500 bg-sky-950/40 text-white'
                    : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-700'
                }`}
              >
                <div className="text-[11px] font-bold truncate">Flex Split</div>
              </button>
              <button
                type="button"
                onClick={() => handleSelectVisualizer('edge-line')}
                className={`px-2 py-1.5 rounded-md border text-left transition-colors ${
                  isEdgeLineActive
                    ? 'border-purple-500 bg-purple-950/40 text-white'
                    : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-700'
                }`}
              >
                <div className="text-[11px] font-bold truncate">Edge [EXP]</div>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-neutral-400">
              Composable Rule & Debug Toggles
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleToggleXRay}
                className={`px-2 py-1.5 rounded-md border text-left transition-colors ${
                  isXRayActive
                    ? 'border-emerald-500 bg-emerald-950/40 text-white'
                    : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-700'
                }`}
              >
                <div className="text-[11px] font-bold truncate">X-Ray: {isXRayActive ? 'ON' : 'OFF'}</div>
                <div className="text-[9px] text-neutral-400 truncate">Reveal hitboxes</div>
              </button>
              <button
                type="button"
                onClick={handleToggleLowH}
                className={`px-2 py-1.5 rounded-md border text-left transition-colors ${
                  allowLowH
                    ? 'border-amber-500 bg-amber-950/40 text-white'
                    : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-700'
                }`}
              >
                <div className="text-[11px] font-bold truncate">Low-H: {allowLowH ? 'ALLOW' : 'BLOCK'}</div>
                <div className="text-[9px] text-neutral-400 truncate">&lt;64px seams</div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 6: Spatial Fluidity & Transition Engine (.awe-leaf) */}
      <div className="space-y-2.5 pt-4 border-t border-neutral-800">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-neutral-200 uppercase tracking-wide flex items-center gap-1.5">
            <Sparkles size={14} className="text-amber-400" />
            <span>Spatial Fluidity & Animation Engine (<code className="text-[10px] text-amber-300 font-mono">.awe-leaf</code>)</span>
          </span>

          <button
            type="button"
            onClick={animations.toggleEnabled}
            className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors flex items-center gap-1.5 ${
              animations.config.enabled
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-400'
            }`}
          >
            <span>Transitions: {animations.config.enabled ? 'Enabled' : 'Disabled'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg border border-neutral-800 bg-neutral-900/40">
          {/* Speed Presets */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-neutral-400 flex items-center justify-between">
              <span>Transition Speed</span>
              <span className="text-neutral-500 font-mono text-[10px]">{animations.durationMs}ms</span>
            </label>
            <div className="grid grid-cols-4 gap-1">
              {(['instant', 'snappy', 'smooth', 'relaxed'] as const).map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => animations.setSpeed(speed)}
                  className={`py-1 rounded text-[11px] capitalize transition-colors ${
                    animations.config.speed === speed
                      ? 'bg-amber-600 text-white font-semibold'
                      : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
                  }`}
                >
                  {speed}
                </button>
              ))}
            </div>
          </div>

          {/* Easing Curves */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-neutral-400 flex items-center justify-between">
              <span>Easing Curve</span>
              <span className="text-neutral-500 font-mono text-[10px] truncate max-w-[120px]">{animations.config.easing}</span>
            </label>
            <div className="grid grid-cols-4 gap-1">
              {(['standard', 'snappy', 'spring', 'linear'] as const).map((easing) => (
                <button
                  key={easing}
                  type="button"
                  onClick={() => animations.setEasing(easing)}
                  className={`py-1 rounded text-[11px] capitalize transition-colors ${
                    animations.config.easing === easing
                      ? 'bg-sky-600 text-white font-semibold'
                      : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
                  }`}
                >
                  {easing}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 6: Zoning Architecture Registry */}
      <div className="space-y-2.5 pt-4 border-t border-neutral-800">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-neutral-200 uppercase tracking-wide flex items-center gap-1.5">
            <Layers size={14} className="text-sky-400" />
            <span>Zoning Architecture Registry ({globalZoningRegistry.getAll().length})</span>
          </span>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 text-[11px]">
            {(['all', 'core', 'operational', 'template'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedZoningCat(cat)}
                className={`px-2 py-0.5 rounded capitalize transition-colors ${
                  selectedZoningCat === cat
                    ? 'bg-sky-600 text-white font-semibold'
                    : 'text-neutral-400 hover:bg-neutral-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredZoning.map((zone) => (
            <div
              key={zone.id}
              className="p-3 rounded-lg border border-neutral-800 bg-neutral-900/40 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded ${
                    zone.category === 'core'
                      ? 'bg-amber-950/60 text-amber-300 border border-amber-800/60'
                      : zone.category === 'operational'
                      ? 'bg-sky-950/60 text-sky-300 border border-sky-800/60'
                      : 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60'
                  }`}>
                    {zone.category} {zone.isDefault ? '• DEFAULT' : ''}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-500">
                    v{zone.metadata?.version || '1.0'}
                  </span>
                </div>

                <h5 className="text-xs font-bold text-neutral-200 mb-0.5">
                  {zone.name}
                </h5>
                <p className="text-[11px] text-neutral-400 line-clamp-2 mb-2">
                  {zone.description}
                </p>
              </div>

              <div className="flex flex-wrap gap-1 pt-1.5 border-t border-neutral-800/80">
                {zone.metadata?.tags?.map((tag) => (
                  <span
                    key={tag}
                    className="text-[9px] font-mono px-1 py-0.2 rounded bg-neutral-950 text-neutral-400"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
