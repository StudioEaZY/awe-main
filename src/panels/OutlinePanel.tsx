import React from 'react';
import { ChevronRight } from 'lucide-react';

export default function OutlinePanel() {
  return (
    <div className="w-full h-full p-2 bg-neutral-50 dark:bg-[#121212] overflow-auto">
      <div className="text-xs font-semibold px-2 mb-2 text-neutral-800 dark:text-neutral-200">Document Outline</div>
      <div className="flex flex-col gap-1 text-[11px] text-neutral-700 dark:text-neutral-300">
        <div className="flex items-center gap-1 hover:bg-neutral-200 dark:hover:bg-neutral-800 p-1 rounded cursor-pointer">
          <ChevronRight size={12} /> RootComponent
        </div>
        <div className="flex items-center gap-1 pl-4 hover:bg-neutral-200 dark:hover:bg-neutral-800 p-1 rounded cursor-pointer text-sky-600 dark:text-sky-400">
          <ChevronRight size={12} /> HeaderRenderer
        </div>
        <div className="flex items-center gap-1 pl-4 hover:bg-neutral-200 dark:hover:bg-neutral-800 p-1 rounded cursor-pointer">
          <ChevronRight size={12} /> ContentBody
        </div>
      </div>
    </div>
  );
}
