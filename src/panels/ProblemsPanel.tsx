import React from 'react';
import { AlertCircle, AlertTriangle } from 'lucide-react';

export default function ProblemsPanel() {
  return (
    <div className="w-full h-full p-2 bg-neutral-50 dark:bg-[#121212] overflow-auto">
      <div className="text-xs font-semibold px-2 mb-2 text-neutral-800 dark:text-neutral-200">Problems</div>
      <div className="flex flex-col gap-1">
        <div className="flex items-start gap-2 p-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded">
          <AlertCircle size={14} className="text-red-500 mt-0.5 shrink-0" />
          <div className="text-[11px] text-neutral-700 dark:text-neutral-300">
            <span className="font-medium mr-1">WorkspaceContext.tsx</span>
            Cannot find module 'types' or its corresponding type declarations.
          </div>
        </div>
        <div className="flex items-start gap-2 p-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded">
          <AlertTriangle size={14} className="text-yellow-500 mt-0.5 shrink-0" />
          <div className="text-[11px] text-neutral-700 dark:text-neutral-300">
            <span className="font-medium mr-1">App.tsx</span>
            'selectedId' is assigned a value but never used.
          </div>
        </div>
      </div>
    </div>
  );
}
