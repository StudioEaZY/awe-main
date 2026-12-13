import React, { useEffect, useState } from 'react';

export type IconTier = 'controls' | 'chrome' | 'workspace' | 'app' | 'dev' | (string & {});

export interface IconRenderProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

export type IconRenderer = React.ComponentType<IconRenderProps>;

export type IconPack = Partial<Record<IconTier, Record<string, IconRenderer>>>;

const makeSvgFallback = (paths: React.ReactNode): IconRenderer => {
  const SvgIcon: IconRenderer = ({ size = 12, className = '', style }) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
    >
      {paths}
    </svg>
  );
  return SvgIcon;
};

const CORE_FALLBACK_ICONS: Record<string, IconRenderer> = {
  close: makeSvgFallback(
    <>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </>
  ),
  x: makeSvgFallback(
    <>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </>
  ),
  minimize: makeSvgFallback(<polyline points="4 14 10 14 10 20" />),
  collapse: makeSvgFallback(<polyline points="4 14 10 14 10 20" />),
  maximize: makeSvgFallback(<polyline points="15 3 21 3 21 9" />),
  expand: makeSvgFallback(<polyline points="15 3 21 3 21 9" />),
  fullscreen: makeSvgFallback(
    <>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </>
  ),
  unfullscreen: makeSvgFallback(
    <>
      <path d="M8 3v3a2 2 0 0 1-2 2H3" />
      <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
      <path d="M3 16h3a2 2 0 0 1 2 2v3" />
      <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
    </>
  ),
  popout: makeSvgFallback(
    <>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </>
  ),
  undock: makeSvgFallback(
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <line x1="2" y1="9" x2="22" y2="9" />
    </>
  ),
  dock: makeSvgFallback(
    <>
      <circle cx="12" cy="5" r="3" />
      <line x1="12" y1="22" x2="12" y2="8" />
      <path d="M5 12H2a10 10 0 0 0 20 0h-3" />
    </>
  ),
};

const TIER_SEARCH_ORDER: readonly IconTier[] = ['controls', 'chrome', 'workspace', 'app', 'dev'];

/**
 * IconRegistry (Baremetal Core Tiered Registry)
 * Centralized Single Source of Truth for icons split by architectural tier:
 *   - 'controls': Window / panel action buttons (close, minimize, maximize, undock, dock, popout)
 *   - 'chrome': Tabs, grips, chevrons, separators
 *   - 'workspace': Undo, redo, reset, layout, layers
 *   - 'app': Application / domain panel icons
 *   - 'dev': Inspector, diagnostics, debug tooling
 */
export class IconRegistry {
  private tiers = new Map<string, Map<string, IconRenderer>>();
  private overrides = new Map<string, IconRenderer>();
  private listeners = new Set<() => void>();
  private version = 0;

  constructor() {
    for (const key of Object.keys(CORE_FALLBACK_ICONS)) {
      this.register('controls', key, CORE_FALLBACK_ICONS[key]);
    }
  }

  private getTierMap(tier: IconTier): Map<string, IconRenderer> {
    const key = tier.toLowerCase();
    let map = this.tiers.get(key);
    if (!map) {
      map = new Map<string, IconRenderer>();
      this.tiers.set(key, map);
    }
    return map;
  }

  register(tier: IconTier, id: string, renderer: IconRenderer): void {
    this.getTierMap(tier).set(id.toLowerCase(), renderer);
    this.notify();
  }

  override(tierOrId: IconTier, idOrRenderer: string | IconRenderer, maybeRenderer?: IconRenderer): void {
    if (typeof idOrRenderer === 'function' && !maybeRenderer) {
      this.overrides.set(`*::${tierOrId.toLowerCase()}`, idOrRenderer);
    } else if (typeof idOrRenderer === 'string' && maybeRenderer) {
      this.overrides.set(`${tierOrId.toLowerCase()}::${idOrRenderer.toLowerCase()}`, maybeRenderer);
    }
    this.notify();
  }

  clearOverrides(): void {
    this.overrides.clear();
    this.notify();
  }

  registerPack(pack: IconPack): void {
    for (const [tier, entries] of Object.entries(pack)) {
      if (!entries) continue;
      const map = this.getTierMap(tier);
      for (const [id, renderer] of Object.entries(entries)) {
        map.set(id.toLowerCase(), renderer);
      }
    }
    this.notify();
  }

  resolve(tier: IconTier, id: string): IconRenderer | null {
    const normTier = tier.toLowerCase();
    const normId = id.toLowerCase();
    const exactOverride = this.overrides.get(`${normTier}::${normId}`);
    if (exactOverride) return exactOverride;
    const globalOverride = this.overrides.get(`*::${normId}`);
    if (globalOverride) return globalOverride;
    return this.tiers.get(normTier)?.get(normId) ?? null;
  }

  resolveAny(id: string): IconRenderer | null {
    const normId = id.toLowerCase();
    const globalOverride = this.overrides.get(`*::${normId}`);
    if (globalOverride) return globalOverride;
    for (const tier of TIER_SEARCH_ORDER) {
      const hit = this.resolve(tier, normId);
      if (hit) return hit;
    }
    for (const [, map] of this.tiers) {
      const hit = map.get(normId);
      if (hit) return hit;
    }
    return CORE_FALLBACK_ICONS[normId] ?? null;
  }

  getTierSnapshot(tier: IconTier): Readonly<Record<string, IconRenderer>> {
    const map = this.tiers.get(tier.toLowerCase());
    return map ? Object.fromEntries(map.entries()) : {};
  }

  getVersion(): number {
    return this.version;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.version++;
    for (const fn of this.listeners) {
      fn();
    }
  }
}

export const globalIconRegistry = new IconRegistry();

export interface CoreIconProps extends IconRenderProps {
  name: string;
  tier?: IconTier;
}

/**
 * Reactive Core Icon element backed by `globalIconRegistry` (zero Lucide coupling).
 */
export const CoreIcon: React.FC<CoreIconProps> = ({
  name,
  tier,
  size = 12,
  className = '',
  style,
}) => {
  const [, setTick] = useState(() => globalIconRegistry.getVersion());

  useEffect(() => {
    return globalIconRegistry.subscribe(() => {
      setTick(globalIconRegistry.getVersion());
    });
  }, []);

  const Comp =
    (tier ? globalIconRegistry.resolve(tier, name) : null) ??
    globalIconRegistry.resolveAny(name) ??
    CORE_FALLBACK_ICONS.close;

  return <Comp size={size} className={className} style={style} />;
};

export default globalIconRegistry;
