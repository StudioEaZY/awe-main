/**
 * docData.ts - Modular Aggregator & Public Documentation API
 * 
 * Implements Separation of Concerns (SoC) by delegating domain pages to:
 * - /src/dev/docs/types.ts                 (Shared Interfaces)
 * - /src/dev/docs/pages/coreArchitecture.ts      (Core Engine, Invariants & Runtime Systems)
 * - /src/dev/docs/pages/panelSpecifications.ts   (Panels, Primitives, Tabs & Grips)
 * - /src/dev/docs/pages/spatialAndZoning.ts      (Docking, Resizing, Popouts & Zoning)
 * - /src/dev/docs/pages/stateAndPersistence.ts   (Persistence, Storage & Language)
 */

import { DocPage, DocCategory } from './types';
import { CORE_ARCHITECTURE_PAGES } from './pages/coreArchitecture';
import { PANEL_SPECIFICATIONS_PAGES } from './pages/panelSpecifications';
import { SPATIAL_AND_ZONING_PAGES } from './pages/spatialAndZoning';
import { STATE_AND_PERSISTENCE_PAGES } from './pages/stateAndPersistence';

export type { DocPage, DocCategory };

/**
 * Aggregated master list of all documentation pages across domain slices.
 */
export const DOC_PAGES: readonly DocPage[] = [
  ...CORE_ARCHITECTURE_PAGES,
  ...PANEL_SPECIFICATIONS_PAGES,
  ...SPATIAL_AND_ZONING_PAGES,
  ...STATE_AND_PERSISTENCE_PAGES,
];

/**
 * Look up a specific documentation page by unique ID or slug.
 */
export function getDocPageById(idOrSlug: string): DocPage | undefined {
  return DOC_PAGES.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
}

/**
 * Retrieve all documentation pages within a specific category.
 */
export function getDocPagesByCategory(category: DocCategory): readonly DocPage[] {
  return DOC_PAGES.filter((p) => p.category === category);
}
