import {
  Pipette,
  Pen,
  Pencil,
  Crop,
  Eraser,
  Scissors,
  Ruler,
  Shapes,
  Palette,
  PaintBucket,
  Image as LucideImage,
  Brush,
} from 'lucide-react';
import { setIconOverride } from '../toolkit-extended/iconRegistry';

let registered = false;

/**
 * registerDemoIcons
 * Registers graphic, illustration, and raster/vector tool icons in the Demos layer.
 * Keeps Toolkit Extended clean and 100% domain-neutral.
 */
export function registerDemoIcons(): void {
  if (registered) return;
  registered = true;

  setIconOverride('pipette', Pipette);
  setIconOverride('colorpicker', Pipette);
  setIconOverride('pen', Pen);
  setIconOverride('pencil', Pencil);
  setIconOverride('crop', Crop);
  setIconOverride('eraser', Eraser);
  setIconOverride('scissors', Scissors);
  setIconOverride('knife', Scissors);
  setIconOverride('ruler', Ruler);
  setIconOverride('measure', Ruler);
  setIconOverride('shapes', Shapes);
  setIconOverride('shape', Shapes);
  setIconOverride('palette', Palette);
  setIconOverride('paintbucket', PaintBucket);
  setIconOverride('fill', PaintBucket);
  setIconOverride('artboard', LucideImage);
  setIconOverride('brush', Brush);
}
