export type DevTab = 'shortcuts' | 'demos' | 'visualizer' | 'docs' | 'storage';

export interface DevHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeDemo: string;
  onSwitchDemo: (demoId: string) => void;
  initialTab?: DevTab;
}

export interface ShortcutItem {
  id: string;
  name: string;
  category: 'global' | 'systems' | 'gestures';
  shortcut: string;
  action: string;
  description: string;
}

export interface StorageItem {
  key: string;
  value: string;
  size: number;
}
