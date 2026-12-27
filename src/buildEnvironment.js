import * as THREE from 'three';
import { DIMS } from './dimensions.js';
import { getRoadMaps, getYardMaps } from './textures.js';
import { optimizeGroup } from './mergeUtils.js';

// Soft, balanced architectural sunlit lawn texture (natural, calm, even tone — never blotchy or lopsided!)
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
    const n = (rand() - 0.5) * 14;
    const idx = i * 4;
    img.data[idx] = Math.min(255, Math.max(0, 158 + n * 0.75));
    img.data[idx + 1] = Math.min(255, Math.max(0, 174 + n * 0.85));
    img.data[idx + 2] = Math.min(255, Math.max(0, 134 + n * 0.65));
    img.data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30, 30);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// =========================================================================
// CLEAN, SYMMETRIC ARCHITECTURAL SURROUNDINGS (Looks Balanced Both With & Without Plot A!)
// Even sunlit residential ground + realistic street with crisp concrete sidewalks
// + symmetric paved yard/curb framing (zero lopsided side boxes or fake trees).
// =========================================================================
export function buildBaseEnvironment() {
  const siteGroup = new THREE.Group();
  siteGroup.name = 'Clean_Architectural_Base';

  // 1. Wide, even sunlit residential ground blending seamlessly into bright sky horizon fog
  const lawnTex = createNaturalLawnTexture();
  const groundMat = new THREE.MeshLambertMaterial({ map: lawnTex });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(115, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(-1.5, -0.04, -3);
  ground.receiveShadow = true;
  siteGroup.add(ground);

  // 2. Realistic sun-baked residential street + clean pedestrian footpaths on BOTH sides
  const roadLen = 140;
  const roadMaps = getRoadMaps();
  const roadMat = new THREE.MeshLambertMaterial({ map: roadMaps.map, color: '#bfc3c9' });
  const road = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.04, DIMS.roadWidth), roadMat);
  road.position.set(0, -0.015, DIMS.roadWidth / 2 + 0.02);
  road.receiveShadow = true;
  siteGroup.add(road);

  const curbMat = new THREE.MeshLambertMaterial({ color: '#e0dbd2' });
  // Neat front sidewalk running smoothly along the house frontage
  const frontSidewalk = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.055, 0.72), curbMat);
  frontSidewalk.position.set(0, 0.025, 0.36);
  frontSidewalk.receiveShadow = true;
  siteGroup.add(frontSidewalk);

  // Matching far-side street curb & concrete shoulder (visually balances the bottom of portrait phone screens!)
  const farSidewalk = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.05, 0.65), curbMat);
  farSidewalk.position.set(0, 0.022, DIMS.roadWidth + 0.32);
  farSidewalk.receiveShadow = true;
  siteGroup.add(farSidewalk);

  // Subtle paved gate driveway apron in front of Plot B's main gate
  const apronMat = new THREE.MeshLambertMaterial({ color: '#d0cac0' });
  const apronB = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.042, 0.78), apronMat);
  apronB.position.set(-5.65, 0.02, 0.39);
  apronB.receiveShadow = true;
  siteGroup.add(apronB);

  // 3. Plot B warm paved courtyard & exact symmetric perimeter boundary walls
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

  optimizeGroup(siteGroup);
  return siteGroup;
}

// Lazy-built Plot A paved yard & boundary walls (toggled cleanly together with Neighbor House Plot A)
export function buildPlotASite() {
  const g = new THREE.Group();
  g.name = 'PlotA_Site_Yard';

  const yardMaps = getYardMaps();
  const yardMatA = new THREE.MeshLambertMaterial({ map: yardMaps.map, color: '#e2dbe0' });
  const yardW = DIMS.plotWidth - 0.30;
  const yardD = DIMS.plotDepth - 0.44;
  const yardA = new THREE.Mesh(new THREE.BoxGeometry(yardW, DIMS.yardY, yardD), yardMatA);
  yardA.position.set(DIMS.plotWidth / 2 - 0.04, DIMS.yardY / 2, -DIMS.plotDepth / 2 - 0.02);
  yardA.receiveShadow = true;
  g.add(yardA);

  // Matching gate driveway apron for Plot A
  const apronMat = new THREE.MeshLambertMaterial({ color: '#d0cac0' });
  const apronA = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.042, 0.78), apronMat);
  apronA.position.set(2.35, 0.02, 0.39);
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
