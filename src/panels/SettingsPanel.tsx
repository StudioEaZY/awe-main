import React from 'react';
import { useDemoApp } from '../DemoAppContext';

export default function SettingsPanel() {
  const { theme } = useDemoApp();
  
  return (
    <div className="w-full h-full p-4 bg-neutral-50 dark:bg-[#121212] overflow-auto">
      <div className="text-xs font-semibold mb-4 text-neutral-800 dark:text-neutral-200">Workspace Settings</div>
      
      <div className="flex flex-col gap-3">
        <div>
          <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">Theme</label>
          <div className="flex items-center gap-2 text-xs text-neutral-800 dark:text-neutral-200">
            <input type="radio" checked={theme === 'light'} readOnly /> Light
            <input type="radio" checked={theme === 'dark'} readOnly className="ml-2" /> Dark
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">Grid Snap</label>
          <div className="flex items-center gap-2 text-xs text-neutral-800 dark:text-neutral-200">
            <input type="checkbox" defaultChecked /> Enable Grid Snapping (8px)
          </div>
        </div>
      </div>
    </div>
  );
}
