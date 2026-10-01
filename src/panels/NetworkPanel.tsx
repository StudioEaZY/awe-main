import React from 'react';

export default function NetworkPanel() {
  return (
    <div className="w-full h-full p-2 bg-neutral-50 dark:bg-[#121212] overflow-auto">
      <div className="text-xs font-semibold px-2 mb-2 text-neutral-800 dark:text-neutral-200">Network Requests</div>
      <table className="w-full text-[10px] text-left">
        <thead className="bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
          <tr>
            <th className="p-1">Name</th>
            <th className="p-1">Status</th>
            <th className="p-1">Time</th>
          </tr>
        </thead>
        <tbody className="text-neutral-800 dark:text-neutral-300">
          <tr className="border-b border-neutral-200 dark:border-neutral-800">
            <td className="p-1">/api/v1/users</td>
            <td className="p-1 text-emerald-500">200</td>
            <td className="p-1">45ms</td>
          </tr>
          <tr>
            <td className="p-1">/api/v1/config</td>
            <td className="p-1 text-emerald-500">200</td>
            <td className="p-1">12ms</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
