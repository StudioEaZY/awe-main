import React, { createContext, useContext, useState, useEffect } from 'react';
import { SceneElement, LogMessage } from './types';

export interface DemoAppContextValue {
  elements: SceneElement[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateElement: (id: string, updates: Partial<SceneElement>) => void;
  onAddElement: (type: 'rectangle' | 'circle' | 'text' | 'triangle') => void;
  onDeleteElement: (id: string) => void;
  theme: 'light' | 'dark';
  
  panelsCount: number;
  layoutsCount: number;
  onReorderElements: (elements: SceneElement[]) => void;
  
  onOpenFile: (name: string, content: string) => void;
  
  logs: LogMessage[];
  onClearLogs: () => void;
  onExecuteCommand: (cmd: string) => void;
  
  handleUpdatePanel: (id: string, updates: any) => void;
  onOpenPanelCreator?: () => void;
}

export const DemoAppContext = createContext<DemoAppContextValue | null>(null);

export function useDemoApp() {
  const ctx = useContext(DemoAppContext);
  if (!ctx) throw new Error('Missing DemoAppContext');
  return ctx;
}
