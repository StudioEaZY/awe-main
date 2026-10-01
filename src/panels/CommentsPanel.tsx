import React from 'react';

export default function CommentsPanel() {
  return (
    <div className="w-full h-full p-4 bg-white dark:bg-[#121212] overflow-auto">
      <div className="text-xs font-semibold mb-4 text-neutral-800 dark:text-neutral-200">Review Comments</div>
      
      <div className="bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded p-2 mb-2">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400">@alexdesign</span>
          <span className="text-[9px] text-neutral-500">2h ago</span>
        </div>
        <p className="text-[11px] text-neutral-700 dark:text-neutral-300">
          Can we increase the contrast on the dark theme toolbar?
        </p>
      </div>

      <div className="bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded p-2 mb-2">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">@eazy4d</span>
          <span className="text-[9px] text-neutral-500">1h ago</span>
        </div>
        <p className="text-[11px] text-neutral-700 dark:text-neutral-300">
          Resolved. Added #181818 background to the active state.
        </p>
      </div>
    </div>
  );
}
