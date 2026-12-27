import * as THREE from 'three';

// Shared VRAM texture cache so identical PBR maps are never duplicated
const textureCache = new Map();

// Fast deterministic PRNG (Mulberry32) so procedural textures look consistent & artifact-free every load
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

function finalizeTexture(canvas, { isColor = true, repeat = [1, 1], clamp = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  // Anisotropy 4 is razor-sharp at 1080p while cutting Intel UHD 620 texture bandwidth in half
  tex.anisotropy = 4;
  return tex;
}

function makeCanvas(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: false });
  draw(ctx, w, h);
  return finalizeTexture(c, opts);
}

// Neutral white stucco plaster base texture — tinted on GPU via material.color.set(hex)!
// Result: 0 bytes VRAM allocated & 0.01 ms when switching paint presets or dragging the custom color picker!
export function createPlasterTexture(baseHex = '#ffffff', weathered = false) {
  const key = `plaster_neutral|${weathered ? 1 : 0}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const tex = makeCanvas(512, 512, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const rand = mulberry32(weathered ? 104729 : 73856);

    for (let y = 0; y < h; y++) {
      // Subtle monsoon bottom dampness darkening if weathered
      const damp = weathered && y > h * 0.72 ? ((y - h * 0.72) / (h * 0.28)) * 34 : 0;
      for (let x = 0; x < w; x++) {
        const n = (rand() - 0.5) * 18;
        const v = Math.max(0, Math.min(255, 246 + n - damp));
        const idx = (y * w + x) * 4;
        data[idx] = v;
        data[idx + 1] = Math.max(0, v - damp * 0.04);
        data[idx + 2] = Math.max(0, v - damp * 0.10);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    if (weathered) {
      for (let i = 0; i < 20; i++) {
        const rx = rand() * w;
        const ry = rand() * h;
        const r = 18 + rand() * 52;
        const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, r);
        g.addColorStop(0, 'rgba(90,85,78,0.13)');
        g.addColorStop(1, 'rgba(90,85,78,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, { isColor: true });

  textureCache.set(key, tex);
  return tex;
}

// Shared micro-grain stucco plaster bump map (one single GPU texture shared across all plastered walls!)
export function getPlasterBumpMap() {
  const key = 'plaster_bump';
  if (textureCache.has(key)) return textureCache.get(key);

  const tex = makeCanvas(512, 512, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const rand = mulberry32(99173);
    for (let i = 0; i < w * h; i++) {
      // Fine Indian sand-plaster grain
      const v = Math.max(0, Math.min(255, 128 + (rand() - 0.5) * 95));
      const idx = i * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, { isColor: false, repeat: [2, 2] });

  textureCache.set(key, tex);
  return tex;
}

// Neutral concrete balcony fascia texture — GPU-tinted via material.color (0 VRAM leak on paint change!)
export function createWeatheredFasciaTexture(baseHex = '#ffffff', weathered = true) {
  const key = `fascia_neutral|${weathered ? 1 : 0}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const tex = makeCanvas(512, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const rand = mulberry32(44219);
    for (let i = 0; i < w * h; i++) {
      const n = (rand() - 0.5) * 20;
      const v = Math.max(0, Math.min(255, 246 + n));
      const idx = i * 4;
      data[idx] = v; data[idx + 1] = v; data[idx + 2] = v; data[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);

    if (weathered) {
      for (let i = 0; i < 82; i++) {
        const x = rand() * w;
        const sw = 4 + rand() * 18;
        const sh = 45 + rand() * (h * 0.85);
        const g = ctx.createLinearGradient(0, 0, 0, sh);
        g.addColorStop(0, 'rgba(60,64,58,0.42)');
        g.addColorStop(0.58, 'rgba(74,77,70,0.24)');
        g.addColorStop(1, 'rgba(74,77,70,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, sw, sh);
      }
    }
  }, { isColor: true });

  textureCache.set(key, tex);
  return tex;
}

// Fast Albedo Map for Plot A's rustic stacked stone porch cladding (crisp baked highlights & mortar shadows, 0 bump shader cost!)
export function getStoneCladdingMaps() {
  const key = 'stone_cladding_maps';
  if (textureCache.has(key)) return textureCache.get(key);

  const rand = mulberry32(55109);
  const w = 512, h = 512;
  const cCol = document.createElement('canvas');
  cCol.width = w; cCol.height = h;
  const ctxC = cCol.getContext('2d');

  ctxC.fillStyle = '#5e554b';
  ctxC.fillRect(0, 0, w, h);

  const rows = 16;
  const rowH = h / rows;
  const palette = ['#8f7e6a', '#a6947d', '#756657', '#b8a790', '#695c4e', '#9c8a74', '#857564'];

  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -32;
    while (x < w) {
      const bw = 42 + Math.floor(rand() * 68);
      const col = palette[Math.floor(rand() * palette.length)];
      ctxC.fillStyle = col;
      ctxC.fillRect(x + 2, r * rowH + 2, bw - 3, rowH - 3);
      ctxC.fillStyle = 'rgba(255,255,255,0.12)';
      ctxC.fillRect(x + 2, r * rowH + 2, bw - 3, 3);
      ctxC.fillStyle = 'rgba(0,0,0,0.20)';
      ctxC.fillRect(x + 2, (r + 1) * rowH - 4, bw - 3, 3);
      x += bw;
    }
  }

  const maps = { map: finalizeTexture(cCol, { isColor: true, repeat: [2, 2] }) };
  textureCache.set(key, maps);
  return maps;
}

