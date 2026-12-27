import * as THREE from 'three';
import { DIMS } from './dimensions.js';
import {
  createPlasterTexture,
  getPlasterBumpMap,
  getStoneCladdingMaps,
  getFloorTileMaps,
  getSolarPanelMaps,
  getContactAOTexture,
} from './textures.js';
import { optimizeGroup } from './mergeUtils.js';

function boxBounds(x0, x1, y0, y1, z0, z1, mat, cast = true, receive = true) {
  const w = Math.abs(x1 - x0);
  const h = Math.abs(y1 - y0);
  const d = Math.abs(z1 - z0);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

// Flat taupe-bordered grilled window (matching Neighbor Plot A's upper & porch windows in Photos 00-03)
function createFlatFramedWindow(w, h, frameMat, metalMat, glassMat) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.04, 0.05), glassMat);
  glass.position.z = 0.015;
  g.add(glass);

  // Flat taupe border painted/plastered around window (0.11 m wide, slight 0.03 m projection)
  const bt = 0.11;
  g.add(boxBounds(-w / 2 - bt, w / 2 + bt, h / 2, h / 2 + bt, 0, 0.035, frameMat, false));
  g.add(boxBounds(-w / 2 - bt, w / 2 + bt, -h / 2 - bt, -h / 2, 0, 0.035, frameMat, false));
  g.add(boxBounds(-w / 2 - bt, -w / 2, -h / 2, h / 2, 0, 0.035, frameMat, false));
  g.add(boxBounds(w / 2, w / 2 + bt, -h / 2, h / 2, 0, 0.035, frameMat, false));

  // Black MS grill
  const cols = Math.max(4, Math.round(w / 0.14));
  for (let i = 1; i < cols; i++) {
    const bx = -w / 2 + (w * i) / cols;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.015, h - 0.04, 0.015), metalMat);
    bar.position.set(bx, 0, 0.065);
    g.add(bar);
  }
  for (const frac of [-0.25, 0.25]) {
    const hb = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.016, 0.016), metalMat);
    hb.position.set(0, h * frac, 0.065);
    g.add(hb);
  }
  return g;
}

// Victorian post-top black outdoor lantern lamp (Photos 01-03 on Plot A gate pillars!)
function createPostLantern(metalMat, lampGlassMat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.08, 8), metalMat);
  base.position.y = 0.04;
  g.add(base);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.22, 6), lampGlassMat);
  glass.position.y = 0.19;
  g.add(glass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.11, 6), metalMat);
  cap.position.y = 0.35;
  cap.castShadow = true;
  g.add(cap);

  return g;
}

// Black horizontal bar railing with ornate gold vertical motif panels (Plot A balcony & roof parapet, Photos 00-03!)
function createBlackGoldRailing(x0, x1, y0, height, z, metalMat, goldMat, motifCount = 3) {
  const g = new THREE.Group();
  const w = x1 - x0;
  // Top & bottom & 3 horizontal rails
  const rails = [0.06, height * 0.35, height * 0.65, height - 0.03];
  for (const r of rails) {
    g.add(boxBounds(x0, x1, y0 + r - 0.016, y0 + r + 0.016, z - 0.025, z + 0.025, metalMat));
  }
  // End posts
  g.add(boxBounds(x0, x0 + 0.04, y0, y0 + height, z - 0.03, z + 0.03, metalMat));
  g.add(boxBounds(x1 - 0.04, x1, y0, y0 + height, z - 0.03, z + 0.03, metalMat));

  // Decorative gold filigree vertical panels
  for (let i = 1; i <= motifCount; i++) {
    const mx = x0 + (w * i) / (motifCount + 1);
    g.add(boxBounds(mx - 0.06, mx + 0.06, y0 + 0.05, y0 + height - 0.04, z - 0.015, z + 0.015, goldMat));
    // Vertical frame bars flanking the gold panel
    g.add(boxBounds(mx - 0.08, mx - 0.06, y0, y0 + height, z - 0.02, z + 0.02, metalMat));
    g.add(boxBounds(mx + 0.06, mx + 0.08, y0, y0 + height, z - 0.02, z + 0.02, metalMat));
  }
  return g;
}

