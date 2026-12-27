import * as THREE from 'three';
import { DIMS } from './dimensions.js';
import { getRoadMaps, getYardMaps } from './textures.js';
import { optimizeGroup } from './mergeUtils.js';

// Subtle sunlit residential grass texture (fast 256x256 procedural ImageData, ~2ms, tiny VRAM)
function createLawnTexture() {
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
    const n = (rand() - 0.5) * 20;
    const idx = i * 4;
    img.data[idx] = Math.min(255, Math.max(0, 128 + n * 0.85));
    img.data[idx + 1] = Math.min(255, Math.max(0, 168 + n));
    img.data[idx + 2] = Math.min(255, Math.max(0, 98 + n * 0.7));
    img.data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

// Lightweight, cheerful stylized ornamental tree (low-poly, merged per material = 0 FPS hit on mobile!)
function addTree(group, x, z, scale, trunkMat, leafDarkMat, leafLightMat) {
  const trunkH = 1.85 * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.17 * scale, trunkH, 7),
    trunkMat
  );
  trunk.position.set(x, trunkH / 2, z);
  trunk.castShadow = true;
  group.add(trunk);

  const crowns = [
    [0, trunkH + 0.72 * scale, 0, 0.98 * scale, leafDarkMat],
    [-0.55 * scale, trunkH + 0.48 * scale, 0.25 * scale, 0.70 * scale, leafLightMat],
    [0.52 * scale, trunkH + 0.52 * scale, -0.22 * scale, 0.74 * scale, leafDarkMat],
    [0.12 * scale, trunkH + 1.18 * scale, 0.15 * scale, 0.66 * scale, leafLightMat],
  ];
  for (const [dx, dy, dz, r, mat] of crowns) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    leaf.position.set(x + dx, dy, z + dz);
    leaf.scale.set(1.08, 0.88, 1.05);
    leaf.castShadow = true;
    group.add(leaf);
  }
}

// Bright flowering garden bush (bougainvillea / marigold pops — castShadow false for ultra-fast mobile rendering!)
function addFloweringBush(group, x, z, scale, leafMat, flowerMat) {
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42 * scale, 1), leafMat);
  bush.position.set(x, 0.32 * scale, z);
  bush.scale.set(1.25, 0.82, 1.15);
  group.add(bush);

  const offsets = [
    [-0.28, 0.50, 0.24],
    [0.24, 0.54, 0.26],
    [0.02, 0.62, 0.08],
    [-0.18, 0.44, -0.26],
    [0.32, 0.42, -0.08],
  ];
  for (const [ox, oy, oz] of offsets) {
    const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.135 * scale, 0), flowerMat);
    fl.position.set(x + ox * scale, oy * scale, z + oz * scale);
    group.add(fl);
  }
}

