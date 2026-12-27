import * as THREE from 'three';
import { DIMS } from './dimensions.js';
import { getRoadMaps, getYardMaps } from './textures.js';
import { optimizeGroup } from './mergeUtils.js';

// Natural sunlit residential lawn texture (muted realistic daylight green, never neon/cartoonish!)
function createNaturalLawnTexture() {
  const w = 256, h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < w * h; i++) {
    const n = (rand() - 0.5) * 18;
    const warm = (rand() - 0.5) * 6;
    const idx = i * 4;
    img.data[idx] = Math.min(255, Math.max(0, 146 + n * 0.8 + warm));
    img.data[idx + 1] = Math.min(255, Math.max(0, 166 + n * 0.9));
    img.data[idx + 2] = Math.min(255, Math.max(0, 118 + n * 0.65));
    img.data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Fine organic foliage texture for clean trimmed architectural hedge strips
function createHedgeTexture() {
  const w = 128, h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  let seed = 77321;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < w * h; i++) {
    const n = (rand() - 0.5) * 44;
    const idx = i * 4;
    img.data[idx] = Math.min(255, Math.max(0, 62 + n * 0.6));
    img.data[idx + 1] = Math.min(255, Math.max(0, 96 + n));
    img.data[idx + 2] = Math.min(255, Math.max(0, 52 + n * 0.5));
    img.data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Crisp architectural stone planter box with neat trimmed hedge strip (clean, realistic, zero cartoon blobs!)
function addArchitecturalPlanter(group, x, z, lenX, lenZ, stoneMat, soilMat, hedgeMat) {
  const baseH = 0.28;
  const box = new THREE.Mesh(new THREE.BoxGeometry(lenX, baseH, lenZ), stoneMat);
  box.position.set(x, baseH / 2, z);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(lenX - 0.12, 0.04, lenZ - 0.12), soilMat);
  soil.position.set(x, baseH - 0.01, z);
  group.add(soil);

  const hedgeH = 0.34;
  const hedge = new THREE.Mesh(new THREE.BoxGeometry(lenX - 0.16, hedgeH, lenZ - 0.16), hedgeMat);
  hedge.position.set(x, baseH + hedgeH / 2 - 0.02, z);
  hedge.castShadow = true;
  hedge.receiveShadow = true;
  group.add(hedge);
}

// =========================================================================
// CLEAN, BRIGHT ARCHITECTURAL SURROUNDINGS (Realistic, Zero Cartoon Trees!)
// Sunlit natural lawn + realistic concrete-asphalt residential street + neat
// stone sidewalks, gate driveway apron, and understated trimmed hedge planters.
// =========================================================================
export function buildBaseEnvironment() {
  const siteGroup = new THREE.Group();
  siteGroup.name = 'Clean_Architectural_Base';

  // 1. Natural sunlit grass/earth lawn blending gently into bright horizon sky fog
  const lawnTex = createNaturalLawnTexture();
  const groundMat = new THREE.MeshLambertMaterial({ map: lawnTex });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(76, 36), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.04, -3);
  ground.receiveShadow = true;
  siteGroup.add(ground);

  // 2. Realistic sun-baked residential street (lighter natural concrete-asphalt, crisp sidewalks)
  const roadLen = 104;
  const roadMaps = getRoadMaps();
  const roadMat = new THREE.MeshLambertMaterial({ map: roadMaps.map, color: '#c4c7cc' });
  const road = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.04, DIMS.roadWidth), roadMat);
  road.position.set(0, -0.015, DIMS.roadWidth / 2 + 0.02);
  road.receiveShadow = true;
  siteGroup.add(road);

  // Clean light-stone pedestrian footpath/curb on house side & far verge
  const curbMat = new THREE.MeshLambertMaterial({ color: '#ddd8ce' });
  const frontSidewalk = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.055, 0.55), curbMat);
  frontSidewalk.position.set(0, 0.025, 0.275);
  frontSidewalk.receiveShadow = true;
  siteGroup.add(frontSidewalk);

  const farCurb = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.05, 0.28), curbMat);
  farCurb.position.set(0, 0.022, DIMS.roadWidth + 0.14);
  farCurb.receiveShadow = true;
  siteGroup.add(farCurb);

  // Subtle paved driveway ramp apron in front of Plot B's main gate (realistic entry transition!)
  const apronMat = new THREE.MeshLambertMaterial({ color: '#cfc9be' });
  const apronB = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.04, 0.72), apronMat);
  apronB.position.set(-5.65, 0.018, 0.36);
  apronB.receiveShadow = true;
  siteGroup.add(apronB);

  // 3. Plot B warm paved courtyard & exact perimeter boundary walls
  const yardMaps = getYardMaps();
  const yardMatB = new THREE.MeshLambertMaterial({ map: yardMaps.map, color: '#e2dcd0' });
  const yardW = DIMS.plotWidth - 0.30;
  const yardD = DIMS.plotDepth - 0.44;
  const yardB = new THREE.Mesh(new THREE.BoxGeometry(yardW, DIMS.yardY, yardD), yardMatB);
  yardB.position.set(-DIMS.plotWidth / 2 + 0.04, DIMS.yardY / 2, -DIMS.plotDepth / 2 - 0.02);
  yardB.receiveShadow = true;
  siteGroup.add(yardB);

  const boundaryMat = new THREE.MeshLambertMaterial({ color: '#dcd5c9' });
  const rearWallB = new THREE.Mesh(new THREE.BoxGeometry(DIMS.plotWidth, 1.5, 0.18), boundaryMat);
  rearWallB.position.set(-DIMS.plotWidth / 2, 0.75, -DIMS.plotDepth + 0.09);
  rearWallB.castShadow = true;
  rearWallB.receiveShadow = true;
  siteGroup.add(rearWallB);

  const northFrontLen = 2.66 - 0.30;
  const northFrontWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, northFrontLen), boundaryMat);
  northFrontWall.position.set(-DIMS.plotWidth + 0.09, 0.75, -(0.30 + northFrontLen / 2));
  northFrontWall.castShadow = true;
  northFrontWall.receiveShadow = true;
  siteGroup.add(northFrontWall);

  const rearSideLen = DIMS.plotDepth - 0.18 - Math.abs(DIMS.rearWallZ) - 0.01;
  const northRearWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, rearSideLen), boundaryMat);
  northRearWall.position.set(-DIMS.plotWidth + 0.09, 0.75, DIMS.rearWallZ - 0.01 - rearSideLen / 2);
  northRearWall.castShadow = true;
  northRearWall.receiveShadow = true;
  siteGroup.add(northRearWall);

  const rearDivider = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, rearSideLen), boundaryMat);
  rearDivider.position.set(-0.07, 0.75, DIMS.rearWallZ - 0.01 - rearSideLen / 2);
  rearDivider.castShadow = true;
  siteGroup.add(rearDivider);

  const frontDivLen = 2.19 - 0.29;
  const frontDivider = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.45, frontDivLen), boundaryMat);
  frontDivider.position.set(-0.07, 0.725, -(0.29 + frontDivLen / 2));
  frontDivider.castShadow = true;
  frontDivider.receiveShadow = true;
  siteGroup.add(frontDivider);

  // 4. Understated, realistic low architectural garden planters (zero big fake cartoon trees!)
  const stonePlanterMat = new THREE.MeshLambertMaterial({ color: '#d8d2c7' });
  const soilMat = new THREE.MeshLambertMaterial({ color: '#5b4838' });
  const hedgeMat = new THREE.MeshLambertMaterial({ map: createHedgeTexture() });

  // Clean low trimmed hedge planters gently flanking the left edge beside Plot B
  addArchitecturalPlanter(siteGroup, -7.85, -0.35, 1.80, 0.55, stonePlanterMat, soilMat, hedgeMat);
  addArchitecturalPlanter(siteGroup, -7.25, -4.80, 0.55, 4.40, stonePlanterMat, soilMat, hedgeMat);

  optimizeGroup(siteGroup);
  return siteGroup;
}

