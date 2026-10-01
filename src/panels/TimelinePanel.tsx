import React from 'react';

export default function TimelinePanel() {
  return (
    <div className="w-full h-full flex flex-col p-4 bg-white dark:bg-[#121212] overflow-auto">
      <div className="text-xs font-semibold mb-4 text-neutral-800 dark:text-neutral-200">Animation Timeline</div>
      <div className="flex-1 flex items-center justify-center border border-dashed border-neutral-300 dark:border-neutral-700 rounded-md">
        <span className="text-xs text-neutral-500">Timeline track data</span>
      </div>
    </div>
  );
}