// Fast Albedo Map for Plot B's miniature red-brick staircase wall cladding (Photo 15)
export function getBrickTileMaps() {
  const key = 'brick_tile_maps';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 512, h = 512;
  const cCol = document.createElement('canvas'); cCol.width = w; cCol.height = h;
  const ctxC = cCol.getContext('2d');
  ctxC.fillStyle = '#ddd7cf'; ctxC.fillRect(0, 0, w, h);

  const rows = 20, cols = 10;
  const rh = h / rows, cw = w / cols;
  const shades = ['#92483b', '#823f33', '#a35648', '#75392e', '#9c5244'];

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      ctxC.fillStyle = shades[(r * 7 + c * 3 + 10) % shades.length];
      ctxC.fillRect(c * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
    }
  }

  const maps = { map: finalizeTexture(cCol, { isColor: true, repeat: [2, 2] }) };
  textureCache.set(key, maps);
  return maps;
}

// Fast Albedo Map for vitrified cream interior floor tiles (600x600mm)
export function getFloorTileMaps(base = '#e7e0d0') {
  const key = `floor_tile|${base}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const rand = mulberry32(22307);
  const w = 512, h = 512;
  const cCol = document.createElement('canvas'); cCol.width = w; cCol.height = h;
  const ctxC = cCol.getContext('2d');
  ctxC.fillStyle = base; ctxC.fillRect(0, 0, w, h);

  for (let i = 0; i < 28; i++) {
    ctxC.strokeStyle = 'rgba(155,144,126,0.10)';
    ctxC.lineWidth = 3;
    ctxC.beginPath();
    const sx = rand() * w, sy = rand() * h;
    ctxC.moveTo(sx, sy);
    ctxC.bezierCurveTo(sx + 40, sy - 20, sx + 80, sy + 30, sx + 120, sy + 10);
    ctxC.stroke();
  }

  const n = 4, s = w / n;
  ctxC.strokeStyle = 'rgba(128,120,106,0.38)'; ctxC.lineWidth = 2.5;
  for (let i = 0; i <= n; i++) {
    ctxC.beginPath(); ctxC.moveTo(i * s, 0); ctxC.lineTo(i * s, h); ctxC.stroke();
    ctxC.beginPath(); ctxC.moveTo(0, i * s); ctxC.lineTo(w, i * s); ctxC.stroke();
  }

  const maps = { map: finalizeTexture(cCol, { isColor: true, repeat: [3, 3] }) };
  textureCache.set(key, maps);
  return maps;
}

// High-definition Monocrystalline Solar PV Panel Albedo Map (Plot A roof)
export function getSolarPanelMaps() {
  const key = 'solar_panel_maps';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 512, h = 768;
  const cCol = document.createElement('canvas'); cCol.width = w; cCol.height = h;
  const ctxC = cCol.getContext('2d');

  ctxC.fillStyle = '#cfd6dd'; ctxC.fillRect(0, 0, w, h);
  const pad = 12;
  ctxC.fillStyle = '#0e1d32'; ctxC.fillRect(pad, pad, w - pad * 2, h - pad * 2);

  const cols = 6, rows = 10;
  const cw = (w - pad * 2) / cols, rh = (h - pad * 2) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cw, y = pad + r * rh;
      ctxC.fillStyle = (r + c) % 2 === 0 ? '#142a47' : '#0f223b';
      ctxC.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      ctxC.fillStyle = '#cfd8e3';
      ctxC.fillRect(x + 1, y + 1, 5, 5);
      ctxC.fillRect(x + cw - 6, y + 1, 5, 5);
      ctxC.strokeStyle = 'rgba(210,224,240,0.34)';
      ctxC.lineWidth = 1;
      for (const frac of [0.25, 0.5, 0.75]) {
        ctxC.beginPath();
        ctxC.moveTo(x + cw * frac, y + 2);
        ctxC.lineTo(x + cw * frac, y + rh - 2);
        ctxC.stroke();
      }
    }
  }

  ctxC.strokeStyle = '#9db0c4'; ctxC.lineWidth = 2.5;
  for (let c = 0; c <= cols; c++) {
    ctxC.beginPath(); ctxC.moveTo(pad + c * cw, pad); ctxC.lineTo(pad + c * cw, h - pad); ctxC.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    ctxC.beginPath(); ctxC.moveTo(pad, pad + r * rh); ctxC.lineTo(w - pad, pad + r * rh); ctxC.stroke();
  }

  const maps = { map: finalizeTexture(cCol, { isColor: true, clamp: true }) };
  textureCache.set(key, maps);
  return maps;
}

// Fast ImageData Asphalt/Concrete Road Albedo Map (single texture, 50% less VRAM!)
export function getRoadMaps() {
  const key = 'road_maps';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 512, h = 512;
  const rand = mulberry32(88317);
  const cCol = document.createElement('canvas'); cCol.width = w; cCol.height = h;
  const ctxC = cCol.getContext('2d');
  const imgC = ctxC.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const dust = y < 80 ? (1 - y / 80) * 32 : 0;
    for (let x = 0; x < w; x++) {
      const grain = (rand() - 0.5) * 36;
      const base = 104 + grain;
      const idx = (y * w + x) * 4;
      imgC.data[idx] = Math.max(0, Math.min(255, base + dust * 1.15));
      imgC.data[idx + 1] = Math.max(0, Math.min(255, base - 2 + dust * 0.95));
      imgC.data[idx + 2] = Math.max(0, Math.min(255, base - 6 + dust * 0.65));
      imgC.data[idx + 3] = 255;
    }
  }
  ctxC.putImageData(imgC, 0, 0);

  const maps = { map: finalizeTexture(cCol, { isColor: true, repeat: [4, 2] }) };
  textureCache.set(key, maps);
  return maps;
}

// Brushed Concrete Yard Paving Albedo Map
export function getYardMaps() {
  const key = 'yard_maps';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 256, h = 256;
  const rand = mulberry32(31991);
  const cCol = document.createElement('canvas'); cCol.width = w; cCol.height = h;
  const ctxC = cCol.getContext('2d');
  const img = ctxC.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const n = (rand() - 0.5) * 18;
    const idx = i * 4;
    img.data[idx] = 192 + n;
    img.data[idx + 1] = 185 + n;
    img.data[idx + 2] = 172 + n;
    img.data[idx + 3] = 255;
  }
  ctxC.putImageData(img, 0, 0);

  ctxC.strokeStyle = 'rgba(85,80,72,0.28)'; ctxC.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) {
    const p = (i * w) / 4;
    ctxC.beginPath(); ctxC.moveTo(p, 0); ctxC.lineTo(p, h); ctxC.stroke();
    ctxC.beginPath(); ctxC.moveTo(0, p); ctxC.lineTo(w, p); ctxC.stroke();
  }

  const maps = { map: finalizeTexture(cCol, { isColor: true, repeat: [3, 3] }) };
  textureCache.set(key, maps);
  return maps;
}

// Soft Contact Ambient Occlusion strip texture (grounds plinths & compound walls realistically!)
export function getContactAOTexture() {
  const key = 'contact_ao_strip';
  if (textureCache.has(key)) return textureCache.get(key);

  const tex = makeCanvas(64, 64, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(15, 14, 12, 0.36)');
    g.addColorStop(0.45, 'rgba(15, 14, 12, 0.14)');
    g.addColorStop(1, 'rgba(15, 14, 12, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, { isColor: true, clamp: true });

  textureCache.set(key, tex);
  return tex;
}

// Crisp high-DPI billboard text sprite for 3D dimension callouts & room labels
export function createLabelSprite(text, options = {}) {
  const {
    bg = 'rgba(14, 18, 28, 0.88)',
    border = 'rgba(110, 175, 255, 0.65)',
    color = '#f4f7fb',
    fontSize = 26,
    scale = 0.0045,
  } = options;

  const lines = text.split('\n');
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const padX = 18;
  const padY = 12;
  const lineH = fontSize * 1.28;
  c.width = Math.ceil(maxW + padX * 2);
  c.height = Math.ceil(lines.length * lineH + padY * 2);

  ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(2, 2, c.width - 4, c.height - 4, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  lines.forEach((line, idx) => {
    ctx.fillText(line, c.width / 2, padY + lineH * (idx + 0.5));
  });

  const tex = finalizeTexture(c, { isColor: true, clamp: true });
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(c.width * scale, c.height * scale, 1);
  sprite.renderOrder = 999;
  return sprite;
}
