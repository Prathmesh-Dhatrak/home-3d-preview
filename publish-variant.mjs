// Iterative Variant Publisher for family-preview/
// Automatically generates readable, collision-proof slug + random-ID routes
// (e.g., "milk-cream-hazelnut-9x2p") — NO v1/v2 version numbering!
//
// Usage examples:
//   Create a new unique variant from a studio preset:
//     node publish-variant.mjs --preset milkCreamHazelnut
//   Create a new unique variant from a copied studio URL (preset OR custom colors):
//     node publish-variant.mjs --from-url "http://127.0.0.1:4173/?p=creamBeigeEspresso&a=1"
//   Update an existing variant in-place (for small tweaks without creating a duplicate link):
//     node publish-variant.mjs --update alabaster-greige-charcoal-k7m4 --preset greigeAlabasterCharcoal

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const studioDimsPath = path.resolve(__dirname, '../3d-model/src/dimensions.js');
const variantsPath = path.resolve(__dirname, 'src/variants.js');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith('--')) {
      const name = k.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) args[name] = true;
      else { args[name] = next; i++; }
    }
  }
  return args;
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function cleanHex(v, fb) {
  if (!v) return fb;
  const s = String(v).trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(s) ? '#' + s.toLowerCase() : fb;
}

function slugify(text) {
  return String(text || 'home-variant')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'home-variant';
}

// Generate an unambiguous 4-char lowercase alphanumeric suffix (avoids 0/o, 1/l/i confusion)
function randomCode(len = 4) {
  const alphabet = '23456789abcdefghjkmnpqrstuvwxyz';
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function generateUniqueId(baseSlug, existingVariants) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = `${baseSlug}-${randomCode(4)}`;
    if (!existingVariants[candidate]) return candidate;
  }
  return `${baseSlug}-${randomCode(6)}`;
}

const args = parseArgs(process.argv.slice(2));
const { PAINT_PRESETS } = await import(pathToFileURL(studioDimsPath).href);
const { VARIANTS, DEFAULT_VARIANT } = await import(pathToFileURL(variantsPath).href);

let presetKey = args.preset;
let defaultPlotA = args.plotA !== 'false';
let customOverrides = null;

if (args['from-url']) {
  const u = new URL(args['from-url']);
  const p = u.searchParams.get('p');
  if (p && PAINT_PRESETS[p]) presetKey = p;
  if (u.searchParams.has('a')) defaultPlotA = u.searchParams.get('a') === '1';
  if (p === 'custom') customOverrides = u.searchParams;
}

const basePreset = PAINT_PRESETS[presetKey] || PAINT_PRESETS.greigeAlabasterCharcoal;
if (!basePreset) {
  console.error(`Error: Unknown preset "${presetKey}"`);
  process.exit(1);
}

const paint = {
  ffLeft: basePreset.ffLeft,
  ffRight: basePreset.ffRight,
  gfLeft: basePreset.gfLeft,
  gfRight: basePreset.gfRight,
  porch: basePreset.porch,
  balcony: basePreset.balcony,
  parapet: basePreset.parapet,
  trim: basePreset.trim,
  plinth: basePreset.plinth,
  compound: basePreset.compound,
  metal: basePreset.metal,
  accent: basePreset.accent || '#c9a648',
  weathered: Boolean(basePreset.weathered),
};

if (customOverrides) {
  paint.weathered = false;
  paint.ffLeft = cleanHex(customOverrides.get('fl'), paint.ffLeft);
  paint.ffRight = cleanHex(customOverrides.get('fr'), paint.ffLeft);
  paint.gfLeft = cleanHex(customOverrides.get('gl'), paint.ffLeft);
  paint.gfRight = cleanHex(customOverrides.get('gr'), paint.ffRight);
  paint.porch = cleanHex(customOverrides.get('pr'), paint.gfLeft);
  paint.balcony = cleanHex(customOverrides.get('bal'), paint.balcony);
  paint.parapet = cleanHex(customOverrides.get('par'), paint.balcony);
  paint.trim = cleanHex(customOverrides.get('tr'), paint.trim);
  paint.plinth = cleanHex(customOverrides.get('pl'), paint.plinth);
  paint.compound = cleanHex(customOverrides.get('cmp'), paint.gfRight);
  paint.metal = cleanHex(customOverrides.get('mt'), paint.metal);
}

const title = args.title || basePreset.name;

// Determine final route ID:
//  - If --update <id> is given: update that existing variant cleanly in-place
//  - Otherwise: auto-generate a guaranteed-unique "<color-slug>-<4char>" ID!
let id;
if (args.update) {
  id = String(args.update).trim();
  if (!VARIANTS[id]) {
    console.error(`Error: Cannot --update "${id}" because it does not exist in src/variants.js.`);
    process.exit(1);
  }
} else if (args.id) {
  id = slugify(args.id);
  if (VARIANTS[id]) {
    id = generateUniqueId(id, VARIANTS);
  }
} else {
  id = generateUniqueId(slugify(args.slug || title), VARIANTS);
}

const nextVariants = {
  ...VARIANTS,
  [id]: {
    id,
    title,
    defaultPlotA,
    paint,
  },
};

const variantsSrc = `// =========================================================================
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
export const DEFAULT_VARIANT = ${JSON.stringify(DEFAULT_VARIANT || id)};

export const VARIANTS = ${JSON.stringify(nextVariants, null, 2)};
`;
fs.writeFileSync(variantsPath, variantsSrc, 'utf8');

const dir = path.join(__dirname, id);
fs.mkdirSync(dir, { recursive: true });
const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="theme-color" content="#3b93e0" />
  <title>${escapeHtml(title)} • 3D Home Preview</title>
  <meta property="og:title" content="${escapeHtml(title)} • 3D Home Preview" />
  <meta property="og:description" content="Interactive 3D view of our house exterior — swipe to rotate, pinch to zoom." />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%230ea5e9'/><path d='M6 16L16 7l10 9v10H6z' fill='%23fff'/></svg>" />
  <script>window.VARIANT_ID = ${JSON.stringify(id)};</script>
  <script type="importmap">
    {
      "imports": {
        "three": "../vendor/three/three.module.min.js",
        "three/addons/": "../vendor/three/addons/"
      }
    }
  </script>
  <link rel="stylesheet" href="../src/style.css" />
</head>
<body>
  <div id="canvas-container"></div>

  <div id="top-badge">
    <span id="variant-title">${escapeHtml(title)}</span>
  </div>

  <div id="bottom-bar">
    <button id="btn-plot-a" class="toggle-pill ${defaultPlotA ? 'on' : ''}" type="button" aria-pressed="${defaultPlotA}">
      <span class="dot"></span>
      <span>Neighbor House: <b id="plot-a-state">${defaultPlotA ? 'Shown' : 'Hidden'}</b></span>
    </button>
    <div id="touch-hint">Swipe to rotate • Pinch to zoom</div>
  </div>

  <div id="loader">Loading 3D View…</div>

  <script type="module" src="../src/viewer.js"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');

console.log(`${args.update ? 'Updated' : 'Published'} variant "${id}" -> /${id}/ (${title})`);
