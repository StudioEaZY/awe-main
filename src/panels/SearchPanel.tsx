import React from 'react';
import { Search } from 'lucide-react';

export default function SearchPanel() {
  return (
    <div className="w-full h-full p-4 bg-white dark:bg-[#121212] overflow-auto">
      <div className="text-xs font-semibold mb-2 text-neutral-800 dark:text-neutral-200">Global Search</div>
      <div className="relative mb-4">
        <input 
          type="text" 
          placeholder="Search files..." 
          className="w-full text-xs p-1.5 pl-7 border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 rounded"
        />
        <Search size={12} className="absolute left-2 top-2 text-neutral-500" />
      </div>
      <div className="text-[10px] text-neutral-500">No results found.</div>
    </div>
  );
}
