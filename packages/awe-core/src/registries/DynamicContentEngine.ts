/**
 * @file registries/DynamicContentEngine.ts
 * @description Zero-baggage reactive rule engine for `standard` variant panels whose content
 * adapts to external workspace/application signals via unlimited ordered `if / else if / else` chains.
 * Pure TypeScript — zero UI, zero React/Svelte, and zero pre-registered domain presets.
 */

export type DynamicSignalMap = Readonly<Record<string, unknown>>;

export interface DynamicCondition {
  readonly signal: string;
  readonly equals?: unknown;
  readonly notEquals?: unknown;
  readonly in?: readonly unknown[];
  readonly truthy?: boolean;
}

export interface DynamicContentRule<TPayload = unknown> {
  readonly id: string;
  readonly label?: string;
  /** Declarative condition(s) (AND-combined) or predicate function evaluated in declaration order. */
  readonly when:
    | DynamicCondition
    | readonly DynamicCondition[]
    | ((signals: DynamicSignalMap) => boolean);
  readonly payload: TPayload;
}

export interface DynamicProfileDef<TPayload = unknown> {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  /** Unlimited ordered `if / else if / else if ...` rule chain. First matching rule wins. */
  readonly rules: readonly DynamicContentRule<TPayload>[];
  /** Optional fallback payload (`null` or omitted => empty panel when no rule matches). */
  readonly fallback?: TPayload | null;
}

export interface DynamicEvaluationResult<TPayload = unknown> {
  readonly profileId: string;
  readonly matchedRuleId: string | null;
  readonly matchedLabel?: string;
  readonly payload: TPayload | null;
  readonly isEmpty: boolean;
}

export function evaluateDynamicCondition(
  condition: DynamicCondition,
  signals: DynamicSignalMap
): boolean {
  const val = signals[condition.signal];
  if (condition.equals !== undefined && val !== condition.equals) return false;
  if (condition.notEquals !== undefined && val === condition.notEquals) return false;
  if (condition.in !== undefined && !condition.in.includes(val)) return false;
  if (condition.truthy !== undefined && Boolean(val) !== condition.truthy) return false;
  return true;
}

/**
 * Evaluates an ordered `if / else if / else if ... / else` rule chain against live workspace signals.
 */
export function evaluateDynamicProfile<TPayload = unknown>(
  profile: DynamicProfileDef<TPayload>,
  signals: DynamicSignalMap
): DynamicEvaluationResult<TPayload> {
  for (let i = 0; i < profile.rules.length; i++) {
    const rule = profile.rules[i];
    let matched = false;
    if (typeof rule.when === 'function') {
      matched = Boolean(rule.when(signals));
    } else if (Array.isArray(rule.when)) {
      matched = rule.when.every((cond) => evaluateDynamicCondition(cond, signals));
    } else {
      matched = evaluateDynamicCondition(rule.when as DynamicCondition, signals);
    }

    if (matched) {
      return {
        profileId: profile.id,
        matchedRuleId: rule.id,
        matchedLabel: rule.label,
        payload: rule.payload,
        isEmpty: rule.payload === null || rule.payload === undefined,
      };
    }
  }

  const fb = profile.fallback ?? null;
  return {
    profileId: profile.id,
    matchedRuleId: null,
    payload: fb,
    isEmpty: fb === null || fb === undefined,
  };
}

export type DynamicSignalListener = (signals: DynamicSignalMap) => void;

export class DynamicSignalStore {
  private signals: Record<string, unknown> = {};
  private listeners = new Set<DynamicSignalListener>();

  public getSignal<T = unknown>(key: string): T | undefined {
    return this.signals[key] as T | undefined;
  }

  public getSignals(): DynamicSignalMap {
    return this.signals;
  }

  public setSignal(key: string, value: unknown): void {
    if (Object.is(this.signals[key], value)) return;
    this.signals = { ...this.signals, [key]: value };
    this.notify();
  }

  public setSignals(patch: Record<string, unknown>): void {
    let changed = false;
    const next = { ...this.signals };
    for (const [k, v] of Object.entries(patch)) {
      if (!Object.is(next[k], v)) {
        next[k] = v;
        changed = true;
      }
    }
    if (!changed) return;
    this.signals = next;
    this.notify();
  }

  public reset(): void {
    this.signals = {};
    this.notify();
  }

  public subscribe(listener: DynamicSignalListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.signals);
      } catch (err) {
        console.error('[DynamicSignalStore] Listener error:', err);
      }
    }
  }
}

export class DynamicProfileRegistry {
  private profiles = new Map<string, DynamicProfileDef<any>>();
  private listeners = new Set<() => void>();

  public register<TPayload = unknown>(profile: DynamicProfileDef<TPayload>): () => void {
    this.profiles.set(profile.id, profile);
    this.notify();
    return () => {
      if (this.profiles.get(profile.id) === profile) {
        this.profiles.delete(profile.id);
        this.notify();
      }
    };
  }

  public get<TPayload = unknown>(id: string): DynamicProfileDef<TPayload> | undefined {
    return this.profiles.get(id);
  }

  public getAll(): DynamicProfileDef<any>[] {
    return Array.from(this.profiles.values());
  }

  public clear(): void {
    this.profiles.clear();
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (err) {
        console.error('[DynamicProfileRegistry] Listener error:', err);
      }
    }
  }
}

// ============================================================================
// Tree-Shakeable Starter Profile Factories (Zero Pre-Registered Baggage)
// ============================================================================

export function createToolCompanionProfile<TPayload>(config: {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly toolSignal?: string;
  readonly tools: Readonly<Record<string, TPayload>>;
  readonly fallback?: TPayload | null;
}): DynamicProfileDef<TPayload> {
  const signalKey = config.toolSignal ?? 'activeTool';
  const rules: DynamicContentRule<TPayload>[] = Object.entries(config.tools).map(
    ([toolId, payload]) => ({
      id: `tool:${toolId}`,
      label: toolId,
      when: { signal: signalKey, equals: toolId },
      payload,
    })
  );
  return {
    id: config.id,
    label: config.label,
    description: config.description,
    rules,
    fallback: config.fallback ?? null,
  };
}

export function createModifierBarProfile<TPayload>(config: {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly base: TPayload;
  readonly modifiers: readonly {
    readonly id: string;
    readonly label?: string;
    readonly when:
      | DynamicCondition
      | readonly DynamicCondition[]
      | ((signals: DynamicSignalMap) => boolean);
    readonly payload: TPayload;
  }[];
}): DynamicProfileDef<TPayload> {
  return {
    id: config.id,
    label: config.label,
    description: config.description,
    rules: config.modifiers.map((m) => ({
      id: m.id,
      label: m.label,
      when: m.when,
      payload: m.payload,
    })),
    fallback: config.base,
  };
}

export function createSelectionContextProfile<TPayload>(config: {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly selectionSignal?: string;
  readonly types: Readonly<Record<string, TPayload>>;
  readonly fallback?: TPayload | null;
}): DynamicProfileDef<TPayload> {
  const signalKey = config.selectionSignal ?? 'selectionType';
  const rules: DynamicContentRule<TPayload>[] = Object.entries(config.types).map(
    ([selType, payload]) => ({
      id: `selection:${selType}`,
      label: selType,
      when: { signal: signalKey, equals: selType },
      payload,
    })
  );
  return {
    id: config.id,
    label: config.label,
    description: config.description,
    rules,
    fallback: config.fallback ?? null,
  };
}

export const globalDynamicSignals = new DynamicSignalStore();
export const globalDynamicProfileRegistry = new DynamicProfileRegistry();
