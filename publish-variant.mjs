// Iterative Variant Publisher for family-preview/
// Usage examples:
//   node publish-variant.mjs --id v2 --preset milkCreamHazelnut --title "Option 2 • Milk Cream & Hazelnut"
//   node publish-variant.mjs --id v3 --from-url "http://127.0.0.1:4173/?p=creamBeigeEspresso&a=1" --title "Option 3 • Cream & Espresso"
//
// Guarantees:
//  - Never overwrites an existing variant ID unless --force is passed (old links stay permanent!)
//  - Generates static /<id>/index.html (works cleanly on GitHub Pages, Cloudflare Pages, Vercel, Netlify!)
//  - Updates src/variants.js cleanly so /#<id> and /?v=<id> also work.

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

const args = parseArgs(process.argv.slice(2));
const id = String(args.id || '').trim();
if (!/^[a-z0-9][a-z0-9-_]{0,31}$/i.test(id)) {
  console.error('Error: Provide a valid --id (e.g., --id v2)');
  process.exit(1);
}

const { PAINT_PRESETS } = await import(pathToFileURL(studioDimsPath).href);
const { VARIANTS, DEFAULT_VARIANT } = await import(pathToFileURL(variantsPath).href);

if (VARIANTS[id] && !args.force) {
  console.error(`Error: Variant "${id}" already exists! Pick a new ID (e.g., v${Object.keys(VARIANTS).length + 1}) so previous links remain permanent, or pass --force.`);
  process.exit(1);
}

let presetKey = args.preset;
let defaultPlotA = args.plotA !== 'false';
let customOverrides = null;

if (args['from-url']) {
  const u = new URL(args['from-url']);
  const p = u.searchParams.get('p');
  if (p && PAINT_PRESETS[p]) presetKey = p;
  if (u.searchParams.has('a')) defaultPlotA = u.searchParams.get('a') === '1';
  if (p === 'custom') {
    customOverrides = u.searchParams;
  }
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

const title = args.title || `${id.toUpperCase()} • ${basePreset.name}`;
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
// PERMANENT IMMUTABLE VARIANT REGISTRY (Family View-Only 3D Preview)
// Each variant ID (v1, v2, v3, ...) is permanent so previously shared links
// always show the exact color palette they were created for.
// Add new variants via: node publish-variant.mjs --id v2 --preset <key> --title "..."
// =========================================================================
export const DEFAULT_VARIANT = ${JSON.stringify(DEFAULT_VARIANT)};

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
  <meta property="og:title" content="${escapeHtml(title)} (3D Home Preview)" />
  <meta property="og:description" content="Interactive 3D preview of our house exterior — swipe to rotate, pinch to zoom." />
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

console.log(`Published permanent variant "${id}" -> /${id}/ (${title})`);
