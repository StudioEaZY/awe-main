import { useCallback, useMemo, useRef, useState } from 'react';
import { SceneElement } from '../../types';
import { HistoryStreamAdapter } from '../../toolkit-extended';
import { DEFAULT_ELEMENTS } from './constants';

export function useCanvasState(
  onLog: (text: string, type?: 'info' | 'success' | 'warn' | 'error' | 'input') => void,
  onDocumentChange?: () => void
) {
  const [elements, setElementsState] = useState<SceneElement[]>(DEFAULT_ELEMENTS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const elementsRef = useRef<SceneElement[]>(DEFAULT_ELEMENTS);
  elementsRef.current = elements;

  const docPastRef = useRef<SceneElement[][]>([]);
  const docFutureRef = useRef<SceneElement[][]>([]);
  const onDocChangeRef = useRef(onDocumentChange);
  onDocChangeRef.current = onDocumentChange;

  const commitElements = useCallback((next: SceneElement[]) => {
    docPastRef.current.push(elementsRef.current);
    if (docPastRef.current.length > 100) docPastRef.current.shift();
    docFutureRef.current = [];
    elementsRef.current = next;
    setElementsState(next);
    onDocChangeRef.current?.();
  }, []);

  const setElements = useCallback(
    (nextOrUpdater: React.SetStateAction<SceneElement[]>) => {
      const next =
        typeof nextOrUpdater === 'function'
          ? (nextOrUpdater as (prev: SceneElement[]) => SceneElement[])(elementsRef.current)
          : nextOrUpdater;
      commitElements(next);
    },
    [commitElements]
  );

  const documentHistoryAdapter = useMemo<HistoryStreamAdapter>(
    () => ({
      canUndo: () => docPastRef.current.length > 0,
      canRedo: () => docFutureRef.current.length > 0,
      undo: () => {
        const prev = docPastRef.current.pop();
        if (!prev) return;
        docFutureRef.current.push(elementsRef.current);
        elementsRef.current = prev;
        setElementsState(prev);
      },
      redo: () => {
        const next = docFutureRef.current.pop();
        if (!next) return;
        docPastRef.current.push(elementsRef.current);
        elementsRef.current = next;
        setElementsState(next);
      },
    }),
    []
  );

  const handleSelectElement = (id: string | null) => {
    setSelectedId(id);
    if (id) {
      const el = elementsRef.current.find((e) => e.id === id);
      if (el) onLog(`Layer selected: "${el.name}" [Type: ${el.type.toUpperCase()}]`, 'info');
    }
  };

  const handleUpdateElement = (id: string, updates: Partial<SceneElement>) => {
    commitElements(elementsRef.current.map((el) => (el.id === id ? { ...el, ...updates } : el)));
  };

  const handleAddElement = (type: SceneElement['type']) => {
    const count = elementsRef.current.filter((e) => e.type === type).length + 1;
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
    commitElements([newEl, ...elementsRef.current]);
    setSelectedId(newEl.id);
    onLog(`Inserted canvas layer: "${newEl.name}"`, 'success');
  };

  const handleDeleteElement = (id: string) => {
    const match = elementsRef.current.find((e) => e.id === id);
    if (match) {
      commitElements(elementsRef.current.filter((el) => el.id !== id));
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
    documentHistoryAdapter,
    handleSelectElement,
    handleUpdateElement,
    handleAddElement,
    handleDeleteElement,
    handleOpenFile,
  };
}