// Lazy-built Plot A paved yard & boundary walls (toggled together with Neighbor House Plot A)
export function buildPlotASite() {
  const g = new THREE.Group();
  g.name = 'PlotA_Site_Yard';

  // Clean matching stone planter tucked beside Plot A's right edge (hides automatically when Neighbor House is Hidden!)
  const stonePlanterMat = new THREE.MeshLambertMaterial({ color: '#d8d2c7' });
  const soilMat = new THREE.MeshLambertMaterial({ color: '#5b4838' });
  const hedgeMat = new THREE.MeshLambertMaterial({ map: createHedgeTexture() });
  addArchitecturalPlanter(g, 7.85, -0.35, 1.80, 0.55, stonePlanterMat, soilMat, hedgeMat);

  const yardMaps = getYardMaps();
  const yardMatA = new THREE.MeshLambertMaterial({ map: yardMaps.map, color: '#e2dbe0' });
  const yardW = DIMS.plotWidth - 0.30;
  const yardD = DIMS.plotDepth - 0.44;
  const yardA = new THREE.Mesh(new THREE.BoxGeometry(yardW, DIMS.yardY, yardD), yardMatA);
  yardA.position.set(DIMS.plotWidth / 2 - 0.04, DIMS.yardY / 2, -DIMS.plotDepth / 2 - 0.02);
  yardA.receiveShadow = true;
  g.add(yardA);

  // Matching subtle gate apron for Plot A
  const apronMat = new THREE.MeshLambertMaterial({ color: '#cfc9be' });
  const apronA = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.04, 0.72), apronMat);
  apronA.position.set(2.35, 0.018, 0.36);
  apronA.receiveShadow = true;
  g.add(apronA);

  const boundaryMat = new THREE.MeshLambertMaterial({ color: '#dcd5c9' });
  const rearWallA = new THREE.Mesh(new THREE.BoxGeometry(DIMS.plotWidth, 1.5, 0.18), boundaryMat);
  rearWallA.position.set(DIMS.plotWidth / 2, 0.75, -DIMS.plotDepth + 0.09);
  rearWallA.castShadow = true;
  rearWallA.receiveShadow = true;
  g.add(rearWallA);

  const southFrontLen = 2.21 - 0.26;
  const southFrontWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, southFrontLen), boundaryMat);
  southFrontWall.position.set(DIMS.plotWidth - 0.09, 0.75, -(0.26 + southFrontLen / 2));
  southFrontWall.castShadow = true;
  southFrontWall.receiveShadow = true;
  g.add(southFrontWall);

  const rearSideLen = DIMS.plotDepth - 0.18 - Math.abs(DIMS.rearWallZ) - 0.01;
  const southRearWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, rearSideLen), boundaryMat);
  southRearWall.position.set(DIMS.plotWidth - 0.09, 0.75, DIMS.rearWallZ - 0.01 - rearSideLen / 2);
  southRearWall.castShadow = true;
  southRearWall.receiveShadow = true;
  g.add(southRearWall);

  optimizeGroup(g);
  return g;
}
