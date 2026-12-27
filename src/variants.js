// =========================================================================
// PERMANENT IMMUTABLE VARIANT REGISTRY (Family View-Only 3D Preview)
// Each variant ID (v1, v2, v3, ...) is permanent so previously shared links
// always show the exact color palette they were created for.
// Add new variants via: node publish-variant.mjs --id v2 --preset <key> --title "..."
// =========================================================================
export const DEFAULT_VARIANT = 'v1';

export const VARIANTS = {
  v1: {
    id: 'v1',
    title: 'Option 1 • Alabaster, Greige & Charcoal',
    subtitle: 'Vertical Two-Bay Design',
    defaultPlotA: true,
    paint: {
      ffLeft: '#f2f0eb',
      ffRight: '#cfc9be',
      gfLeft: '#f2f0eb',
      gfRight: '#cfc9be',
      porch: '#f2f0eb',
      balcony: '#4a4e54',
      parapet: '#4a4e54',
      trim: '#ffffff',
      plinth: '#5a5e64',
      compound: '#dcd7ce',
      metal: '#1f2226',
      accent: '#c9a648',
      weathered: false,
    },
  },
};
