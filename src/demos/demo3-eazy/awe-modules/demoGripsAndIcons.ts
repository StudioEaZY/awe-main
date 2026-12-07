import React from 'react';
import { defineAweModule } from '../../../toolkit-extended/modules';

/**
 * Canonical Demo 3 `awe-modules` extension demonstrating how any app extends
 * Toolkit Extended (grips, icons, shapes, collapse visuals) without forking engine files.
 */
export const demo3BaseExtension = defineAweModule({
  id: 'demo3.extensions.base',
  grips: [
    {
      id: 'demo3-diamond-bar',
      name: 'Diamond Line Grip',
      description: 'Reference custom grip contributed via awe-modules/',
      render: ({ orientation }) =>
        React.createElement('span', {
          className:
            orientation === 'vertical'
              ? 'w-1 h-4 rounded-sm bg-sky-400/70 inline-block'
              : 'h-1 w-4 rounded-sm bg-sky-400/70 inline-block',
        }),
    },
  ],
});

export default demo3BaseExtension;
