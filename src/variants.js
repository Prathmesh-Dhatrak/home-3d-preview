// =========================================================================
// PERMANENT VARIANT REGISTRY (Family View-Only 3D Preview)
// Each variant uses a readable color slug + unique random code (e.g.,
// "alabaster-greige-charcoal-k7m4") instead of v1/v2 numbering, so every
// shared URL is self-describing, collision-proof, and permanent.
//
// Add a new variant:
//   node publish-variant.mjs --preset milkCreamHazelnut
// Update an existing variant in-place:
//   node publish-variant.mjs --update alabaster-greige-charcoal-k7m4 --preset greigeAlabasterCharcoal
// =========================================================================
export const DEFAULT_VARIANT = 'alabaster-greige-charcoal-k7m4';

export const VARIANTS = {
  'alabaster-greige-charcoal-k7m4': {
    id: 'alabaster-greige-charcoal-k7m4',
    title: 'Alabaster, Greige & Charcoal',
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
