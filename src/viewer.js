import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { VARIANTS, DEFAULT_VARIANT } from './variants.js?v=20261227d';
import { buildBaseEnvironment, buildPlotASite } from './buildEnvironment.js?v=20261227d';
import { buildPlotB } from './buildPlotB.js?v=20261227d';

// =========================================================================
// 1. RESOLVE PERMANENT VARIANT ID (window.VARIANT_ID -> #hash -> ?v= -> /path -> default)
// =========================================================================
function resolveVariant() {
  const candidates = [];
  if (typeof window.VARIANT_ID === 'string' && window.VARIANT_ID.trim()) {
    candidates.push(window.VARIANT_ID.trim());
  }
  const hashId = window.location.hash.replace(/^#\/?/, '').trim();
  if (hashId) candidates.push(hashId);

  const sp = new URLSearchParams(window.location.search);
  const qv = (sp.get('v') || sp.get('id') || '').trim();
  if (qv) candidates.push(qv);

  const parts = window.location.pathname.split('/').filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (VARIANTS[parts[i]]) candidates.push(parts[i]);
  }

  for (const id of candidates) {
    if (VARIANTS[id]) return VARIANTS[id];
  }
  return VARIANTS[DEFAULT_VARIANT];
}

const variant = resolveVariant();
document.title = `${variant.title} • 3D Home Preview`;
const badgeTitle = document.getElementById('variant-title');
if (badgeTitle) badgeTitle.textContent = variant.title;

// =========================================================================
// 2. MOBILE-FIRST RENDERER & BRIGHT SUNNY SKY
// =========================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a4d8f8');
scene.fog = new THREE.Fog('#d9ecf9', 36, 94);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.35, 260);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

// Bright cheerful daytime sky gradient dome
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
const hemiLight = new THREE.HemisphereLight('#e8f5ff', '#9ec07f', 0.86);
scene.add(hemiLight);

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
// 4. BUILD BRIGHT ENVIRONMENT + PLOT B (VARIANT PAINT) + LAZY PLOT A
// =========================================================================
const envBase = buildBaseEnvironment();
const plotB = buildPlotB();
plotB.applyPaint(variant.paint);
scene.add(envBase, plotB.root);

let plotA = null;
let plotASite = null;
let showPlotA = Boolean(variant.defaultPlotA);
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
// 5. RESPONSIVE MOBILE/DESKTOP CAMERA & TOUCH-TUNED ORBIT CONTROLS
// =========================================================================
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.11;
controls.enablePan = false; // Keeps house safely centered while allowing smooth 360° rotate + pinch zoom
controls.rotateSpeed = 0.78;
controls.zoomSpeed = 1.05;
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN, // Pure 2-finger pinch zoom (enablePan=false prevents stray pan drift)
};
controls.maxPolarAngle = Math.PI / 2 - 0.025;
controls.minDistance = 4.2;
controls.maxDistance = 58;

// Exact mathematical bounding-box framing for BOTH vertical & horizontal fit on EVERY viewport!
function getIdealFraming(withPlotA) {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const isPortrait = aspect < 0.85;

  camera.fov = isPortrait ? 46 : 40;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const tanHalfH = tanHalfV * aspect;

  const targetX = withPlotA ? 0.0 : -3.375;
  const targetY = withPlotA ? 4.25 : 4.05;
  const targetZ = -4.2;

  const fitH = withPlotA ? 12.2 : 11.8;
  const fitW = withPlotA ? 16.2 : 9.8;

  const distV = (fitH / 2) / tanHalfV;
  const distH = (fitW / 2) / tanHalfH;
  const dist = Math.max(distV, distH) + 4.4;

  const azimX = withPlotA ? -dist * 0.14 : -dist * 0.16;
  const camY = targetY + dist * (isPortrait ? 0.12 : 0.14);

  return {
    target: new THREE.Vector3(targetX, targetY, targetZ),
    pos: new THREE.Vector3(targetX + azimX, camY, targetZ + dist),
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

// Dismiss touch hint smoothly after first touch/drag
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

// Note: Intentionally NO double-tap reset handler — on Android touchscreens, two-finger pinch-to-zoom
// fires two rapid pointerdown events that would falsely trigger a double-tap and snap back to center!

// =========================================================================
// 6. ONLY ONE CONTROL: SHOW / HIDE NEIGHBOR HOUSE (PLOT A)
// =========================================================================
const plotABtn = document.getElementById('btn-plot-a');
const plotAStateText = document.getElementById('plot-a-state');

function syncPlotAButton() {
  if (!plotABtn || !plotAStateText) return;
  plotABtn.classList.toggle('on', showPlotA);
  plotABtn.setAttribute('aria-pressed', String(showPlotA));
  plotAStateText.textContent = showPlotA ? 'Shown' : 'Hidden';
}

async function setPlotAVisible(visible, animate = true) {
  showPlotA = visible;
  syncPlotAButton();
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

if (plotABtn) {
  plotABtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    hideHint();
    setPlotAVisible(!showPlotA, true);
  });
}

// =========================================================================
// 7. DEMAND-DRIVEN RENDER LOOP (0% IDLE BATTERY/GPU DRAIN ON ANDROID!)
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
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    frameSmoothly(showPlotA, true);
  }, 120);
});

// =========================================================================
// 8. BOOTSTRAP (Instant First Frame -> Deferred Sky Reflections)
// =========================================================================
(async () => {
  syncPlotAButton();
  frameSmoothly(showPlotA, true);
  if (showPlotA) {
    await setPlotAVisible(true, false);
  }
  const loader = document.getElementById('loader');
  if (loader) loader.classList.add('done');

  // Generate subtle glass/metal reflection map on next idle frame (0ms block on startup)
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
