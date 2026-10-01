import { useState, useCallback } from 'react';
import { LogMessage } from '../../types';

export function useConsoleCommands() {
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

  const handleExecuteCommand = (cmd: string) => {
    log(cmd, 'input');
    const clean = cmd.trim();

    if (clean === '/clear') {
      setLogs([]);
    } else {
      log(`Action command "${clean}" not recognized.`, 'warn');
    }
  };

  return {
    logs,
    log,
    handleExecuteCommand,
    clearLogs: () => setLogs([]),
  };
}
