import { useState, useCallback } from 'react';
import { LogMessage, SceneElement } from '../../types';

interface UseConsoleCommandsOptions {
  onAddElement: (type: SceneElement['type']) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  layouts: { id: string; name: string }[];
  onSelectLayout: (id: string) => void;
}

export function useConsoleCommands({
  onAddElement,
  setTheme,
  layouts,
  onSelectLayout,
}: UseConsoleCommandsOptions) {
  const [logs, setLogs] = useState<LogMessage[]>([]);

  const log = useCallback((text: string, type: LogMessage['type'] = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [
      ...prev,
      {
        id: `log-${Date.now()}-${Math.random()}`,
        timestamp,
        text,
        type,
      },
    ]);
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  const handleExecuteCommand = useCallback(
    (cmd: string) => {
      log(cmd, 'input');
      const clean = cmd.trim();

      if (clean.startsWith('/add ')) {
        const type = clean.substring(5).toLowerCase();
        if (type === 'rect' || type === 'rectangle') {
          onAddElement('rectangle');
        } else if (type === 'circle') {
          onAddElement('circle');
        } else if (type === 'text') {
          onAddElement('text');
        } else {
          log(`Unknown layer type: "${type}". Try rect, circle, or text.`, 'error');
        }
      } else if (clean.startsWith('/tool ')) {
        const toolMsg = clean.substring(6).trim();
        log(`Sub-tool configuration updated: ${toolMsg}`, 'success');
      } else if (clean === '/clear') {
        clearLogs();
      } else if (clean === '/theme light') {
        setTheme('light');
        log('Switched to premium Light theme.', 'success');
      } else if (clean === '/theme dark') {
        setTheme('dark');
        log('Switched to immersive dark theme.', 'success');
      } else if (clean.startsWith('/layout ')) {
        const name = clean.substring(8).trim();
        const match = layouts.find((l) => l.name.toLowerCase().includes(name.toLowerCase()));
        if (match) {
          onSelectLayout(match.id);
        } else {
          log(`Workspace layout "${name}" not found in registries.`, 'error');
        }
      } else if (clean === '/help') {
        log('Workspace console operations list:', 'info');
        log('  /add rect           - Insert a rectangle to artboard', 'info');
        log('  /add circle         - Insert an ellipse orb', 'info');
        log('  /add text           - Insert active typography label', 'info');
        log('  /theme light|dark   - Change rendering visual styles', 'info');
        log('  /layout <query>     - Swap viewport template', 'info');
        log('  /clear              - Clear this output terminal stream', 'info');
      } else {
        log(`Action command "${clean}" not recognized. Write /help to print command keys.`, 'warn');
      }
    },
    [log, onAddElement, clearLogs, setTheme, layouts, onSelectLayout]
  );

  return {
    logs,
    log,
    clearLogs,
    handleExecuteCommand,
  };
}
