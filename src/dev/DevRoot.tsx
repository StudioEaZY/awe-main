import React, { useState, useEffect } from 'react';
import DevPill from './DevPill';
import DevHubModal, { DevTab } from './DevHubModal';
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

    const handleKeyDown = (e: KeyboardEvent) => {
      // Alt + Shift + M: Dev Menu Hub
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'm') {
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
  }, [enabled, isOpen]);

  if (!enabled) return null;

  return (
    <>
      <TouchSimulatorOverlay />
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
