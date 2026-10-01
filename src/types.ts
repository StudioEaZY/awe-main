// Import shared generic layout structures from our separated open-source layout toolkit
import { Panel as ToolkitPanel, Layout as ToolkitLayout, FloatingPosition, ZoneType } from './toolkit/types';

export type { FloatingPosition, ZoneType };
export type Panel = ToolkitPanel;
export type Layout = ToolkitLayout;

export interface SceneElement {
  id: string;
  name: string;
  type: 'rectangle' | 'circle' | 'text' | 'triangle';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  opacity: number;
  text?: string;
  rotation?: number;
}

export interface LogMessage {
  id: string;
  timestamp: string;
  text: string;
  type: 'info' | 'success' | 'warn' | 'error' | 'input';
}
