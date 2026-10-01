import React from 'react';
import { globalHeaderRegistry } from '../../../headers/HeaderRegistry';
import { System3TabFirstHeader } from './System3TabFirstHeader';

// Register System 3's tab-first header in the global HeaderRegistry
if (!globalHeaderRegistry.has('tab-first')) {
  globalHeaderRegistry.register({
    id: 'tab-first',
    name: 'Tab-First Stacking Strip',
    description: 'System 3 header variant where tab strip acts as primary header and controls live on the tab strip.',
    hasTitlebar: false,
    hasSubheader: false,
    hasHeader: true,
    controlHost: 'header',
    render: (props: any) => React.createElement(System3TabFirstHeader, props),
  });
}

export * from './System3TabFirstHeader';
