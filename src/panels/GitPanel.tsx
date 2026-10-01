import React from 'react';
import { GitCommit, GitPullRequest } from 'lucide-react';

export default function GitPanel() {
  return (
    <div className="w-full h-full p-4 overflow-y-auto bg-white dark:bg-[#121212]">
      <div className="text-xs font-semibold mb-4 text-neutral-800 dark:text-neutral-200">Source Control</div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
          <GitCommit size={14} />
          <span>Added layout persistence</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
          <GitPullRequest size={14} />
          <span>Merge branch 'feature-ui'</span>
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-800">
        <input type="text" placeholder="Commit message..." className="w-full text-xs p-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded" />
      </div>
    </div>
  );
}
