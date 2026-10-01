import React from 'react';

export default function StateInspectorPanel() {
  return (
    <div className="w-full h-full p-4 overflow-auto bg-white dark:bg-[#121212]">
      <div className="text-xs font-semibold mb-2 text-neutral-800 dark:text-neutral-200">State Inspector</div>
      <pre className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 bg-neutral-100 dark:bg-neutral-900 p-2 rounded">
{`{
  "user": {
    "signedIn": true,
    "role": "admin"
  },
  "flags": {
    "beta": false
  }
}`}
      </pre>
    </div>
  );
}
