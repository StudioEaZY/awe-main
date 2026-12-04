import React, { useState, useEffect } from 'react';
import DevPill from './DevPill';
import DevHubModal, { DevTab } from './DevHubModal';
import VisualizerDebugHud from './VisualizerDebugHud';
import {
  copyTextToClipboard,
  formatVisualizerDebugMarkdown,
  visualizerTelemetryStore,
} from './visualizerTelemetry';
import { TouchSimulatorOverlay } from '../toolkit-extended/labs';

interface DevRootProps {
  activeDemo: string;
  onSwitchDemo: (demoId: string) => void;
  enabled?: boolean;
}

export default function DevRoot({ activeDemo, onSwitchDemo, enabled = true }: DevRootProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DevTab>('shortcuts');

  useEffect(() => {
    if (!enabled) return;
    visualizerTelemetryStore.init();

    const handleKeyDown = (e: KeyboardEvent) => {
      // F8: Freeze & Copy Visualizer Debug Snapshot (works mid-drag!)
      if (e.key === 'F8') {
        e.preventDefault();
        const snap = visualizerTelemetryStore.captureSnapshot();
        if (snap) {
          const md = formatVisualizerDebugMarkdown(snap.frame, { activeDemo });
          void copyTextToClipboard(md).then((ok) => {
            visualizerTelemetryStore.showToast(
              ok
                ? `✓ Copied Visualizer Snapshot (${snap.label})`
                : `Captured ${snap.label} (open Viz Debug to copy)`
            );
          });
        } else {
          visualizerTelemetryStore.showToast('No visualizer frame captured yet — drag a panel first');
        }
      }
      // Alt + Shift + V: Visualizer DevTools
      else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        setActiveTab('visualizer');
        setIsOpen(true);
      }
      // Alt + Shift + M: Dev Menu Hub
      else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setActiveTab('shortcuts');
        setIsOpen((prev) => !prev);
      }
      // Alt + Shift + D: Demo Switcher
      else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setActiveTab('demos');
        setIsOpen(true);
      }
      // Alt + Shift + H: Developer Docs
      else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setActiveTab('docs');
        setIsOpen(true);
      }
      // Escape: Dismiss
      else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, isOpen, activeDemo]);

  if (!enabled) return null;

  return (
    <>
      <TouchSimulatorOverlay />
      <VisualizerDebugHud />
      <DevPill
        onOpenMenu={() => {
          setActiveTab('shortcuts');
          setIsOpen(true);
        }}
        onOpenDocs={() => {
          setActiveTab('docs');
          setIsOpen(true);
        }}
      />

      <DevHubModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        activeDemo={activeDemo}
        onSwitchDemo={onSwitchDemo}
        initialTab={activeTab}
      />
    </>
  );
}
