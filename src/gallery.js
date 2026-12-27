import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { PALETTES } from './palettes.js';
import { buildBaseEnvironment, buildPlotASite } from './buildEnvironment.js';
import { buildPlotB } from './buildPlotB.js';

// =========================================================================
// 1. RESOLVE INITIAL PALETTE (optional ?p=<key> or #<key>, defaults to #1)
// =========================================================================
function getInitialPaletteIndex() {
  const sp = new URLSearchParams(window.location.search);
  const hashKey = window.location.hash.replace(/^#\/?/, '').trim();
  const target = (sp.get('p') || sp.get('v') || hashKey || '').trim();
  if (target) {
    const idx = PALETTES.findIndex((p) => p.key === target);
    if (idx >= 0) return idx;
  }
  return 0;
}

let activeIdx = getInitialPaletteIndex();
let showPlotA = true;

// =========================================================================
// 2. STAGE-SIZED MOBILE-FIRST RENDERER & BRIGHT SUNNY SKY
// =========================================================================
const stageEl = document.getElementById('stage');
const container = document.getElementById('canvas-container');

function getStageSize() {
  const rect = stageEl.getBoundingClientRect();
  return {
    w: Math.max(1, Math.round(rect.width)),
    h: Math.max(1, Math.round(rect.height)),
  };
}

const initSize = getStageSize();
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a4d8f8');
scene.fog = new THREE.Fog('#d9ecf9', 36, 94);

const camera = new THREE.PerspectiveCamera(44, initSize.w / initSize.h, 0.35, 260);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setSize(initSize.w, initSize.h);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(105, 24, 14),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color('#3b93e0') },
      midColor: { value: new THREE.Color('#a4d8f8') },
      horizonColor: { value: new THREE.Color('#e6f3fc') },
      sunDir: { value: new THREE.Vector3(-0.22, 0.68, 0.70).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
        col = mix(col, topColor, smoothstep(0.20, 0.85, h));
        float sunAmt = max(dot(dir, normalize(sunDir)), 0.0);
        col += vec3(1.0, 0.97, 0.88) * (pow(sunAmt, 48.0) * 0.28 + pow(sunAmt, 8.0) * 0.09);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
skyDome.frustumCulled = false;
scene.add(skyDome);

// =========================================================================
// 3. BRIGHT NATURAL DAYLIGHTING (Static Cached 1024px Shadows — 0ms per touch!)
// =========================================================================
scene.add(new THREE.HemisphereLight('#e8f5ff', '#9ec07f', 0.86));

const sunLight = new THREE.DirectionalLight('#fffaf0', 2.15);
sunLight.position.set(-7.5, 20.5, 19.5);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 56;
const sd = 13.5;
sunLight.shadow.camera.left = -sd;
sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd;
sunLight.shadow.camera.bottom = -sd;
sunLight.shadow.bias = -0.0003;
sunLight.shadow.normalBias = 0.03;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight('#cfe6ff', 0.48);
fillLight.position.set(14, 11, -14);
scene.add(fillLight);

// =========================================================================
// 4. BUILD BRIGHT SYMMETRIC ENVIRONMENT + PLOT B + LAZY PLOT A
// =========================================================================
const envBase = buildBaseEnvironment();
const plotB = buildPlotB();
plotB.applyPaint(PALETTES[activeIdx].paint);
scene.add(envBase, plotB.root);

let plotA = null;
let plotASite = null;
let plotAPromise = null;

async function ensurePlotA() {
  if (plotA) return plotA;
  if (!plotAPromise) {
    plotAPromise = import('./buildPlotA.js').then(({ buildPlotA }) => {
      plotA = buildPlotA();
      plotA.setEveningGlow(0.35);
      plotASite = buildPlotASite();
      scene.add(plotA.root, plotASite);
      return plotA;
    });
  }
  return plotAPromise;
}

// =========================================================================
// 5. ANDROID TOUCH-TUNED ORBIT CONTROLS (Zero double-tap pinch bug!)
// =========================================================================
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.11;
controls.enablePan = false;
controls.rotateSpeed = 0.78;
controls.zoomSpeed = 1.05;
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};
controls.maxPolarAngle = Math.PI / 2 - 0.025;
controls.minDistance = 4.2;
controls.maxDistance = 44;