// =========================================================================
// BRIGHT, NATURAL RESIDENTIAL SURROUNDINGS (Compact & 60 FPS on Android!)
// Replaces the barren grey wasteland with a sunny, colorful neighborhood lawn,
// compact paved street with neat concrete sidewalks, ornamental trees & flowers.
// =========================================================================
export function buildBaseEnvironment() {
  const siteGroup = new THREE.Group();
  siteGroup.name = 'Bright_Neighborhood_Base';

  // 1. Soft sunlit green lawn ground (blends gently into bright sky horizon fog)
  const lawnTex = createLawnTexture();
  const groundMat = new THREE.MeshLambertMaterial({ map: lawnTex });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(68, 36), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.04, -3);
  ground.receiveShadow = true;
  siteGroup.add(ground);

  // 2. Clean residential street dissolving naturally into bright horizon fog
  const roadLen = 96;
  const roadMaps = getRoadMaps();
  const roadMat = new THREE.MeshLambertMaterial({ map: roadMaps.map, color: '#9ca3ad' });
  const road = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.04, DIMS.roadWidth), roadMat);
  road.position.set(0, -0.015, DIMS.roadWidth / 2 + 0.02);
  road.receiveShadow = true;
  siteGroup.add(road);

  // Crisp light-stone concrete curbs on BOTH sides of the street
  const curbMat = new THREE.MeshLambertMaterial({ color: '#ddd8ce' });
  const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.055, 0.32), curbMat);
  frontCurb.position.set(0, 0.025, 0.16);
  frontCurb.receiveShadow = true;
  siteGroup.add(frontCurb);

  const farCurb = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.055, 0.32), curbMat);
  farCurb.position.set(0, 0.025, DIMS.roadWidth + 0.16);
  farCurb.receiveShadow = true;
  siteGroup.add(farCurb);

  // Subtle white dashed street centerline for clean residential road polish
  const dashMat = new THREE.MeshLambertMaterial({ color: '#eef2f6' });
  for (let x = -34; x <= 34; x += 3.8) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.01, 0.11), dashMat);
    dash.position.set(x, 0.008, DIMS.roadWidth / 2 + 0.02);
    siteGroup.add(dash);
  }

  // 3. Plot B warm paved courtyard & exact perimeter boundary walls
  const yardMaps = getYardMaps();
  const yardMatB = new THREE.MeshLambertMaterial({ map: yardMaps.map, color: '#dfd8cc' });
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

  // 4. Cheerful, natural landscaping (trees + bougainvillea/marigold shrubs — ultra low-poly, batched!)
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#6b4c35' });
  const leafDarkMat = new THREE.MeshLambertMaterial({ color: '#3b7d3b' });
  const leafLightMat = new THREE.MeshLambertMaterial({ color: '#5fa04b' });
  const flowerPinkMat = new THREE.MeshLambertMaterial({ color: '#e85d8a' });
  const flowerGoldMat = new THREE.MeshLambertMaterial({ color: '#f5a623' });

  // Framing trees (never block front elevation or windows!)
  addTree(siteGroup, -10.4, -3.6, 1.15, trunkMat, leafDarkMat, leafLightMat);
  addTree(siteGroup, -9.2, -10.8, 0.98, trunkMat, leafDarkMat, leafLightMat);
  addTree(siteGroup, 10.6, -4.4, 1.12, trunkMat, leafDarkMat, leafLightMat);
  addTree(siteGroup, 9.6, -11.2, 0.95, trunkMat, leafDarkMat, leafLightMat);
  addTree(siteGroup, -1.8, -14.8, 1.22, trunkMat, leafDarkMat, leafLightMat);

  // Colorful garden shrubs along the side lawn edges & roadside verge
  addFloweringBush(siteGroup, -7.8, -0.9, 1.0, leafDarkMat, flowerPinkMat);
  addFloweringBush(siteGroup, -8.9, -1.5, 0.85, leafLightMat, flowerGoldMat);
  addFloweringBush(siteGroup, 8.2, -1.0, 0.95, leafDarkMat, flowerGoldMat);
  addFloweringBush(siteGroup, 9.5, -1.8, 0.90, leafLightMat, flowerPinkMat);
  addFloweringBush(siteGroup, -11.5, 7.2, 1.05, leafDarkMat, flowerPinkMat);
  addFloweringBush(siteGroup, 11.2, 7.3, 1.0, leafLightMat, flowerGoldMat);

  optimizeGroup(siteGroup);
  return siteGroup;
}

// Lazy-built Plot A paved yard & boundary walls (toggled together with Neighbor House Plot A)
export function buildPlotASite() {
  const g = new THREE.Group();
  g.name = 'PlotA_Site_Yard';

  const yardMaps = getYardMaps();
  const yardMatA = new THREE.MeshLambertMaterial({ map: yardMaps.map, color: '#e0d9dd' });
  const yardW = DIMS.plotWidth - 0.30;
  const yardD = DIMS.plotDepth - 0.44;
  const yardA = new THREE.Mesh(new THREE.BoxGeometry(yardW, DIMS.yardY, yardD), yardMatA);
  yardA.position.set(DIMS.plotWidth / 2 - 0.04, DIMS.yardY / 2, -DIMS.plotDepth / 2 - 0.02);
  yardA.receiveShadow = true;
  g.add(yardA);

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