export function buildPlotA() {
  const root = new THREE.Group();
  root.name = 'Plot_A_Right_Neighbor_Twin';

  const stoneMaps = getStoneCladdingMaps();
  const floorMaps = getFloorTileMaps('#e8e4e6');
  const solarMaps = getSolarPanelMaps();

  // Plot A GPU-optimized palette: fast Lambert on matte plaster/stone/walls, Standard PBR on reflective metal/gold/glass/solar!
  const pinkWallMat = new THREE.MeshLambertMaterial({
    map: createPlasterTexture('#ffffff', false),
    color: '#e2d6da',
  });
  const pinkFrameMat = new THREE.MeshLambertMaterial({
    map: createPlasterTexture('#ffffff', false),
    color: '#eae1e5',
  });
  const taupeTrimMat = new THREE.MeshLambertMaterial({ color: '#776d72' });
  const stoneCladMat = new THREE.MeshLambertMaterial({ map: stoneMaps.map });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.34, metalness: 0.78, envMapIntensity: 1.1 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d8ad3b', roughness: 0.26, metalness: 0.86, envMapIntensity: 1.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#192836',
    roughness: 0.08,
    metalness: 0.38,
    envMapIntensity: 1.55,
  });
  const lampGlassMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fbbf24',
    emissiveIntensity: 0.35,
    roughness: 0.18,
  });
  const intWallMat = new THREE.MeshLambertMaterial({ color: '#f3eef0' });
  const floorTileMat = new THREE.MeshLambertMaterial({ map: floorMaps.map });
  const plinthMat = new THREE.MeshLambertMaterial({ color: '#9c9598' });
  const graniteStepMat = new THREE.MeshStandardMaterial({ color: '#241f1d', roughness: 0.24, metalness: 0.15, envMapIntensity: 1.0 });
  const galvSteelMat = new THREE.MeshStandardMaterial({ color: '#c4cdd6', roughness: 0.30, metalness: 0.85, envMapIntensity: 1.25 });
  const solarMat = new THREE.MeshStandardMaterial({
    map: solarMaps.map,
    roughness: 0.14,
    metalness: 0.42,
    envMapIntensity: 1.5,
  });
  const woodDoorMat = new THREE.MeshLambertMaterial({ color: '#472a1c' });
  const roofFloorMat = new THREE.MeshLambertMaterial({ color: '#bcb6b9' });
  const tankMat = new THREE.MeshLambertMaterial({ color: '#1e293b' });

  const compoundGroup = new THREE.Group();
  compoundGroup.name = 'PlotA_Compound';
  const gfGroup = new THREE.Group();
  gfGroup.name = 'PlotA_GroundFloor';
  const ffGroup = new THREE.Group();
  ffGroup.name = 'PlotA_FirstFloor';
  const roofGroup = new THREE.Group();
  roofGroup.name = 'PlotA_Roof_And_Solar';

  // Plot A spans X = +0.002 (4mm expansion joint seam with Plot B) to +6.75 (South boundary)
  const xParty = 0.002;
  const xS = DIMS.plotWidth; // +6.75
  const xInP = xParty + 0.075;
  const xInS = xS - DIMS.extWall;
  const xLoggiaSplit = 4.25; // Left wide loggia/balcony bay (0..4.25), Right stair/narrow bay (4.25..6.75)
  const xIntSplit = 3.28;    // Twin interior room split
  const zFront = DIMS.frontWallZ;   // -2.20
  const zPorch = DIMS.porchRecessZ; // -2.65
  const zRear = DIMS.rearWallZ;     // -9.35
  const zBalcFront = zFront + DIMS.plotABalconyProj; // -0.90

  // =========================================================================
  // 1. COMPOUND WALL, POST LANTERNS, SIDE GATE & BLACK-GOLD ARCHED DOUBLE GATE
  // =========================================================================
  // Shared left pillar at party wall (X = -0.16..+0.24, Photos 01-03)
  compoundGroup.add(boxBounds(-0.16, 0.24, 0, 1.72, -0.28, 0.06, pinkFrameMat));
  compoundGroup.add(boxBounds(-0.19, 0.27, 1.72, 1.80, -0.31, 0.09, taupeTrimMat));
  const lamp1 = createPostLantern(metalMat, lampGlassMat);
  lamp1.position.set(0.04, 1.80, -0.11);
  compoundGroup.add(lamp1);

  // Left narrow stepped pedestrian entry (X = 0.24..1.02) with 3 dark granite steps leading to a narrow black metal side-gate (Photo 01!)
  for (let s = 0; s < 3; s++) {
    compoundGroup.add(boxBounds(0.24, 1.02, 0, 0.14 * (s + 1), -0.30 - s * 0.18, 0.08 - s * 0.18, graniteStepMat));
  }
  // Black metal side pedestrian gate frame at top of steps (X = 0.25..0.98, Z = -0.68)
  compoundGroup.add(boxBounds(0.25, 0.30, 0.42, 1.66, -0.72, -0.66, metalMat));
  compoundGroup.add(boxBounds(0.93, 0.98, 0.42, 1.66, -0.72, -0.66, metalMat));
  compoundGroup.add(boxBounds(0.25, 0.98, 1.61, 1.66, -0.72, -0.66, metalMat));
  compoundGroup.add(boxBounds(0.25, 0.98, 0.42, 0.47, -0.72, -0.66, metalMat));
  // Side planter parapet along dividing wall (X = 0.08..0.24, Z = -1.65..-0.30) holding terracotta pots (Photo 01)
  compoundGroup.add(boxBounds(0.06, 0.26, 0.12, 1.50, -1.65, -0.28, pinkWallMat));
  const potMat = new THREE.MeshStandardMaterial({ color: '#b46243', roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3f7634', roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const pz = -0.45 - i * 0.28;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.14, 10), potMat);
    pot.position.set(0.16, 1.57, pz);
    compoundGroup.add(pot);
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), leafMat);
    leaf.position.set(0.16, 1.68, pz);
    compoundGroup.add(leaf);
  }

  // Wide Black & Gold Decorative Double Swing Gate (X = 1.05..4.15, Photo 00!)
  const gX0 = 1.05, gX1 = 4.15, gMid = (gX0 + gX1) / 2;
  const gH = 1.62;
  // Outer frames of left & right leaves
  for (const [lx0, lx1] of [[gX0, gMid - 0.02], [gMid + 0.02, gX1]]) {
    // Frame bars
    compoundGroup.add(boxBounds(lx0, lx1, 0.08, 0.13, -0.14, -0.08, metalMat));
    compoundGroup.add(boxBounds(lx0, lx1, gH - 0.05, gH, -0.14, -0.08, metalMat));
    compoundGroup.add(boxBounds(lx0, lx0 + 0.05, 0.08, gH, -0.14, -0.08, metalMat));
    compoundGroup.add(boxBounds(lx1 - 0.05, lx1, 0.08, gH, -0.14, -0.08, metalMat));
    // Solid curved-look lower panel (approximated with stepped dark sheet + brass dome studs!)
    compoundGroup.add(boxBounds(lx0 + 0.05, lx1 - 0.05, 0.13, 0.68, -0.12, -0.10, metalMat));
    // Upper grid bars
    for (let i = 1; i <= 4; i++) {
      const bx = lx0 + ((lx1 - lx0) * i) / 5;
      compoundGroup.add(boxBounds(bx - 0.012, bx + 0.012, 0.68, gH - 0.05, -0.12, -0.10, metalMat, false));
    }
    for (let j = 1; j <= 3; j++) {
      const by = 0.68 + ((gH - 0.73) * j) / 4;
      compoundGroup.add(boxBounds(lx0 + 0.05, lx1 - 0.05, by - 0.012, by + 0.012, -0.12, -0.10, metalMat, false));
    }
    // Gold arch/accent trim + brass decorative studs (Photo 00 & 01!)
    compoundGroup.add(boxBounds(lx0 + 0.06, lx1 - 0.06, 0.66, 0.70, -0.13, -0.09, goldMat, false));
    for (let s = 1; s <= 3; s++) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), goldMat);
      stud.position.set(lx0 + ((lx1 - lx0) * s) / 4, 0.76, -0.09);
      compoundGroup.add(stud);
    }
  }

  // Right gate pillar (X = 4.18..4.60) with matching black Victorian lantern lamp (Photo 00 & 01!)
  compoundGroup.add(boxBounds(4.18, 4.60, 0, 1.72, -0.28, 0.06, pinkFrameMat));
  compoundGroup.add(boxBounds(4.15, 4.63, 1.72, 1.80, -0.31, 0.09, taupeTrimMat));
  const lamp2 = createPostLantern(metalMat, lampGlassMat);
  lamp2.position.set(4.39, 1.80, -0.11);
  compoundGroup.add(lamp2);

  // Subtle Contact Ambient Occlusion strip along road base of Plot A compound wall
  const aoMatA = new THREE.MeshBasicMaterial({
    map: getContactAOTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const aoStripA = new THREE.Mesh(new THREE.PlaneGeometry(DIMS.plotWidth, 0.42), aoMatA);
  aoStripA.rotation.x = -Math.PI / 2;
  aoStripA.position.set(DIMS.plotWidth / 2, 0.048, 0.21);
  aoStripA.userData.noMerge = true;
  aoStripA.userData.skipXRay = true;
  compoundGroup.add(aoStripA);

  // Far-right (South) compound wall & railing (X = 4.60..6.75)
  compoundGroup.add(boxBounds(4.60, xS, 0, 1.25, -0.22, 0.0, pinkFrameMat));
  compoundGroup.add(boxBounds(4.58, xS + 0.02, 1.25, 1.32, -0.25, 0.03, taupeTrimMat));
  compoundGroup.add(createBlackGoldRailing(4.62, xS - 0.05, 1.32, 0.42, -0.11, metalMat, goldMat, 2));

  // =========================================================================
  // 2. GROUND FLOOR — STONE-CLAD COVERED PORCH, TWIN CORE & EXTERNAL STAIRCASE
  // =========================================================================
  const yGF0 = DIMS.gfFFL;        // 0.75
  const yGF1 = DIMS.ffSlabBottom; // 3.75

  // Plinth under main twin footprint
  gfGroup.add(boxBounds(xParty, xS, 0, DIMS.plinthH, zRear, zPorch, plinthMat));
  gfGroup.add(boxBounds(xLoggiaSplit, xS, 0, DIMS.plinthH, zPorch, zFront, plinthMat));
  // Front covered porch floor platform & steps (X = 0.08..4.25, Z = -2.65..-1.25)
  gfGroup.add(boxBounds(0.08, xLoggiaSplit, 0, 0.56, zPorch, -1.25, plinthMat));
  for (let s = 0; s < 3; s++) {
    gfGroup.add(boxBounds(1.60, 3.60, 0, 0.16 * (s + 1), -1.25 + (2 - s) * 0.22, -1.03 + (2 - s) * 0.22, graniteStepMat));
  }

  // Interior floor tiles
  gfGroup.add(boxBounds(0.08, xS - 0.15, yGF0, yGF0 + 0.02, zRear + 0.15, zPorch - 0.12, floorTileMat, false));

  // Party wall half (X = xParty..xInP), South outer wall (X = xInS..xS), Rear East wall (strictly between side walls!)
  gfGroup.add(boxBounds(xParty, xInP, yGF0, yGF1, zRear, zFront, pinkWallMat));
  gfGroup.add(boxBounds(xInS, xS, yGF0, yGF1, zRear, zFront, pinkWallMat));
  gfGroup.add(boxBounds(xInP, xInS, yGF0, yGF1, zRear, zRear + DIMS.extWall, pinkWallMat));

  // Recessed Porch Front Wall clad in rustic stacked stone/brick tiles (Photos 00-01!)
  // Window at X = 1.25..2.60, Main Entry Door at X = 3.05..4.05
  gfGroup.add(boxBounds(xInP, 1.25, yGF0, yGF1, zPorch - DIMS.extWall, zPorch, stoneCladMat));
  gfGroup.add(boxBounds(1.25, 2.60, yGF0, yGF0 + 0.92, zPorch - DIMS.extWall, zPorch, stoneCladMat));
  gfGroup.add(boxBounds(1.25, 2.60, yGF0 + 2.08, yGF1, zPorch - DIMS.extWall, zPorch, stoneCladMat));
  gfGroup.add(boxBounds(2.60, 3.05, yGF0, yGF1, zPorch - DIMS.extWall, zPorch, stoneCladMat));
  gfGroup.add(boxBounds(3.05, 4.05, yGF0 + DIMS.doorH, yGF1, zPorch - DIMS.extWall, zPorch, stoneCladMat));
  gfGroup.add(boxBounds(4.05, xLoggiaSplit, yGF0, yGF1, zPorch - DIMS.extWall, zPorch, stoneCladMat));
  // Right-side flush GF wall behind external stairs (X = 4.25..xInS, Z = -2.35..-2.20 — zero corner overlap!)
  gfGroup.add(boxBounds(xLoggiaSplit, xInS, yGF0, yGF1, zFront - DIMS.extWall, zFront, pinkWallMat));

  // Stone Porch Window & Main Wood Door
  const porchWinA = createFlatFramedWindow(1.32, 1.14, taupeTrimMat, metalMat, glassMat);
  porchWinA.position.set(1.92, yGF0 + 1.50, zPorch);
  gfGroup.add(porchWinA);
  gfGroup.add(boxBounds(3.07, 4.03, yGF0, yGF0 + DIMS.doorH, zPorch - 0.12, zPorch - 0.04, woodDoorMat));

  // Twin Interior Partition Walls (matching Plot B's exact 3.28m + 3.47m twin core)
  gfGroup.add(boxBounds(xIntSplit - 0.05, xIntSplit + 0.05, yGF0, yGF1, zRear + 0.15, zPorch - 0.15, intWallMat));
  gfGroup.add(boxBounds(0.08, xS - 0.15, yGF0, yGF1, -6.25, -6.15, intWallMat));

  // External Black Steel Open-Riser Staircase climbing UP-LEFT from front-right yard onto First Floor Balcony (Photo 00!)
  // Tucked cleanly behind front balcony fascia (Z: -1.80..-1.12, landing neatly at X = 4.28) so nothing pokes through fascia!
  const extStairGroup = new THREE.Group();
  extStairGroup.name = 'PlotA_External_Staircase';
  const stairSteps = 16;
  const startX = 6.25, endX = 4.28;
  const startY = 0.25, endY = DIMS.ffFFL - 0.06;
  const stairZ0 = -1.80, stairZ1 = -1.12;

  for (let i = 0; i < stairSteps; i++) {
    const t = i / (stairSteps - 1);
    const sx = THREE.MathUtils.lerp(startX, endX, t);
    const sy = THREE.MathUtils.lerp(startY, endY, t);
    extStairGroup.add(boxBounds(sx - 0.13, sx + 0.13, sy - 0.04, sy, stairZ0, stairZ1, metalMat));
  }
  // Two inclined black steel stringer beams
  const dx = endX - startX;
  const dy = endY - startY;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  for (const sz of [stairZ0 + 0.04, stairZ1 - 0.04]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.05), metalMat);
    stringer.position.set((startX + endX) / 2, (startY + endY) / 2 - 0.08, sz);
    stringer.rotation.z = angle;
    stringer.castShadow = true;
    extStairGroup.add(stringer);

    // Inclined handrail parallel above stringer
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.04), metalMat);
    rail.position.set((startX + endX) / 2, (startY + endY) / 2 + 0.85, sz);
    rail.rotation.z = angle;
    extStairGroup.add(rail);
  }
  // Support posts along stair flight
  for (const frac of [0.1, 0.45, 0.82]) {
    const px = THREE.MathUtils.lerp(startX, endX, frac);
    const py = THREE.MathUtils.lerp(startY, endY, frac);
    extStairGroup.add(boxBounds(px - 0.02, px + 0.02, py, py + 0.90, stairZ1 - 0.06, stairZ1 - 0.02, metalMat));
    if (frac > 0.3) {
      extStairGroup.add(boxBounds(px - 0.04, px + 0.04, 0.12, py, stairZ0 + 0.02, stairZ0 + 0.10, metalMat));
    }
  }
  ffGroup.add(extStairGroup);

  // =========================================================================
  // 3. FIRST FLOOR — BOLD RECESSED LOGGIA PORTAL FRAME & PROJECTING BALCONY
  // =========================================================================
  const yFF0 = DIMS.ffFFL;          // 3.90
  const yFF1 = DIMS.roofSlabBottom; // 6.90

  // Main First Floor RCC slab + Deep Balcony/Porch projection slab (non-overlapping Z bounds!)
  ffGroup.add(boxBounds(xParty, xS, DIMS.ffSlabBottom, DIMS.ffFFL, zRear, zFront, pinkWallMat));
  // Projecting covered porch roof / balcony floor slab (X = xParty..4.35, Z = zFront..zBalcFront)
  ffGroup.add(boxBounds(xParty, xLoggiaSplit + 0.10, DIMS.ffSlabBottom - 0.04, DIMS.ffFFL, zFront, zBalcFront, pinkFrameMat));
  // Balcony solid front parapet strictly ABOVE slab (Y = yFF0..balcWallTopA) — zero overlap with slab fascia!
  const balcWallTopA = yFF0 + 0.50;
  ffGroup.add(boxBounds(xParty, xLoggiaSplit + 0.10, yFF0, balcWallTopA, zBalcFront - 0.15, zBalcFront, pinkFrameMat));
  // Left return parapet strictly behind front parapet (Z = zFront..zBalcFront - 0.15) — zero corner overlap!
  ffGroup.add(boxBounds(xParty, 0.16, yFF0, balcWallTopA, zFront, zBalcFront - 0.15, pinkFrameMat));
  ffGroup.add(boxBounds(xParty, xLoggiaSplit + 0.12, balcWallTopA, balcWallTopA + 0.05, zBalcFront - 0.18, zBalcFront + 0.03, taupeTrimMat));

  // Black & Gold Ornamental Balcony Railing (Photos 00-03!)
  ffGroup.add(createBlackGoldRailing(0.10, xLoggiaSplit, balcWallTopA + 0.05, 0.52, zBalcFront - 0.08, metalMat, goldMat, 3));
  // Left return railing
  ffGroup.add(boxBounds(0.06, 0.10, balcWallTopA + 0.52, balcWallTopA + 0.57, zFront, zBalcFront - 0.06, metalMat));
  ffGroup.add(boxBounds(0.06, 0.10, balcWallTopA + 0.28, balcWallTopA + 0.31, zFront, zBalcFront - 0.06, metalMat));

  // Right balcony slab landing extension (strictly X = xLoggiaSplit + 0.10..xS so zero overlap with left balcony slab!)
  ffGroup.add(boxBounds(xLoggiaSplit + 0.10, xS, DIMS.ffSlabBottom, DIMS.ffFFL, zFront, -1.38, pinkFrameMat));

  // SIGNATURE FULL-WIDTH UPPER LOGGIA PORTAL FRAME (Photos 00-03!) — ZERO coplanar overlaps between piers, lintel & ceiling!
  const zPortalFront = -1.38;
  const zPortalBack = -1.75;
  // Piers rise strictly from yFF0 (3.90) to 6.28 (bottom of lintel beam!)
  ffGroup.add(boxBounds(xParty, 0.42, yFF0, 6.28, zPortalBack, zPortalFront, pinkFrameMat)); // Left pier
  ffGroup.add(boxBounds(3.95, 4.45, yFF0, 6.28, zPortalBack, zPortalFront, pinkFrameMat));   // Center pier
  ffGroup.add(boxBounds(6.32, xS, yFF0, 6.28, zPortalBack, zPortalFront, pinkFrameMat));     // Right pier
  // Full-width upper portal fascia lintel beam (Y = 6.28..yFF1, strictly above the 3 piers!)
  ffGroup.add(boxBounds(xParty, xS, 6.28, yFF1, zPortalBack, zPortalFront, pinkFrameMat));
  // Ceiling soffit inside the shaded loggia (strictly Z = zPorch..zPortalBack so zero overlap with portal beam!)
  ffGroup.add(boxBounds(xInP, xInS, yFF1 - 0.12, yFF1, zPorch, zPortalBack, pinkFrameMat));

  // Recessed Pale-Pink First Floor Wall behind the loggia (Z = -2.80..-2.65, strictly between Party & South outer walls!)
  ffGroup.add(boxBounds(xInP, 1.05, yFF0, yFF1, zPorch - DIMS.extWall, zPorch, pinkWallMat));
  ffGroup.add(boxBounds(1.05, 2.75, yFF0, yFF0 + 0.90, zPorch - DIMS.extWall, zPorch, pinkWallMat));
  ffGroup.add(boxBounds(1.05, 2.75, yFF0 + 2.05, yFF1, zPorch - DIMS.extWall, zPorch, pinkWallMat));
  ffGroup.add(boxBounds(2.75, 4.75, yFF0, yFF1, zPorch - DIMS.extWall, zPorch, pinkWallMat));
  ffGroup.add(boxBounds(4.75, 5.95, yFF0, yFF0 + 0.95, zPorch - DIMS.extWall, zPorch, pinkWallMat));
  ffGroup.add(boxBounds(4.75, 5.95, yFF0 + 2.05, yFF1, zPorch - DIMS.extWall, zPorch, pinkWallMat));
  ffGroup.add(boxBounds(5.95, xInS, yFF0, yFF1, zPorch - DIMS.extWall, zPorch, pinkWallMat));

  const ffWinA1 = createFlatFramedWindow(1.66, 1.12, taupeTrimMat, metalMat, glassMat);
  ffWinA1.position.set(1.90, yFF0 + 1.48, zPorch);
  ffGroup.add(ffWinA1);

  const ffWinA2 = createFlatFramedWindow(1.16, 1.08, taupeTrimMat, metalMat, glassMat);
  ffWinA2.position.set(5.35, yFF0 + 1.50, zPorch);
  ffGroup.add(ffWinA2);

  // Side, party & rear walls of First Floor (strictly non-overlapping at all corners!)
  ffGroup.add(boxBounds(xParty, xInP, yFF0, yFF1, zRear, zPortalBack, pinkWallMat));
  ffGroup.add(boxBounds(xInS, xS, yFF0, yFF1, zRear, zPortalBack, pinkWallMat));
  ffGroup.add(boxBounds(xInP, xInS, yFF0, yFF1, zRear, zRear + DIMS.extWall, pinkWallMat));
  ffGroup.add(boxBounds(xInP, xInS, yFF0, yFF0 + 0.02, zRear + 0.15, zPorch - 0.15, floorTileMat, false));
  ffGroup.add(boxBounds(xIntSplit - 0.05, xIntSplit + 0.05, yFF0, yFF1, zRear + 0.15, zPorch - 0.15, intWallMat));
  ffGroup.add(boxBounds(xInP, xInS, yFF0, yFF1, -6.25, -6.15, intWallMat));

  // =========================================================================
  // 4. ROOF SLAB, STEPPED MODERN PARAPET + ELEVATED ROOFTOP SOLAR PV ARRAY!
  // =========================================================================
  const yR0 = DIMS.roofSlabBottom; // 6.90
  const yR1 = DIMS.roofFFL;        // 7.05
  roofGroup.add(boxBounds(xParty, xS, yR0, yR1, zRear, zPortalFront, pinkFrameMat));
  roofGroup.add(boxBounds(0.10, xInS, yR1, yR1 + 0.02, zRear + 0.15, zPortalFront - 0.18, roofFloorMat, false));

  // Stepped Modern Parapet along Front edge (Z = -1.56..-1.38) with cutout black & gold railing bays (Photos 00-03!)
  const pSolidLow = yR1 + 0.35;
  const pSolidHigh = yR1 + 0.92;
  roofGroup.add(boxBounds(xParty, 0.72, yR1, pSolidHigh, zPortalFront - 0.18, zPortalFront, pinkFrameMat));
  roofGroup.add(boxBounds(0.72, 3.92, yR1, pSolidLow, zPortalFront - 0.18, zPortalFront, pinkFrameMat));
  roofGroup.add(boxBounds(3.92, 4.48, yR1, pSolidHigh, zPortalFront - 0.18, zPortalFront, pinkFrameMat));
  roofGroup.add(boxBounds(4.48, 6.18, yR1, pSolidLow, zPortalFront - 0.18, zPortalFront, pinkFrameMat));
  roofGroup.add(boxBounds(6.18, xS, yR1, pSolidHigh, zPortalFront - 0.18, zPortalFront, pinkFrameMat));
  // Taupe coping on stepped parapet
  roofGroup.add(boxBounds(xParty, 0.74, pSolidHigh, pSolidHigh + 0.05, zPortalFront - 0.20, zPortalFront + 0.02, taupeTrimMat));
  roofGroup.add(boxBounds(3.90, 4.50, pSolidHigh, pSolidHigh + 0.05, zPortalFront - 0.20, zPortalFront + 0.02, taupeTrimMat));
  roofGroup.add(boxBounds(6.16, xS + 0.02, pSolidHigh, pSolidHigh + 0.05, zPortalFront - 0.20, zPortalFront + 0.02, taupeTrimMat));
  // Cutout Black & Gold railing inserts in the two front parapet cutouts!
  roofGroup.add(createBlackGoldRailing(0.72, 3.92, pSolidLow, 0.56, zPortalFront - 0.09, metalMat, goldMat, 2));
  roofGroup.add(createBlackGoldRailing(4.48, 6.18, pSolidLow, 0.56, zPortalFront - 0.09, metalMat, goldMat, 1));

  // Side & rear roof parapets — strictly trimmed between front & rear parapets so ZERO corner flickering on left/right faces!
  roofGroup.add(boxBounds(xInS, xS, yR1, yR1 + 0.85, zRear + 0.15, zPortalFront - 0.18, pinkWallMat));
  roofGroup.add(boxBounds(xParty, xS, yR1, yR1 + 0.85, zRear, zRear + 0.15, pinkWallMat));
  roofGroup.add(boxBounds(xParty, xInP, yR1, yR1 + 0.75, zRear + 0.15, zPortalFront - 0.18, pinkWallMat));

  // LARGE ELEVATED ROOFTOP SOLAR PV ARRAY (Signature feature towering above Plot A in Photos 02-03!)
  const solarGroup = new THREE.Group();
  solarGroup.name = 'PlotA_Solar_PV_Array';

  // Galvanized steel elevated frame columns (4 front posts + 4 rear taller posts)
  const postXs = [0.65, 2.45, 4.25, 6.05];
  const zFrontPost = -2.60;
  const zRearPost = -6.20;
  const hFront = 1.05; // top at Y = 8.10
  const hRear = 2.45;  // top at Y = 9.50 (steep ~21° tilt facing West/front, visible from street!)

  for (const px of postXs) {
    solarGroup.add(boxBounds(px - 0.04, px + 0.04, yR1, yR1 + hFront, zFrontPost - 0.04, zFrontPost + 0.04, galvSteelMat));
    solarGroup.add(boxBounds(px - 0.04, px + 0.04, yR1, yR1 + hRear, zRearPost - 0.04, zRearPost + 0.04, galvSteelMat));
  }

  // Tilted panel rack group
  const rackPivot = new THREE.Group();
  rackPivot.position.set(3.35, yR1 + (hFront + hRear) / 2, (zFrontPost + zRearPost) / 2);
  const tiltAngle = Math.atan2(hRear - hFront, Math.abs(zRearPost - zFrontPost)); // tilted toward +Z (West)
  rackPivot.rotation.x = tiltAngle;

  // Longitudinal & transverse galvanized purlins
  const rackW = 5.80;
  const rackD = 4.10;
  for (const pz of [-1.6, -0.55, 0.55, 1.6]) {
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.06, 0.06), galvSteelMat);
    purlin.position.set(0, -0.05, pz);
    rackPivot.add(purlin);
  }
  for (const px of [-2.7, -0.9, 0.9, 2.7]) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, rackD), galvSteelMat);
    rafter.position.set(px, -0.09, 0);
    rackPivot.add(rafter);
  }

  // 2 rows × 5 columns = 10 monocrystalline solar panels (each ~1.10 m × 1.95 m)
  const panelW = 1.08;
  const panelD = 1.92;
  const panelGeo = new THREE.BoxGeometry(panelW, 0.045, panelD);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const panel = new THREE.Mesh(panelGeo, solarMat);
      panel.position.set(-2.28 + col * 1.14, 0.0, -1.00 + row * 2.00);
      panel.castShadow = true;
      panel.receiveShadow = true;
      rackPivot.add(panel);
    }
  }
  solarGroup.add(rackPivot);
  roofGroup.add(solarGroup);

  // Rear overhead water tank on Plot A
  const tankA = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.15, 24), tankMat);
  tankA.position.set(2.0, yR1 + 0.72, -8.25);
  tankA.castShadow = true;
  roofGroup.add(tankA);

  // Batch static geometry per cutaway layer (~8x fewer draw calls & WebGL geometries!)
  optimizeGroup(compoundGroup);
  optimizeGroup(gfGroup);
  optimizeGroup(ffGroup);
  optimizeGroup(roofGroup);

  root.add(compoundGroup, gfGroup, ffGroup, roofGroup);

  return {
    root,
    layers: { compound: compoundGroup, gf: gfGroup, ff: ffGroup, roof: roofGroup },
    setEveningGlow: (intensity) => {
      lampGlassMat.emissiveIntensity = intensity;
    },
  };
}
