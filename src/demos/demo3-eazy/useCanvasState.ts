import { useState } from 'react';
import { SceneElement } from '../../types';
import { DEFAULT_ELEMENTS } from './constants';

export function useCanvasState(onLog: (text: string, type?: 'info' | 'success' | 'warn' | 'error' | 'input') => void) {
  const [elements, setElements] = useState<SceneElement[]>(DEFAULT_ELEMENTS);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleSelectElement = (id: string | null) => {
    setSelectedId(id);
    if (id) {
      const el = elements.find((e) => e.id === id);
      if (el) onLog(`Layer selected: "${el.name}" [Type: ${el.type.toUpperCase()}]`, 'info');
    }
  };

  const handleUpdateElement = (id: string, updates: Partial<SceneElement>) => {
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...updates } : el)));
  };

  const handleAddElement = (type: SceneElement['type']) => {
    const count = elements.filter((e) => e.type === type).length + 1;
    const newEl: SceneElement = {
      id: `${type}-${Date.now()}`,
      name: `New ${type.charAt(0).toUpperCase() + type.slice(1)} Layer ${count}`,
      type,
      x: 100 + Math.random() * 200,
      y: 100 + Math.random() * 150,
      width: type === 'text' ? 220 : 100,
      height: type === 'text' ? 40 : 100,
      color: type === 'text' ? '#333333' : '#a1a1aa',
      opacity: 1,
      rotation: 0,
      text: type === 'text' ? 'New typography layer' : undefined,
    };
    setElements((prev) => [newEl, ...prev]);
    setSelectedId(newEl.id);
    onLog(`Inserted canvas layer: "${newEl.name}"`, 'success');
  };

  const handleDeleteElement = (id: string) => {
    const match = elements.find((e) => e.id === id);
    if (match) {
      setElements((prev) => prev.filter((el) => el.id !== id));
      if (selectedId === id) setSelectedId(null);
      onLog(`Deleted canvas layer: "${match.name}"`, 'warn');
    }
  };

  const handleOpenFile = (name: string, content: string) => {
    onLog(`File decoded: "${name}"`, 'success');
    onLog(content, 'info');
  };

  return {
    elements,
    setElements,
    selectedId,
    handleSelectElement,
    handleUpdateElement,
    handleAddElement,
    handleDeleteElement,
    handleOpenFile,
  };
}
