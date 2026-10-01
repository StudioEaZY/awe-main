import { useState, useCallback } from 'react';
import { SceneElement, LogMessage } from '../../types';
import { DEFAULT_ELEMENTS } from './constants';

interface UseCanvasStateOptions {
  onLog: (text: string, type?: LogMessage['type']) => void;
}

export function useCanvasState({ onLog }: UseCanvasStateOptions) {
  const [elements, setElements] = useState<SceneElement[]>(DEFAULT_ELEMENTS);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleSelectElement = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) {
      const el = elements.find((e) => e.id === id);
      if (el) onLog(`Layer selected: "${el.name}" [Type: ${el.type.toUpperCase()}]`, 'info');
    }
  }, [elements, onLog]);

  const handleUpdateElement = useCallback((id: string, updates: Partial<SceneElement>) => {
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...updates } : el)));
  }, []);

  const handleAddElement = useCallback((type: SceneElement['type']) => {
    setElements((prev) => {
      const count = prev.filter((e) => e.type === type).length + 1;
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
      setSelectedId(newEl.id);
      onLog(`Inserted canvas layer: "${newEl.name}"`, 'success');
      return [newEl, ...prev];
    });
  }, [onLog]);

  const handleDeleteElement = useCallback((id: string) => {
    setElements((prev) => {
      const match = prev.find((e) => e.id === id);
      if (match) {
        onLog(`Deleted canvas layer: "${match.name}"`, 'warn');
        return prev.filter((el) => el.id !== id);
      }
      return prev;
    });
    setSelectedId((current) => (current === id ? null : current));
  }, [onLog]);

  const handleOpenFile = useCallback((name: string, content: string) => {
    onLog(`File decoded: "${name}"`, 'success');
    onLog(content, 'info');
  }, [onLog]);

  return {
    elements,
    setElements,
    selectedId,
    setSelectedId,
    handleSelectElement,
    handleUpdateElement,
    handleAddElement,
    handleDeleteElement,
    handleOpenFile,
  };
}
