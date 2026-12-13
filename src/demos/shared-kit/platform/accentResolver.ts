/**
 * @file accentResolver.ts
 * @description Toolkit Extended dynamic accent color resolver and CSS variable injector.
 * 
 * Maps open-token accent colors (presets, custom hex, rgb, or CSS vars) to standardized
 * CSS Custom Properties applied to the workspace DOM hierarchy:
 * - `--awe-accent`: Primary accent color (focus rings, active indicator, highlights)
 * - `--awe-accent-hover`: Hover state color
 * - `--awe-accent-muted`: 15% opacity tint for subtle active backgrounds
 * - `--awe-accent-border`: Border highlight color for active panels/tabs
 * - `--awe-accent-glow`: Subtle box-shadow glow
 */

import { useState, useEffect } from 'react';
import { AccentColor, globalPlatformRegistry, PlatformConfig, PlatformType } from '../../../toolkit/platform';

export interface AccentColorPalette {
  primary: string;
  hover: string;
  muted: string;
  border: string;
  glow: string;
}

export const PRESET_ACCENT_PALETTES: Record<string, AccentColorPalette> = {
  sky: {
    primary: '#0284c7', // Sky 600
    hover: '#0369a1',   // Sky 700
    muted: 'rgba(2, 132, 199, 0.12)',
    border: 'rgba(2, 132, 199, 0.45)',
    glow: 'rgba(2, 132, 199, 0.25)',
  },
  blue: {
    primary: '#2563eb', // Blue 600
    hover: '#1d4ed8',   // Blue 700
    muted: 'rgba(37, 99, 235, 0.12)',
    border: 'rgba(37, 99, 235, 0.45)',
    glow: 'rgba(37, 99, 235, 0.25)',
  },
  indigo: {
    primary: '#4f46e5', // Indigo 600
    hover: '#4338ca',   // Indigo 700
    muted: 'rgba(79, 70, 229, 0.12)',
    border: 'rgba(79, 70, 229, 0.45)',
    glow: 'rgba(79, 70, 229, 0.25)',
  },
  purple: {
    primary: '#9333ea', // Purple 600
    hover: '#7e22ce',   // Purple 700
    muted: 'rgba(147, 51, 234, 0.12)',
    border: 'rgba(147, 51, 234, 0.45)',
    glow: 'rgba(147, 51, 234, 0.25)',
  },
  pink: {
    primary: '#db2777', // Pink 600
    hover: '#be185d',   // Pink 700
    muted: 'rgba(219, 39, 119, 0.12)',
    border: 'rgba(219, 39, 119, 0.45)',
    glow: 'rgba(219, 39, 119, 0.25)',
  },
  emerald: {
    primary: '#059669', // Emerald 600
    hover: '#047857',   // Emerald 700
    muted: 'rgba(5, 150, 105, 0.12)',
    border: 'rgba(5, 150, 105, 0.45)',
    glow: 'rgba(5, 150, 105, 0.25)',
  },
  amber: {
    primary: '#d97706', // Amber 600
    hover: '#b45309',   // Amber 700
    muted: 'rgba(217, 119, 6, 0.12)',
    border: 'rgba(217, 119, 6, 0.45)',
    glow: 'rgba(217, 119, 6, 0.25)',
  },
  rose: {
    primary: '#e11d48', // Rose 600
    hover: '#be123c',   // Rose 700
    muted: 'rgba(225, 29, 72, 0.12)',
    border: 'rgba(225, 29, 72, 0.45)',
    glow: 'rgba(225, 29, 72, 0.25)',
  },
  slate: {
    primary: '#64748b', // Slate 500
    hover: '#475569',   // Slate 600
    muted: 'rgba(100, 116, 139, 0.15)',
    border: 'rgba(100, 116, 139, 0.40)',
    glow: 'rgba(100, 116, 139, 0.20)',
  },
  system: {
    primary: 'var(--system-accent-color, #0284c7)',
    hover: 'var(--system-accent-color-hover, #0369a1)',
    muted: 'var(--system-accent-color-muted, rgba(2, 132, 199, 0.12))',
    border: 'var(--system-accent-color-border, rgba(2, 132, 199, 0.45))',
    glow: 'var(--system-accent-color-glow, rgba(2, 132, 199, 0.25))',
  },
};

/**
 * Resolves any AccentColor token (preset, hex code, rgb, or custom string) into a structured palette.
 */
export function resolveAccentPalette(accent: AccentColor): AccentColorPalette {
  if (PRESET_ACCENT_PALETTES[accent]) {
    return PRESET_ACCENT_PALETTES[accent];
  }

  // Handle Hex / Custom Colors dynamically
  if (typeof accent === 'string' && (accent.startsWith('#') || accent.startsWith('rgb') || accent.startsWith('hsl'))) {
    return {
      primary: accent,
      hover: accent,
      muted: `${accent}22`,
      border: `${accent}66`,
      glow: `${accent}40`,
    };
  }

  if (typeof accent === 'string' && accent.startsWith('var(')) {
    return {
      primary: accent,
      hover: accent,
      muted: accent,
      border: accent,
      glow: accent,
    };
  }

  // Fallback to sky
  return PRESET_ACCENT_PALETTES.sky;
}

/**
 * Converts a resolved accent palette into a CSS properties dictionary for React style attributes.
 */
export function getAccentCssVars(accent: AccentColor): Record<string, string> {
  const palette = resolveAccentPalette(accent);
  return {
    '--awe-accent': palette.primary,
    '--awe-accent-hover': palette.hover,
    '--awe-accent-muted': palette.muted,
    '--awe-accent-border': palette.border,
    '--awe-accent-glow': palette.glow,
  };
}

/**
 * React hook that observes the active accent color from PlatformRegistry and returns
 * the active token, resolved palette, and CSS variable dictionary.
 */
export function useAccentTheme() {
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(() => globalPlatformRegistry.getConfig());

  useEffect(() => {
    return globalPlatformRegistry.subscribe((config: PlatformConfig) => {
      setPlatformConfig(config);
    });
  }, []);

  const accentColor = platformConfig.accentColor;
  const palette = resolveAccentPalette(accentColor);
  const cssVars = getAccentCssVars(accentColor);

  return {
    accentColor,
    palette,
    cssVars,
    setAccentColor: (color: AccentColor | null) => globalPlatformRegistry.setAccentColor(color),
  };
}
