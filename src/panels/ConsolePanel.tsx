import React, { useState, useRef, useEffect } from 'react';
import { LogMessage } from '../types';
import { Terminal, CornerDownLeft, Trash2, HelpCircle } from 'lucide-react';

interface ConsolePanelProps {
  logs: LogMessage[];
  onClearLogs: () => void;
  onExecuteCommand: (cmd: string) => void;
}

export default function ConsolePanel({ logs, onClearLogs, onExecuteCommand }: ConsolePanelProps) {
  const [command, setCommand] = useState('');
  const logEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to lowest log item
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;

    onExecuteCommand(command.trim());
    setCommand('');
  };

  const getLogColorClass = (type: LogMessage['type']) => {
    switch (type) {
      case 'success':
        return 'text-emerald-600 dark:text-emerald-400 font-medium';
      case 'warn':
        return 'text-amber-600 dark:text-amber-400 font-medium';
      case 'error':
        return 'text-rose-600 dark:text-rose-400 font-semibold';
      case 'input':
        return 'text-sky-600 dark:text-sky-400 font-mono';
      default:
        return 'text-neutral-600 dark:text-neutral-400';
    }
  };

  return (
    <div className="flex flex-col h-full w-full select-none text-xs font-mono bg-neutral-900 text-neutral-300">
      {/* Console Subheader bar */}
      <div className="flex items-center justify-between p-2 shrink-0 border-b border-neutral-800 bg-[#161616] text-[10px] text-neutral-500 font-bold uppercase">
        <div className="flex items-center gap-1.5">
          <Terminal size={12} className="text-sky-500" />
          <span>System Output Logs & Console</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onClearLogs}
            title="Clear Logs"
            className="p-1 rounded hover:bg-neutral-800 text-neutral-500 hover:text-neutral-200 transition-colors cursor-pointer"
          >
            <Trash2 size={11} />
          </button>
        </div>
      </div>

      {/* Output list window */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5 scrollbar-thin scrollbar-thumb-neutral-800 scrollbar-track-transparent">
        {logs.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-neutral-500 opacity-60 text-center select-none py-10">
            <Terminal size={20} className="mb-1" />
            <span className="text-[10px]">Console stream empty. Run moves or enter a CLI action.</span>
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="leading-relaxed flex items-start gap-1 p-0.5 rounded hover:bg-neutral-800/20">
              <span className="text-neutral-600 dark:text-[#555] shrink-0">
                [{log.timestamp}]
              </span>
              {log.type === 'input' && <span className="text-sky-500 shrink-0">&gt;</span>}
              <span className={`break-words whitespace-pre-wrap ${getLogColorClass(log.type)}`}>
                {log.text}
              </span>
            </div>
          ))
        )}
        <div ref={logEndRef} />
      </div>

      {/* Terminal Input Form */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-1.5 p-2 bg-[#161616] border-t border-neutral-800 shrink-0"
      >
        <span className="text-sky-500 font-bold ml-1 shrink-0">&gt;</span>
        <input
          type="text"
          placeholder="Type console command here... (try '/help' to list operations)"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          className="flex-1 bg-transparent border-none outline-none font-mono text-xs text-neutral-100 placeholder:text-neutral-600 p-0.5"
          autoComplete="off"
        />
        <button
          type="submit"
          disabled={!command.trim()}
          className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200 cursor-pointer disabled:opacity-30 disabled:hover:bg-neutral-800 shrink-0"
        >
          <CornerDownLeft size={11} />
        </button>
      </form>
    </div>
  );
}
