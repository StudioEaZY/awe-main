export type DocCategory =
  | 'Core Architecture'
  | 'Panel Specifications'
  | 'Spatial & Zoning'
  | 'State & Persistence';

export interface DocPage {
  id: string;
  slug: string;
  title: string;
  category: DocCategory;
  description: string;
  content: string;
}