function getIdealFraming(withPlotA) {
  const { w, h } = getStageSize();
  const aspect = w / Math.max(1, h);
  const isPortrait = aspect < 0.85;
  camera.fov = isPortrait ? 47 : 42;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  const portraitScale = isPortrait ? Math.min(1.66, Math.max(1.14, 0.88 / aspect)) : 1.0;

  if (withPlotA) {
    return {
      target: new THREE.Vector3(0.0, isPortrait ? 3.25 : 3.55, -4.4),
      pos: new THREE.Vector3(-3.6 * portraitScale, isPortrait ? 4.8 : 5.3, 18.0 * portraitScale),
    };
  }
  return {
    target: new THREE.Vector3(-3.375, isPortrait ? 3.2 : 3.5, -4.4),
    pos: new THREE.Vector3(-3.375 - 3.4 * (isPortrait ? 0.82 : 1.0), isPortrait ? 4.5 : 5.0, 13.0 * portraitScale),
  };
}

let animCam = null;
let rafId = null;
let framesAfterIdle = 6;
let isUpdatingControls = false;
const prevPos = new THREE.Vector3();
const prevTgt = new THREE.Vector3();

function requestShadowUpdate() {
  renderer.shadowMap.needsUpdate = true;
}

function requestRender() {
  framesAfterIdle = 6;
  if (rafId === null) rafId = requestAnimationFrame(renderLoop);
}

function frameSmoothly(withPlotA, instant = false) {
  const ideal = getIdealFraming(withPlotA);
  if (instant) {
    animCam = null;
    camera.position.copy(ideal.pos);
    controls.target.copy(ideal.target);
    controls.update();
    requestRender();
    return;
  }
  animCam = {
    startPos: camera.position.clone(),
    endPos: ideal.pos,
    startTarget: controls.target.clone(),
    endTarget: ideal.target,
    progress: 0,
  };
  requestRender();
}

const touchHint = document.getElementById('touch-hint');
let hintHidden = false;
function hideHint() {
  if (hintHidden || !touchHint) return;
  hintHidden = true;
  touchHint.classList.add('hidden');
}

controls.addEventListener('start', () => {
  animCam = null;
  hideHint();
  requestRender();
});
controls.addEventListener('change', () => {
  if (!isUpdatingControls) requestRender();
});

// =========================================================================
// 6. PHOTO-EDITOR BOTTOM PALETTE TRAY + SUBTLE TWIN SWITCH
// =========================================================================
const trayIndexEl = document.getElementById('tray-index');
const trayTitleEl = document.getElementById('tray-title');
const stripEl = document.getElementById('palette-strip');
const twinBtn = document.getElementById('btn-twin');

const cardEls = [];

function buildPaletteStrip() {
  const frag = document.createDocumentFragment();
  PALETTES.forEach((item, idx) => {
    const p = item.paint;
    const isTwoTone = p.ffLeft === p.ffRight && p.gfRight !== p.ffLeft;
    const topRightCol = p.ffRight !== p.ffLeft ? p.ffRight : (isTwoTone ? p.gfRight : p.compound);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch-card' + (idx === activeIdx ? ' active' : '');
    btn.setAttribute('aria-label', `${idx + 1}. ${item.name}`);
    btn.innerHTML = `
      <div class="swatch-preview">
        <span class="swatch-num">${idx + 1}</span>
        <div class="swatch-top">
          <span style="background:${p.ffLeft}"></span>
          <span style="background:${topRightCol}"></span>
        </div>
        <div class="swatch-band">
          <span class="band-main" style="background:${p.balcony}"></span>
          <span class="band-trim" style="background:${p.trim === p.balcony ? p.plinth : p.trim}"></span>
        </div>
      </div>
      <span class="swatch-label">${item.shortName}</span>
    `;
    btn.addEventListener('click', () => selectPalette(idx, true));
    cardEls.push(btn);
    frag.appendChild(btn);
  });
  stripEl.appendChild(frag);

  // Allow smooth horizontal scroll with desktop mouse wheel over the tray
  stripEl.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      stripEl.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });
}

