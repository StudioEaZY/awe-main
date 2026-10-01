import React from 'react';

export default function AssetsPanel() {
  return (
    <div className="w-full h-full p-4 overflow-y-auto bg-neutral-50 dark:bg-[#121212]">
      <div className="text-xs font-semibold mb-4 text-neutral-800 dark:text-neutral-200">Asset Library</div>
      <div className="grid grid-cols-2 gap-2">
        <div className="aspect-square bg-neutral-200 dark:bg-neutral-800 rounded flex items-center justify-center text-xs text-neutral-500">Image 1</div>
        <div className="aspect-square bg-neutral-200 dark:bg-neutral-800 rounded flex items-center justify-center text-xs text-neutral-500">Sprite A</div>
        <div className="aspect-square bg-neutral-200 dark:bg-neutral-800 rounded flex items-center justify-center text-xs text-neutral-500">Logo</div>
      </div>
    </div>
  );
}
