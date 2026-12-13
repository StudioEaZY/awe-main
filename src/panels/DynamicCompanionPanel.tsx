import React, { useEffect, useState } from 'react';
import {
  DynamicSignalMap,
  evaluateDynamicProfile,
  globalDynamicProfileRegistry,
  globalDynamicSignals,
} from '../../packages/awe-core/src/registries/DynamicContentEngine';
import { usePanelContext } from '../toolkit/WorkspaceContext';
import type { DynamicCompanionPayload } from '../demos/demo3-eazy/dynamicProfiles';

export default function DynamicCompanionPanel() {
  const panelCtx = usePanelContext();
  const panel = panelCtx?.panel;
  const [signals, setSignals] = useState<DynamicSignalMap>(() => globalDynamicSignals.getSignals());
  const [, setRegTick] = useState(0);
  const [lastClicked, setLastClicked] = useState<string | null>(null);

  useEffect(() => {
    const u1 = globalDynamicSignals.subscribe((next) => setSignals(next));
    const u2 = globalDynamicProfileRegistry.subscribe(() => setRegTick((t) => t + 1));
    return () => {
      u1();
      u2();
    };
  }, []);

  const profileId = (panel?.state?.dynamicProfileId as string | undefined) || 'demo.subtool-companion';
  const profile = globalDynamicProfileRegistry.get<DynamicCompanionPayload>(profileId);
  const isHorizontal = panel?.state?.orientation === 'row';

  if (!profile) {
    return (
      <div className="w-full h-full flex items-center justify-center p-3 text-[11px] text-neutral-500">
        Right-click to choose a Dynamic Profile.
      </div>
    );
  }

  const result = evaluateDynamicProfile(profile, signals);

  if (result.isEmpty || !result.payload) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center gap-1 text-neutral-500 bg-neutral-50 dark:bg-[#141414]">
        <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
          {profile.label}
        </span>
        <span className="text-[10px] text-neutral-400">
          Idle — waiting for matching tool, modifier (`Ctrl`/`Shift`), or selection signal.
        </span>
      </div>
    );
  }

  return (
    <div
      className={`w-full h-full flex ${
        isHorizontal ? 'flex-row items-center px-2.5 gap-2' : 'flex-col p-2.5 gap-2'
      } bg-white dark:bg-[#171717] text-neutral-800 dark:text-neutral-200 overflow-auto`}
    >
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="text-[10px] uppercase tracking-wider font-semibold text-sky-600 dark:text-sky-400">
          {result.payload.heading}
        </span>
        {result.matchedLabel && (
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
            {result.matchedLabel}
          </span>
        )}
      </div>

      <div className={`flex ${isHorizontal ? 'flex-row items-center gap-1.5' : 'flex-col gap-1.5'}`}>
        {result.payload.actions.map((act) => {
          const isActive =
            (act.activeWhenSignal && signals[act.activeWhenSignal.key] === act.activeWhenSignal.equals) ||
            lastClicked === act.id;
          return (
            <button
              key={act.id}
              type="button"
              onClick={() => {
                setLastClicked(act.id);
                globalDynamicSignals.setSignal('activeSubTool', act.id);
              }}
              className={`px-2.5 py-1.5 rounded text-xs font-medium text-left transition-colors cursor-pointer border ${
                isActive
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-600 dark:text-sky-300'
                  : 'bg-neutral-100 dark:bg-neutral-800/80 border-neutral-200 dark:border-neutral-700 hover:border-sky-400'
              }`}
            >
              {act.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