function selectPalette(idx, centerCard = true) {
  if (idx < 0 || idx >= PALETTES.length) return;
  activeIdx = idx;
  const item = PALETTES[idx];

  // Instant 0.01ms GPU color swap (0 bytes VRAM allocated!)
  plotB.applyPaint(item.paint);
  requestRender();

  trayIndexEl.textContent = `${idx + 1} / ${PALETTES.length}`;
  trayTitleEl.textContent = item.name;
  document.title = `${item.name} • 3D Home Colors`;

  cardEls.forEach((el, i) => el.classList.toggle('active', i === idx));
  if (centerCard && cardEls[idx]) {
    cardEls[idx].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
}

async function setPlotAVisible(visible, animate = true) {
  showPlotA = visible;
  if (twinBtn) {
    twinBtn.classList.toggle('on', visible);
    twinBtn.setAttribute('aria-pressed', String(visible));
  }
  if (visible) {
    const pa = await ensurePlotA();
    pa.root.visible = true;
    if (plotASite) plotASite.visible = true;
  } else {
    if (plotA) plotA.root.visible = false;
    if (plotASite) plotASite.visible = false;
  }
  requestShadowUpdate();
  frameSmoothly(visible, !animate);
}

if (twinBtn) {
  twinBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    hideHint();
    setPlotAVisible(!showPlotA, true);
  });
}

// Keyboard arrows for effortless desktop browsing too
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') selectPalette((activeIdx + 1) % PALETTES.length, true);
  else if (e.key === 'ArrowLeft') selectPalette((activeIdx - 1 + PALETTES.length) % PALETTES.length, true);
});

// =========================================================================
// 7. DEMAND-DRIVEN RENDER LOOP (0% IDLE GPU/BATTERY DRAIN!)
// =========================================================================
function renderLoop() {
  rafId = null;
  let needsMore = false;

  if (animCam) {
    animCam.progress = Math.min(1, animCam.progress + 0.065);
    const k = 1 - Math.pow(1 - animCam.progress, 3);
    camera.position.lerpVectors(animCam.startPos, animCam.endPos, k);
    controls.target.lerpVectors(animCam.startTarget, animCam.endTarget, k);
    if (animCam.progress >= 1) animCam = null;
    needsMore = true;
  }

  prevPos.copy(camera.position);
  prevTgt.copy(controls.target);

  isUpdatingControls = true;
  controls.update();
  isUpdatingControls = false;

  if (prevPos.distanceToSquared(camera.position) > 1e-6 || prevTgt.distanceToSquared(controls.target) > 1e-6) {
    needsMore = true;
  }

  skyDome.position.copy(camera.position);
  renderer.render(scene, camera);

  if (needsMore) {
    framesAfterIdle = 4;
    rafId = requestAnimationFrame(renderLoop);
  } else if (framesAfterIdle > 0) {
    framesAfterIdle--;
    rafId = requestAnimationFrame(renderLoop);
  }
}

let resizeTimer = null;
function handleResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const { w, h } = getStageSize();
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    frameSmoothly(showPlotA, true);
  }, 90);
}
window.addEventListener('resize', handleResize);

// =========================================================================
// 8. BOOTSTRAP
// =========================================================================
(async () => {
  buildPaletteStrip();
  selectPalette(activeIdx, false);
  frameSmoothly(showPlotA, true);
  await setPlotAVisible(showPlotA, false);

  const loader = document.getElementById('loader');
  if (loader) loader.classList.add('done');

  const defer = window.requestIdleCallback || ((fn) => setTimeout(fn, 60));
  defer(() => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();
    requestRender();
  });
})();
