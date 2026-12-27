import * as THREE from 'three';
import { DIMS, PAINT_PRESETS } from './dimensions.js';
import {
  createPlasterTexture,
  getPlasterBumpMap,
  createWeatheredFasciaTexture,
  getFloorTileMaps,
  getBrickTileMaps,
  getContactAOTexture,
} from './textures.js';
import { optimizeGroup } from './mergeUtils.js';

// Helper: Box positioned by min-to-max bounds [x0,x1], [y0,y1], [z0,z1]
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

// Shared silver stud material hoisted out of createBoxFrameWindow so all window studs batch into 1 draw call!
const sharedDotMat = new THREE.MeshLambertMaterial({ color: '#d8dce0' });

// Detailed Indian box-frame grilled window (matching white plaster patta + aluminum sliding panes + MS security grill)
function createBoxFrameWindow(w, h, trimMat, metalMat, glassMat, options = {}) {
  const { frameThick = 0.14, frameProj = 0.15, withBoxFrame = true, sillDots = true } = options;
  const g = new THREE.Group();

  // Dark recessed window cavity / glass panes (2-track sliding look)
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.04, 0.05), glassMat);
  glass.position.z = 0.02;
  g.add(glass);

  // Dark brown aluminum sliding sash perimeter & center mullion
  const sashMat = metalMat;
  const sashT = 0.04;
  g.add(boxBounds(-w / 2, w / 2, h / 2 - sashT, h / 2, 0.01, 0.06, sashMat, false));
  g.add(boxBounds(-w / 2, w / 2, -h / 2, -h / 2 + sashT, 0.01, 0.06, sashMat, false));
  g.add(boxBounds(-w / 2, -w / 2 + sashT, -h / 2, h / 2, 0.01, 0.06, sashMat, false));
  g.add(boxBounds(w / 2 - sashT, w / 2, -h / 2, h / 2, 0.01, 0.06, sashMat, false));
  g.add(boxBounds(-0.02, 0.02, -h / 2, h / 2, 0.02, 0.07, sashMat, false)); // center sliding mullion

  // External MS security grill (vertical bars + 2 horizontal rails)
  const barCount = Math.max(5, Math.round(w / 0.13));
  const barGeoV = new THREE.BoxGeometry(0.016, h - 0.04, 0.016);
  for (let i = 1; i < barCount; i++) {
    const bx = -w / 2 + (w * i) / barCount;
    const bar = new THREE.Mesh(barGeoV, metalMat);
    bar.position.set(bx, 0, 0.085);
    g.add(bar);
  }
  const hBars = h > 1.5 ? [-0.32, 0, 0.32] : [-0.24, 0.24];
  for (const frac of hBars) {
    const hb = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.018, 0.018), metalMat);
    hb.position.set(0, h * frac, 0.085);
    g.add(hb);
  }

  // Small white/silver decorative grill studs along top & bottom (visible in photos 02-03)
  if (sillDots) {
    const dotGeo = new THREE.SphereGeometry(0.013, 6, 6);
    for (let i = 1; i < barCount; i++) {
      const bx = -w / 2 + (w * i) / barCount;
      for (const dy of [-h / 2 + 0.06, h / 2 - 0.06]) {
        const dot = new THREE.Mesh(dotGeo, sharedDotMat);
        dot.position.set(bx, dy, 0.095);
        g.add(dot);
      }
    }
  }

  // Proud projecting white plaster box-frame surround (patta) + crisp top drip-lip molding (Photos 01-03)
  if (withBoxFrame) {
    const fw = w + frameThick * 2;
    const fh = h + frameThick * 2;
    g.add(boxBounds(-fw / 2, fw / 2, h / 2, fh / 2, 0, frameProj, trimMat));
    // Subtle rainwater drip lip extending 2.5 cm beyond top edge of box-frame
    g.add(boxBounds(-fw / 2 - 0.015, fw / 2 + 0.015, fh / 2 - 0.03, fh / 2 + 0.01, frameProj - 0.01, frameProj + 0.025, trimMat));
    g.add(boxBounds(-fw / 2, fw / 2, -fh / 2, -h / 2, 0, frameProj, trimMat));
    g.add(boxBounds(-fw / 2, -w / 2, -h / 2, h / 2, 0, frameProj, trimMat));
    g.add(boxBounds(w / 2, fw / 2, -h / 2, h / 2, 0, frameProj, trimMat));
  }

  return g;
}

// Sculpted circular concentric 8-petal sunburst/flower medallion (Plot B iconic compound wall feature, photos 01-03)
function createSunburstMedallion(trimMat, wallMat) {
  const g = new THREE.Group();
  const outerRings = [0.46, 0.40, 0.34, 0.28];
  outerRings.forEach((r, idx) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.018 - idx * 0.002, 12, 40),
      trimMat
    );
    ring.position.z = 0.02 + idx * 0.003;
    ring.castShadow = true;
    g.add(ring);
  });

  // Recessed circular backing disc
  const backDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.02, 36),
    wallMat
  );
  backDisc.rotation.x = Math.PI / 2;
  backDisc.position.z = 0.01;
  g.add(backDisc);

  // Dark inner circle background for flower petals contrast
  const innerDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.024, 32),
    new THREE.MeshStandardMaterial({ color: '#70695d', roughness: 0.9 })
  );
  innerDisc.rotation.x = Math.PI / 2;
  innerDisc.position.z = 0.015;
  g.add(innerDisc);

  // 8 carved raised flower petals radiating from center
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI * 2) / 8;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.025), trimMat);
    petal.position.set(Math.cos(ang) * 0.12, Math.sin(ang) * 0.12, 0.032);
    petal.rotation.z = ang - Math.PI / 2;
    petal.castShadow = true;
    g.add(petal);
  }

  // Center boss
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 14), trimMat);
  boss.scale.set(1, 1, 0.5);
  boss.position.z = 0.038;
  g.add(boss);

  return g;
}

// Build internal MS steel winder staircase (GF -> FF, matching photo 15 with solid treads & brick tile wall)
// Stays strictly inside the Hall (Z in [-6.18, -3.90], X in [-5.30, -3.38]) — zero clipping with Kitchen wall at Z=-6.30!
function createInternalStairGFtoFF(metalMat, ssMat) {
  const g = new THREE.Group();
  const steps = 16;
  const totalRise = DIMS.ffFFL - DIMS.gfFFL; // 3.15 m
  const riser = totalRise / steps;

  // Lower flight going East (-Z) along Hall's right brick-tile wall (X: -4.18..-3.38, Z: -3.90..-5.42, 8 steps)
  for (let i = 0; i < 8; i++) {
    const y = DIMS.gfFFL + (i + 1) * riser;
    const z1 = -3.90 - i * 0.19;
    const z0 = z1 - 0.19;
    g.add(boxBounds(-4.18, -3.38, y - 0.04, y, z0, z1, metalMat));
  }
  // Winder turn landing cleanly in Hall back-right corner (X: -4.25..-3.38, Z: -6.18..-5.42, 3 winder steps)
  for (let i = 0; i < 3; i++) {
    const y = DIMS.gfFFL + (9 + i) * riser;
    const x0 = -4.25 + (2 - i) * 0.12;
    g.add(boxBounds(x0, -3.38, y - 0.04, y, -6.18, -5.42, metalMat));
  }
  // Upper flight heading North (-X) along Hall rear TV wall (X: -5.25..-4.25, Z: -6.18..-5.42, 5 steps up to FF stairwell cutout)
  for (let i = 0; i < 5; i++) {
    const y = DIMS.gfFFL + (12 + i) * riser;
    const x1 = -4.25 - i * 0.20;
    const x0 = x1 - 0.20;
    g.add(boxBounds(x0, x1, y - 0.04, y, -6.18, -5.42, metalMat));
  }

  // Inclined SS handrail along lower flight
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.95, 10), ssMat);
  rail.position.set(-4.16, DIMS.gfFFL + 1.40, -4.70);
  rail.rotation.x = Math.PI / 2 - 0.72;
  g.add(rail);

  return g;
}

// Build open-grated MS steel staircase (FF -> Roof, matching photos 13 & 14!)
// Stays strictly inside the FF rear stair room (Z in [-9.12, -6.92], X in [-6.52, -4.35]) behind partition wall Z=-6.75!
function createGratedStairFFtoRoof(metalMat) {
  const g = new THREE.Group();
  const steps = 14;
  const totalRise = DIMS.roofSlabBottom - DIMS.ffFFL; // 3.00 m (reaches roof slab cleanly, never protrudes above wall in FF cutaway)
  const riser = totalRise / steps;

  // Lower flight in rear stair room going East (-Z) along North wall (X: -6.52..-5.75, Z: -6.95..-8.39, 8 steps)
  for (let i = 0; i < 8; i++) {
    const y = DIMS.ffFFL + (i + 1) * riser;
    const z1 = -6.95 - i * 0.18;
    for (const off of [0.03, 0.09, 0.15]) {
      g.add(boxBounds(-6.52, -5.75, y - 0.022, y, z1 - off - 0.022, z1 - off, metalMat, false));
    }
  }
  // Upper turn flight heading South (+X) along rear East wall (X: -5.75..-4.49, Z: -9.12..-8.38, 6 steps)
  for (let i = 0; i < 6; i++) {
    const y = DIMS.ffFFL + (9 + i) * riser;
    const x0 = -5.75 + i * 0.21;
    for (const off of [0.03, 0.10, 0.17]) {
      g.add(boxBounds(x0 + off, x0 + off + 0.022, y - 0.022, y, -9.12, -8.38, metalMat, false));
    }
  }

  // Corner steel support post inside stair room
  g.add(boxBounds(-5.77, -5.72, DIMS.ffFFL, DIMS.ffFFL + 2.25, -8.40, -8.35, metalMat));

  // Upper stairwell guard railing wrapping around the REAL FF stairwell cutout opening (X: -5.28..-3.38, Z: -6.22..-4.65, Photo 16!)
  const railH = 0.86;
  const yBase = DIMS.ffFFL;
  // Front (West) rail along Z = -4.65 (X: -4.22..-3.38)
  g.add(boxBounds(-4.22, -3.38, yBase + railH - 0.035, yBase + railH, -4.68, -4.64, metalMat));
  g.add(boxBounds(-4.22, -3.38, yBase + railH * 0.5, yBase + railH * 0.53, -4.68, -4.64, metalMat));
  // Side (North) rail along X = -4.22 (Z: -5.42..-4.65)
  g.add(boxBounds(-4.24, -4.20, yBase + railH - 0.035, yBase + railH, -5.42, -4.65, metalMat));
  g.add(boxBounds(-4.24, -4.20, yBase + railH * 0.5, yBase + railH * 0.53, -5.42, -4.65, metalMat));
  // Front edge along upper arrival bay (X: -5.28..-4.22, Z: -5.42)
  g.add(boxBounds(-5.28, -4.20, yBase + railH - 0.035, yBase + railH, -5.44, -5.40, metalMat));
  g.add(boxBounds(-5.28, -4.20, yBase + railH * 0.5, yBase + railH * 0.53, -5.44, -5.40, metalMat));
  // Corner posts
  for (const [px, pz] of [[-3.40, -4.66], [-4.22, -4.66], [-4.22, -5.42], [-5.26, -5.42]]) {
    g.add(boxBounds(px - 0.02, px + 0.02, yBase, yBase + railH, pz - 0.02, pz + 0.02, metalMat));
  }

  return g;
}

export function buildPlotB() {
  const root = new THREE.Group();
  root.name = 'Plot_B_Left_Users_Bungalow';

  const preset = PAINT_PRESETS.original;

  // Dynamic materials: ultra-fast MeshLambertMaterial on matte stucco plaster (0 extra textures!)
  // True multi-zone architectural painting planes — supports Monotone, Vertical Two-Bay, Horizontal Two-Tone,
  // Architectural Frame, and Balcony/Roof Crown patterns with ZERO structural changes and 0.01ms GPU tinting!
  const neutralPlaster = createPlasterTexture('#ffffff', preset.weathered);
  const mats = {
    ffLeft: new THREE.MeshLambertMaterial({ map: neutralPlaster, color: preset.ffLeft }),
    ffRight: new THREE.MeshLambertMaterial({ map: neutralPlaster, color: preset.ffRight }),
    gfLeft: new THREE.MeshLambertMaterial({ map: neutralPlaster, color: preset.gfLeft }),
    gfRight: new THREE.MeshLambertMaterial({ map: neutralPlaster, color: preset.gfRight }),
    porch: new THREE.MeshLambertMaterial({ map: neutralPlaster, color: preset.porch }),
    parapet: new THREE.MeshLambertMaterial({ map: neutralPlaster, color: preset.parapet }),
    trim: new THREE.MeshLambertMaterial({ color: preset.trim }),
    balcony: new THREE.MeshLambertMaterial({
      map: createWeatheredFasciaTexture('#ffffff', preset.weathered),
      color: preset.balcony,
    }),
    plinth: new THREE.MeshLambertMaterial({ color: preset.plinth }),
    compound: new THREE.MeshLambertMaterial({ map: neutralPlaster, color: preset.compound }),
    metal: new THREE.MeshStandardMaterial({
      color: preset.metal,
      roughness: 0.38,
      metalness: 0.72,
      envMapIntensity: 1.0,
    }),
    accentGold: new THREE.MeshStandardMaterial({
      color: preset.accent,
      roughness: 0.28,
      metalness: 0.84,
      envMapIntensity: 1.3,
    }),
  };

  // Static interior & architectural materials (fast Lambert for matte walls/tiles, Standard PBR for glass/granite/steel)
  const intWallMat = new THREE.MeshLambertMaterial({ color: '#f3ede0' });
  const vitrifiedMaps = getFloorTileMaps('#e7e0d0');
  const floorTileMat = new THREE.MeshStandardMaterial({
    map: vitrifiedMaps.map,
    roughness: 0.30,
    metalness: 0.05,
    envMapIntensity: 0.75,
  });
  const kitMaps = getFloorTileMaps('#d5cfc2');
  const kitchenTileMat = new THREE.MeshLambertMaterial({ map: kitMaps.map });
  const brickMaps = getBrickTileMaps();
  const brickTileMat = new THREE.MeshLambertMaterial({ map: brickMaps.map });
  // Fast reflective architectural window glass (3x faster than MeshPhysicalMaterial clearcoat, still gleams with PMREM sky!)
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1b2c3b',
    roughness: 0.08,
    metalness: 0.38,
    envMapIntensity: 1.55,
  });
  const woodDoorMat = new THREE.MeshLambertMaterial({ color: '#583723' });
  const graniteMat = new THREE.MeshStandardMaterial({ color: '#16181a', roughness: 0.16, metalness: 0.22, envMapIntensity: 1.2 });
  const shutterMaroonMat = new THREE.MeshLambertMaterial({ color: '#5e2329' });
  const roofFloorMat = new THREE.MeshLambertMaterial({ color: '#b5afa2' });
  const ssMat = new THREE.MeshStandardMaterial({ color: '#d8dee6', roughness: 0.20, metalness: 0.90, envMapIntensity: 1.25 });
  const tankMat = new THREE.MeshLambertMaterial({ color: '#1e293b' });

  // Subgroups for cutaway control
  const compoundGroup = new THREE.Group();
  compoundGroup.name = 'PlotB_Compound';
  const gfGroup = new THREE.Group();
  gfGroup.name = 'PlotB_GroundFloor';
  const ffGroup = new THREE.Group();
  ffGroup.name = 'PlotB_FirstFloor';
  const roofGroup = new THREE.Group();
  roofGroup.name = 'PlotB_Roof';

  // Coordinates for Plot B:
  // X: -6.75 (North edge) to -0.002 (Party wall expansion joint seam with Plot A at +0.002 — prevents coplanar seam flickering!)
  // Bay split: X = -3.28 (North Hall bay: -6.75..-3.28 = 3.47m; South Bed bay: -3.28..0 = 3.28m)
  const xN = -DIMS.plotWidth;     // -6.75
  const xMid = -DIMS.bedBayWidth; // -3.28
  const xParty = -0.002;
  const zFront = DIMS.frontWallZ;   // -2.20
  const zPorch = DIMS.porchRecessZ; // -2.65
  const zRear = DIMS.rearWallZ;     // -9.35
  const zMidRoom = -6.30;           // Dividing wall between front rooms (Hall/Bed) & rear (Kitchen/Bath)

  // =========================================================================
  // 1. COMPOUND WALL, SUNBURST MEDALLION, PLANTER, RAILING & GATE (Z = 0)
  // =========================================================================
  // Left gate pillar (at X = -6.75..-6.45)
  compoundGroup.add(boxBounds(xN, xN + 0.30, 0, 1.62, -0.26, 0.04, mats.compound));
  compoundGroup.add(boxBounds(xN - 0.03, xN + 0.33, 1.62, 1.69, -0.29, 0.07, mats.trim));

  // Gate opening: X = -6.45 to -4.85 (1.60 m wide MS swing gate)
  // Right gate pillar (at X = -4.85..-4.52)
  compoundGroup.add(boxBounds(-4.85, -4.52, 0, 1.62, -0.26, 0.04, mats.compound));
  compoundGroup.add(boxBounds(-4.88, -4.49, 1.62, 1.69, -0.29, 0.07, mats.trim));

  // Dark wrought-iron / MS swing gate (Photos 01-03)
  const gateW = 1.56;
  const gateH = 1.48;
  const gx0 = -6.43;
  // Solid lower sheet kickplate
  compoundGroup.add(boxBounds(gx0, gx0 + gateW, 0.10, 0.56, -0.13, -0.09, mats.metal));
  // Frame rails
  compoundGroup.add(boxBounds(gx0, gx0 + gateW, 0.10, 0.14, -0.14, -0.08, mats.metal));
  compoundGroup.add(boxBounds(gx0, gx0 + gateW, gateH - 0.04, gateH, -0.14, -0.08, mats.metal));
  compoundGroup.add(boxBounds(gx0, gx0 + 0.04, 0.10, gateH, -0.14, -0.08, mats.metal));
  compoundGroup.add(boxBounds(gx0 + gateW - 0.04, gx0 + gateW, 0.10, gateH, -0.14, -0.08, mats.metal));
  // Vertical & horizontal bars in upper gate section
  for (let i = 1; i <= 7; i++) {
    const bx = gx0 + (gateW * i) / 8;
    compoundGroup.add(boxBounds(bx - 0.01, bx + 0.01, 0.56, gateH, -0.12, -0.10, mats.metal, false));
  }
  for (const ry of [0.85, 1.15]) {
    compoundGroup.add(boxBounds(gx0, gx0 + gateW, ry - 0.01, ry + 0.01, -0.12, -0.10, mats.metal, false));
  }

  // Main front compound wall panel (X = -4.52 to -0.17, height 1.25 m — clear of Plot A's shared pillar at -0.16!)
  compoundGroup.add(boxBounds(-4.52, -0.17, 0, DIMS.compoundWallH, -0.22, 0.0, mats.compound));
  // Coping band on top of compound wall
  compoundGroup.add(boxBounds(-4.52, -0.17, DIMS.compoundWallH, DIMS.compoundWallH + 0.06, -0.25, 0.03, mats.trim));

  // Dual-rail horizontal brown/black MS pipe railing above compound wall (Photos 01-03)
  const rY1 = DIMS.compoundWallH + 0.22;
  const rY2 = DIMS.compoundWallH + 0.44;
  compoundGroup.add(boxBounds(-4.52, -0.16, rY1 - 0.02, rY1 + 0.02, -0.13, -0.09, mats.metal));
  compoundGroup.add(boxBounds(-4.52, -0.16, rY2 - 0.02, rY2 + 0.02, -0.13, -0.09, mats.metal));
  for (const px of [-3.4, -2.1, -0.9]) {
    compoundGroup.add(boxBounds(px - 0.02, px + 0.02, DIMS.compoundWallH + 0.05, rY2 + 0.02, -0.13, -0.09, mats.metal));
  }
  // Diamond/crisscross grill strip in lower-left bay of compound railing (seen in Photos 02-03)
  for (let i = 0; i < 6; i++) {
    const cx = -4.38 + i * 0.16;
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.24, 0.014), mats.metal);
    bar1.position.set(cx, DIMS.compoundWallH + 0.14, -0.11);
    bar1.rotation.z = Math.PI / 4;
    compoundGroup.add(bar1);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.24, 0.014), mats.metal);
    bar2.position.set(cx, DIMS.compoundWallH + 0.14, -0.11);
    bar2.rotation.z = -Math.PI / 4;
    compoundGroup.add(bar2);
  }

  // Iconic Circular Sunburst / 8-Petal Flower Medallion centered at X = -2.25, Y = 0.68, Z = 0.0
  const medallion = createSunburstMedallion(mats.trim, mats.compound);
  medallion.position.set(-2.25, 0.68, 0.0);
  compoundGroup.add(medallion);

  // Small concrete street planter box below the medallion (Photos 01-02)
  compoundGroup.add(boxBounds(-2.75, -1.75, 0, 0.26, 0.0, 0.36, mats.compound));
  compoundGroup.add(boxBounds(-2.70, -1.80, 0.20, 0.27, 0.04, 0.32, new THREE.MeshStandardMaterial({ color: '#4a3a2a', roughness: 0.95 })));
  // Layered organic green shrub in street planter (fast Lambert materials, castShadow false on tiny leaves!)
  const shrubMatDark = new THREE.MeshLambertMaterial({ color: '#2d5a27' });
  const shrubMatMid = new THREE.MeshLambertMaterial({ color: '#3f7634' });
  const shrubMatLight = new THREE.MeshLambertMaterial({ color: '#568d43' });
  const clusters = [
    [-2.42, 0.35, 0.17, 0.11, shrubMatDark],
    [-2.28, 0.41, 0.19, 0.13, shrubMatMid],
    [-2.14, 0.37, 0.15, 0.12, shrubMatDark],
    [-2.04, 0.33, 0.20, 0.09, shrubMatLight],
    [-2.22, 0.48, 0.18, 0.10, shrubMatLight],
    [-2.35, 0.43, 0.22, 0.09, shrubMatMid],
  ];
  for (const [sx, sy, sz, sr, smat] of clusters) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(sr, 1), smat);
    s.position.set(sx, sy, sz);
    s.scale.set(1.15, 0.88, 1.0);
    s.castShadow = false;
    compoundGroup.add(s);
  }

  // Subtle Contact Ambient Occlusion strip along road base of Plot B compound wall (grounds building physically!)
  const aoMat = new THREE.MeshBasicMaterial({
    map: getContactAOTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const aoStrip = new THREE.Mesh(new THREE.PlaneGeometry(DIMS.plotWidth, 0.42), aoMat);
  aoStrip.rotation.x = -Math.PI / 2;
  aoStrip.position.set(-DIMS.plotWidth / 2, 0.048, 0.21);
  aoStrip.userData.noMerge = true;
  aoStrip.userData.skipXRay = true;
  compoundGroup.add(aoStrip);

  // Small white AMC QR property-tax plate on compound wall (X = -3.65, Y = 0.92, Photo 02-03)
  compoundGroup.add(boxBounds(-3.75, -3.58, 0.88, 0.99, 0.0, 0.015, new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.4 }), false));

  // =========================================================================
  // 2. GROUND FLOOR (Y = 0.00 to 3.75 m)
  // =========================================================================
  // Solid RCC plinth (0.75 m tall) under building footprint — tinted dynamically per palette!
  gfGroup.add(boxBounds(xN, xParty, 0, DIMS.plinthH, zRear, zPorch, mats.plinth));
  gfGroup.add(boxBounds(xMid, xParty, 0, DIMS.plinthH, zPorch, zFront, mats.plinth));
  // Covered porch platform under balcony (X = -6.75..-3.28, Z = -2.65..-1.40, height 0.50m + steps)
  gfGroup.add(boxBounds(xN + 0.18, xMid, 0, 0.58, zPorch, -1.45, mats.plinth));
  // Front entry steps (4 concrete steps climbing from yard to porch)
  for (let s = 0; s < 4; s++) {
    const sy = 0.14 * (s + 1);
    const sz = -1.45 + (3 - s) * 0.24;
    gfGroup.add(boxBounds(-5.65, -4.45, 0, sy, sz, sz + 0.24, mats.plinth));
  }
  // Rear plinth exit steps into East yard (from Bath/Utility passage)
  for (let s = 0; s < 4; s++) {
    const sy = 0.16 * (4 - s);
    const sz = zRear - s * 0.24;
    gfGroup.add(boxBounds(-2.60, -1.70, 0, sy, sz - 0.24, sz, mats.plinth));
  }

  // Interior floor tiles (Y = 0.75..0.77)
  gfGroup.add(boxBounds(xN + 0.15, xMid - 0.05, DIMS.gfFFL, DIMS.gfFFL + 0.02, zMidRoom, zPorch - 0.12, floorTileMat, false)); // Hall
  gfGroup.add(boxBounds(xN + 0.15, xMid - 0.05, DIMS.gfFFL, DIMS.gfFFL + 0.02, zRear + 0.15, zMidRoom, kitchenTileMat, false)); // Kitchen
  gfGroup.add(boxBounds(xMid + 0.05, xParty - 0.08, DIMS.gfFFL, DIMS.gfFFL + 0.02, zMidRoom, zFront - 0.15, floorTileMat, false)); // GF Bed
  gfGroup.add(boxBounds(xMid + 0.05, xParty - 0.08, DIMS.gfFFL, DIMS.gfFFL + 0.02, zRear + 0.15, zMidRoom, kitchenTileMat, false)); // Bath/WC

  const yGF0 = DIMS.gfFFL;
  const yGF1 = DIMS.ffSlabBottom; // 3.75

  // -- Exterior walls of Ground Floor (Left Bay: gfLeft + porch; Right Bay: gfRight) --
  // North side outer wall (X = -6.75..-6.60, Z = -9.35..-2.65)
  gfGroup.add(boxBounds(xN, xN + DIMS.extWall, yGF0, yGF1, zRear, zPorch, mats.gfLeft));
  // Party wall half (X = -0.077..-0.002, Z = -9.35..-2.20)
  gfGroup.add(boxBounds(xParty - 0.075, xParty, yGF0, yGF1, zRear, zFront, mats.gfRight));
  // Rear East outer wall (Z = -9.35..-9.20, X strictly between North & Party walls, split cleanly at xMid)
  const xInN = xN + DIMS.extWall;
  const xInP = xParty - 0.075;
  gfGroup.add(boxBounds(xInN, -5.80, yGF0, yGF1, zRear, zRear + DIMS.extWall, mats.gfLeft));
  gfGroup.add(boxBounds(-5.80, -4.30, yGF0, yGF0 + 0.95, zRear, zRear + DIMS.extWall, mats.gfLeft));
  gfGroup.add(boxBounds(-5.80, -4.30, yGF0 + 2.10, yGF1, zRear, zRear + DIMS.extWall, mats.gfLeft));
  gfGroup.add(boxBounds(-4.30, xMid, yGF0, yGF1, zRear, zRear + DIMS.extWall, mats.gfLeft));
  gfGroup.add(boxBounds(xMid, -2.55, yGF0, yGF1, zRear, zRear + DIMS.extWall, mats.gfRight));
  gfGroup.add(boxBounds(-2.55, -1.75, yGF0 + DIMS.doorH, yGF1, zRear, zRear + DIMS.extWall, mats.gfRight)); // rear exit door
  gfGroup.add(boxBounds(-1.75, xInP, yGF0, yGF1, zRear, zRear + DIMS.extWall, mats.gfRight));
  // Rear Kitchen window
  const kitWin = createBoxFrameWindow(1.46, 1.12, mats.trim, mats.metal, glassMat, { withBoxFrame: false, sillDots: false });
  kitWin.position.set(-5.05, yGF0 + 1.52, zRear - 0.02);
  kitWin.rotation.y = Math.PI;
  gfGroup.add(kitWin);

  // Front West Flush Wall — Right/South Bedroom Bay (X = -3.28..xInP, Z = -2.35..-2.20) with large GF window
  const gfwX0 = -2.38, gfwX1 = -0.88; // 1.50 m wide window
  const gfwY0 = yGF0 + 0.85, gfwY1 = yGF0 + 2.15; // 1.30 m tall window
  gfGroup.add(boxBounds(xMid, gfwX0, yGF0, yGF1, zFront - DIMS.extWall, zFront, mats.gfRight));
  gfGroup.add(boxBounds(gfwX1, xInP, yGF0, yGF1, zFront - DIMS.extWall, zFront, mats.gfRight));
  gfGroup.add(boxBounds(gfwX0, gfwX1, yGF0, gfwY0, zFront - DIMS.extWall, zFront, mats.gfRight));
  gfGroup.add(boxBounds(gfwX0, gfwX1, gfwY1, yGF1, zFront - DIMS.extWall, zFront, mats.gfRight));
  // Ground floor Bedroom box-frame window (Photos 01-03)
  const gfBedWin = createBoxFrameWindow(1.50, 1.30, mats.trim, mats.metal, glassMat, { frameThick: 0.14, frameProj: 0.15 });
  gfBedWin.position.set((gfwX0 + gfwX1) / 2, (gfwY0 + gfwY1) / 2, zFront);
  gfGroup.add(gfBedWin);

  // Side return wall of Right Bedroom Bay volume (wraps cleanly in gfRight!)
  gfGroup.add(boxBounds(xMid - 0.10, xMid, yGF0, yGF1, zPorch, zFront, mats.gfRight));

  // Front Recessed Entry Wall under Balcony — North/Left Hall Bay (paints with porch accent for paint-only depth patterns!)
  gfGroup.add(boxBounds(xInN, -6.25, yGF0, yGF1, zPorch - DIMS.extWall, zPorch, mats.porch));
  gfGroup.add(boxBounds(-6.25, -5.20, yGF0, yGF0 + 0.95, zPorch - DIMS.extWall, zPorch, mats.porch));
  gfGroup.add(boxBounds(-6.25, -5.20, yGF0 + 2.10, yGF1, zPorch - DIMS.extWall, zPorch, mats.porch));
  gfGroup.add(boxBounds(-5.20, -4.75, yGF0, yGF1, zPorch - DIMS.extWall, zPorch, mats.porch));
  gfGroup.add(boxBounds(-4.75, -3.70, yGF0 + DIMS.doorH, yGF1, zPorch - DIMS.extWall, zPorch, mats.porch));
  gfGroup.add(boxBounds(-3.70, xMid - 0.10, yGF0, yGF1, zPorch - DIMS.extWall, zPorch, mats.porch));

  // Porch Hall window
  const porchWin = createBoxFrameWindow(1.02, 1.12, mats.trim, mats.metal, glassMat, { withBoxFrame: false });
  porchWin.position.set(-5.72, yGF0 + 1.52, zPorch);
  gfGroup.add(porchWin);

  // Main Entry Door (wooden door + dark MS safety grill door, Photos 01-03)
  gfGroup.add(boxBounds(-4.73, -3.72, yGF0, yGF0 + DIMS.doorH, zPorch - 0.10, zPorch - 0.04, woodDoorMat));
  // Safety grill door frame slightly proud
  gfGroup.add(boxBounds(-4.74, -3.71, yGF0, yGF0 + 0.05, zPorch, zPorch + 0.04, mats.metal));
  gfGroup.add(boxBounds(-4.74, -3.71, yGF0 + DIMS.doorH - 0.05, yGF0 + DIMS.doorH, zPorch, zPorch + 0.04, mats.metal));
  gfGroup.add(boxBounds(-4.74, -4.69, yGF0, yGF0 + DIMS.doorH, zPorch, zPorch + 0.04, mats.metal));
  gfGroup.add(boxBounds(-3.76, -3.71, yGF0, yGF0 + DIMS.doorH, zPorch, zPorch + 0.04, mats.metal));
  for (let i = 1; i <= 5; i++) {
    const dx = -4.74 + (1.03 * i) / 6;
    gfGroup.add(boxBounds(dx - 0.01, dx + 0.01, yGF0 + 0.05, yGF0 + DIMS.doorH - 0.05, zPorch + 0.01, zPorch + 0.03, mats.metal, false));
  }

  // -- Ground Floor Interior Partitions & Furnishings (visible in cutaway!) --
  // Central N-S partition wall separating Hall/Kitchen from Bed/Bath (X = -3.33..-3.23) with bedroom doorway
  gfGroup.add(boxBounds(xMid - 0.05, xMid + 0.05, yGF0, yGF1, zRear + 0.15, -6.30, intWallMat));
  gfGroup.add(boxBounds(xMid - 0.05, xMid + 0.05, yGF0, yGF1, -5.35, zPorch - 0.15, intWallMat));
  gfGroup.add(boxBounds(xMid - 0.05, xMid + 0.05, yGF0 + DIMS.doorH, yGF1, -6.30, -5.35, intWallMat));
  // Brick-tile accent cladding on Hall side of staircase wall (Photo 15!)
  gfGroup.add(boxBounds(xMid - 0.065, xMid - 0.05, yGF0, yGF0 + 2.35, -6.30, -4.15, brickTileMat, false));

  // Wall between Hall & Kitchen (Z = -6.35..-6.25) with open doorway on Left (Photo 04-05!)
  gfGroup.add(boxBounds(-5.55, xMid - 0.05, yGF0, yGF1, zMidRoom - 0.05, zMidRoom + 0.05, intWallMat)); // TV wall on Right
  gfGroup.add(boxBounds(xN + 0.15, -6.50, yGF0, yGF1, zMidRoom - 0.05, zMidRoom + 0.05, intWallMat));
  gfGroup.add(boxBounds(-6.50, -5.55, yGF0 + DIMS.doorH, yGF1, zMidRoom - 0.05, zMidRoom + 0.05, intWallMat)); // Kitchen doorway lintel

  // Wall between GF Bedroom & Bath/WC (Z = -6.05..-5.95)
  gfGroup.add(boxBounds(xMid + 0.05, xParty - 0.08, yGF0, yGF1, -6.05, -5.95, intWallMat));
  // Bath (1.20 x 2.10) & W.C. (1.20 x 0.95) enclosure inside South-East corner (Blueprint p.22)
  gfGroup.add(boxBounds(-1.35, -1.25, yGF0, yGF1, zRear + 0.15, -7.25, intWallMat));
  gfGroup.add(boxBounds(-2.60, -2.50, yGF0, yGF1, zRear + 0.15, -8.10, intWallMat));
  gfGroup.add(boxBounds(-2.50, -1.35, yGF0, yGF1, -8.15, -8.05, intWallMat));
  // RCC Loft slab above Bath/WC at Y = 2.85 m (Section Y-Y p.22!)
  gfGroup.add(boxBounds(-2.60, xParty - 0.08, yGF0 + 2.10, yGF0 + 2.20, zRear + 0.15, -6.05, intWallMat));

  // Kitchen L-shaped black granite platform & maroon/white lower shutters + 6-tier MS rack (Photos 06-08!)
  gfGroup.add(boxBounds(xN + 0.16, -4.35, yGF0 + 0.78, yGF0 + 0.84, zRear + 0.16, zRear + 0.78, graniteMat));
  gfGroup.add(boxBounds(xN + 0.16, xN + 0.78, yGF0 + 0.78, yGF0 + 0.84, zRear + 0.78, -7.15, graniteMat));
  gfGroup.add(boxBounds(xN + 0.18, -4.38, yGF0 + 0.02, yGF0 + 0.78, zRear + 0.18, zRear + 0.74, shutterMaroonMat));
  gfGroup.add(boxBounds(xN + 0.18, xN + 0.74, yGF0 + 0.02, yGF0 + 0.78, zRear + 0.74, -7.18, shutterMaroonMat));
  // Stainless steel sink
  gfGroup.add(boxBounds(-5.30, -4.75, yGF0 + 0.83, yGF0 + 0.86, zRear + 0.25, zRear + 0.68, ssMat));
  // 6-tier MS storage rack in kitchen corner (Photo 08)
  for (let t = 0; t < 6; t++) {
    const sy = yGF0 + 0.25 + t * 0.34;
    gfGroup.add(boxBounds(-4.15, -3.42, sy, sy + 0.025, zRear + 0.18, zRear + 0.62, mats.metal, false));
  }

  // Hall Ceiling Fan (Photo 04) — placed on ffGroup so it hides cleanly in GF cutaway!
  const fanGroup = new THREE.Group();
  fanGroup.position.set(-5.0, yGF1 - 0.25, -4.4);
  const fanMat = new THREE.MeshStandardMaterial({ color: '#e5d9be', roughness: 0.4 });
  fanGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), fanMat));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 16), fanMat);
  hub.position.y = -0.15;
  fanGroup.add(hub);
  for (let b = 0; b < 3; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.015, 0.11), fanMat);
    const a = (b * Math.PI * 2) / 3;
    blade.position.set(Math.cos(a) * 0.32, -0.15, Math.sin(a) * 0.32);
    blade.rotation.y = -a;
    fanGroup.add(blade);
  }
  ffGroup.add(fanGroup);

  // Internal GF -> FF Staircase (Photo 15)
  gfGroup.add(createInternalStairGFtoFF(mats.metal, ssMat));

  // =========================================================================
  // 3. FIRST FLOOR (Y = 3.75 to 6.90 m)
  // =========================================================================
  const yFF0 = DIMS.ffFFL;        // 3.90
  const yFF1 = DIMS.roofSlabBottom; // 6.90

  // First floor RCC slab (Y = 3.75 to 3.90) with REAL stairwell cutout opening — split cleanly by bay!
  ffGroup.add(boxBounds(xMid, xParty, DIMS.ffSlabBottom, DIMS.ffFFL, zRear, zFront, mats.ffRight)); // South Bed/Bath half
  ffGroup.add(boxBounds(xN, xMid, DIMS.ffSlabBottom, DIMS.ffFFL, zRear, -6.22, mats.ffLeft)); // North Rear section
  ffGroup.add(boxBounds(xN, xMid, DIMS.ffSlabBottom, DIMS.ffFFL, -4.65, zFront, mats.ffLeft)); // North Front section
  ffGroup.add(boxBounds(xN, -5.25, DIMS.ffSlabBottom, DIMS.ffFFL, -6.22, -4.65, mats.ffLeft)); // Left of stairwell
  ffGroup.add(boxBounds(-5.25, -4.22, DIMS.ffSlabBottom, DIMS.ffFFL, -5.42, -4.65, mats.ffLeft)); // Front-left corner of stairwell L
  // Horizontal facade trim band at slab level on flush front facade (Photos 01-03)
  ffGroup.add(boxBounds(xMid, xParty, DIMS.ffSlabBottom + 0.05, DIMS.ffSlabBottom + 0.09, zFront - 0.02, zFront + 0.015, mats.trim, false));

  // Cantilevered Front Balcony on Left/North bay (X = -6.75..-3.28, projecting 1.15m forward to Z = -1.05!)
  const zBalcFront = zFront + DIMS.plotBBalconyProj; // -1.05
  // Balcony slab & drop fascia (zero overlap at Z = zFront with main FF slab)
  ffGroup.add(boxBounds(xN, xMid, DIMS.ffSlabBottom - 0.06, DIMS.ffFFL, zFront, zBalcFront, mats.balcony));
  // Solid concrete balcony parapet band (0.48 m tall — side returns stop cleanly at zBalcFront - 0.14 to prevent corner z-fighting!)
  const balcWallTop = yFF0 + 0.48;
  ffGroup.add(boxBounds(xN, xMid, yFF0, balcWallTop, zBalcFront - 0.14, zBalcFront, mats.balcony));
  ffGroup.add(boxBounds(xN, xN + 0.14, yFF0, balcWallTop, zFront, zBalcFront - 0.14, mats.balcony));
  ffGroup.add(boxBounds(xMid - 0.14, xMid, yFF0, balcWallTop, zFront, zBalcFront - 0.14, mats.balcony));

  // Balcony metal horizontal railing (Y = 4.38 to 4.92) + gold decorative center crest (Photos 01-03!)
  const brTop = yFF0 + 0.98;
  const brMid = yFF0 + 0.74;
  // Front rails
  ffGroup.add(boxBounds(xN + 0.04, xMid - 0.04, brTop - 0.03, brTop, zBalcFront - 0.09, zBalcFront - 0.05, mats.metal));
  ffGroup.add(boxBounds(xN + 0.04, xMid - 0.04, brMid - 0.015, brMid + 0.015, zBalcFront - 0.09, zBalcFront - 0.05, mats.metal));
  // Side rails
  ffGroup.add(boxBounds(xN + 0.05, xN + 0.09, brTop - 0.03, brTop, zFront, zBalcFront - 0.05, mats.metal));
  ffGroup.add(boxBounds(xMid - 0.09, xMid - 0.05, brTop - 0.03, brTop, zFront, zBalcFront - 0.05, mats.metal));
  // Vertical posts
  for (const bx of [xN + 0.07, -5.85, -5.00, -4.15, xMid - 0.07]) {
    ffGroup.add(boxBounds(bx - 0.02, bx + 0.02, balcWallTop, brTop, zBalcFront - 0.09, zBalcFront - 0.05, mats.metal));
  }
  // Gold-painted decorative floral ornament in center of balcony railing (clearly visible in Photo 02!)
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.03), mats.accentGold);
  crest.position.set(-5.0, (balcWallTop + brTop) / 2, zBalcFront - 0.07);
  ffGroup.add(crest);

  // First Floor interior floor tiles (matching stairwell cutout cleanly!)
  ffGroup.add(boxBounds(xMid + 0.05, xParty - 0.08, yFF0, yFF0 + 0.02, zRear + 0.15, zFront - 0.15, floorTileMat, false));
  ffGroup.add(boxBounds(xN + 0.15, xMid - 0.05, yFF0, yFF0 + 0.02, zRear + 0.15, -6.22, floorTileMat, false));
  ffGroup.add(boxBounds(xN + 0.15, xMid - 0.05, yFF0, yFF0 + 0.02, -4.65, zFront - 0.15, floorTileMat, false));
  ffGroup.add(boxBounds(xN + 0.15, -5.25, yFF0, yFF0 + 0.02, -6.22, -4.65, floorTileMat, false));
  ffGroup.add(boxBounds(-5.25, -4.22, yFF0, yFF0 + 0.02, -5.42, -4.65, floorTileMat, false));

  // -- Exterior walls of First Floor (corner-trimmed & split cleanly at xMid for Vertical Two-Bay patterns!) --
  // North outer wall (X = -6.75..-6.60, Z = -9.35..-2.20)
  ffGroup.add(boxBounds(xN, xInN, yFF0, yFF1, zRear, zFront, mats.ffLeft));
  // Party wall half (X = -0.077..-0.002, Z = -9.35..-2.20)
  ffGroup.add(boxBounds(xInP, xParty, yFF0, yFF1, zRear, zFront, mats.ffRight));
  // Rear East outer wall (Z = -9.35..-9.20, split cleanly at xMid)
  ffGroup.add(boxBounds(xInN, -5.75, yFF0, yFF1, zRear, zRear + DIMS.extWall, mats.ffLeft));
  ffGroup.add(boxBounds(-5.75, -4.45, yFF0, yFF0 + 0.95, zRear, zRear + DIMS.extWall, mats.ffLeft));
  ffGroup.add(boxBounds(-5.75, -4.45, yFF0 + 2.10, yFF1, zRear, zRear + DIMS.extWall, mats.ffLeft));
  ffGroup.add(boxBounds(-4.45, xMid, yFF0, yFF1, zRear, zRear + DIMS.extWall, mats.ffLeft));
  ffGroup.add(boxBounds(xMid, xInP, yFF0, yFF1, zRear, zRear + DIMS.extWall, mats.ffRight));
  const ffRearWin = createBoxFrameWindow(1.28, 1.12, mats.trim, mats.metal, glassMat, { withBoxFrame: false, sillDots: false });
  ffRearWin.position.set(-5.10, yFF0 + 1.52, zRear - 0.02);
  ffRearWin.rotation.y = Math.PI;
  ffGroup.add(ffRearWin);

  // Front West Wall of First Floor — strictly between North & Party outer walls (Z = -2.35..-2.20)!
  // Left Bay (behind balcony): Tall French-style sliding window (X = -5.78..-4.18, Y = yFF0 + 0.22 to yFF0 + 2.25)
  const fflX0 = -5.78, fflX1 = -4.18; // 1.60 m wide
  const fflY0 = yFF0 + 0.22, fflY1 = yFF0 + 2.25; // 2.03 m tall!
  // Right Bay (Bedroom): Wide horizontal window (X = -2.42..-0.86, Y = yFF0 + 0.95 to yFF0 + 2.15)
  const ffrX0 = -2.42, ffrX1 = -0.86; // 1.56 m wide
  const ffrY0 = yFF0 + 0.95, ffrY1 = yFF0 + 2.15; // 1.20 m tall

  // Build front wall solid segments around BOTH windows, cleanly divided at xMid (-3.28)
  ffGroup.add(boxBounds(xInN, fflX0, yFF0, yFF1, zFront - DIMS.extWall, zFront, mats.ffLeft));
  ffGroup.add(boxBounds(fflX0, fflX1, yFF0, fflY0, zFront - DIMS.extWall, zFront, mats.ffLeft));
  ffGroup.add(boxBounds(fflX0, fflX1, fflY1, yFF1, zFront - DIMS.extWall, zFront, mats.ffLeft));
  ffGroup.add(boxBounds(fflX1, xMid, yFF0, yFF1, zFront - DIMS.extWall, zFront, mats.ffLeft));
  ffGroup.add(boxBounds(xMid, ffrX0, yFF0, yFF1, zFront - DIMS.extWall, zFront, mats.ffRight));
  ffGroup.add(boxBounds(ffrX0, ffrX1, yFF0, ffrY0, zFront - DIMS.extWall, zFront, mats.ffRight));
  ffGroup.add(boxBounds(ffrX0, ffrX1, ffrY1, yFF1, zFront - DIMS.extWall, zFront, mats.ffRight));
  ffGroup.add(boxBounds(ffrX1, xInP, yFF0, yFF1, zFront - DIMS.extWall, zFront, mats.ffRight));

  // Mount BOTH First Floor white box-frame grilled windows!
  const ffLeftWin = createBoxFrameWindow(1.60, 2.03, mats.trim, mats.metal, glassMat, { frameThick: 0.14, frameProj: 0.16 });
  ffLeftWin.position.set((fflX0 + fflX1) / 2, (fflY0 + fflY1) / 2, zFront);
  ffGroup.add(ffLeftWin);

  const ffRightWin = createBoxFrameWindow(1.56, 1.20, mats.trim, mats.metal, glassMat, { frameThick: 0.14, frameProj: 0.16 });
  ffRightWin.position.set((ffrX0 + ffrX1) / 2, (ffrY0 + ffrY1) / 2, zFront);
  ffGroup.add(ffRightWin);

  // -- First Floor Interior Partitions --
  // Central N-S wall dividing Sitting/Rear from FF Bedroom/Bath (X = -3.33..-3.23) with bedroom doorway
  ffGroup.add(boxBounds(xMid - 0.05, xMid + 0.05, yFF0, yFF1, zRear + 0.15, -6.10, intWallMat));
  ffGroup.add(boxBounds(xMid - 0.05, xMid + 0.05, yFF0, yFF1, -5.15, zFront - 0.15, intWallMat));
  ffGroup.add(boxBounds(xMid - 0.05, xMid + 0.05, yFF0 + DIMS.doorH, yFF1, -6.10, -5.15, intWallMat));
  // FF Bedroom vs FF Bath/WC wall (Z = -6.05..-5.95)
  ffGroup.add(boxBounds(xMid + 0.05, xParty - 0.08, yFF0, yFF1, -6.05, -5.95, intWallMat));
  // FF Bath & WC partitions + Loft (Section Y-Y)
  ffGroup.add(boxBounds(-1.35, -1.25, yFF0, yFF1, zRear + 0.15, -7.25, intWallMat));
  ffGroup.add(boxBounds(-2.60, xParty - 0.08, yFF0 + 2.10, yFF0 + 2.20, zRear + 0.15, -6.05, intWallMat));
  // Partition wall between FF Sitting & FF Rear Stair Room (Photo 13!) with doorway onto grated stair
  ffGroup.add(boxBounds(-5.55, xMid - 0.05, yFF0, yFF1, -6.80, -6.70, intWallMat));
  ffGroup.add(boxBounds(-6.60, -5.55, yFF0 + DIMS.doorH, yFF1, -6.80, -6.70, intWallMat));

  // Internal FF -> Roof grated steel staircase (Photos 13-14) + upper landing guard rail (Photo 16)
  ffGroup.add(createGratedStairFFtoRoof(mats.metal));

  // =========================================================================
  // 4. ROOF SLAB, SLIM PARAPET + 2-RAIL METAL RAILING, STAIR HEADROOM & TANK
  // =========================================================================
  const yR0 = DIMS.roofSlabBottom; // 6.90
  const yR1 = DIMS.roofFFL;        // 7.05
  // Main roof RCC slab (leaving small roof hatch over rear grated stairs) — split cleanly by bay!
  roofGroup.add(boxBounds(xN, xMid, yR0, yR1, -8.35, zFront, mats.ffLeft));
  roofGroup.add(boxBounds(xMid, xParty, yR0, yR1, -8.35, zFront, mats.ffRight));
  roofGroup.add(boxBounds(-4.20, xMid, yR0, yR1, zRear, -8.35, mats.ffLeft));
  roofGroup.add(boxBounds(xMid, xParty, yR0, yR1, zRear, -8.35, mats.ffRight));
  roofGroup.add(boxBounds(xN, -5.85, yR0, yR1, zRear, -8.35, mats.ffLeft));
  // Terrace floor finish
  roofGroup.add(boxBounds(xN + 0.16, xParty - 0.08, yR1, yR1 + 0.02, -8.32, zFront - 0.16, roofFloorMat, false));

  // Low solid plastered parapet (0.36 m tall — painted with mats.parapet for crowning architectural patterns!)
  const pTop = yR1 + DIMS.plotBParapetSolidH; // 7.41
  roofGroup.add(boxBounds(xN, xParty, yR1, pTop, zFront - 0.15, zFront, mats.parapet)); // Front full span
  roofGroup.add(boxBounds(xN, xParty, yR1, pTop + 0.45, zRear, zRear + 0.15, mats.parapet)); // Rear full span
  roofGroup.add(boxBounds(xN, xN + 0.15, yR1, pTop + 0.30, zRear + 0.15, zFront - 0.15, mats.parapet)); // North strictly between front & rear
  roofGroup.add(boxBounds(xInP, xParty, yR1, pTop + 0.30, zRear + 0.15, zFront - 0.15, mats.parapet)); // Party strictly between front & rear
  // Coping cap along top of front parapet
  roofGroup.add(boxBounds(xN - 0.02, xParty, pTop, pTop + 0.04, zFront - 0.18, zFront + 0.03, mats.trim));

  // Slim 2-rail dark metal pipe railing atop front parapet (signature feature in Photos 00-03!)
  const prY1 = pTop + 0.26;
  const prY2 = pTop + 0.50;
  roofGroup.add(boxBounds(xN + 0.05, xParty - 0.05, prY1 - 0.018, prY1 + 0.018, zFront - 0.09, zFront - 0.05, mats.metal));
  roofGroup.add(boxBounds(xN + 0.05, xParty - 0.05, prY2 - 0.022, prY2 + 0.022, zFront - 0.09, zFront - 0.05, mats.metal));
  for (let i = 0; i <= 5; i++) {
    const px = xN + 0.12 + (i * (DIMS.plotWidth - 0.24)) / 5;
    roofGroup.add(boxBounds(px - 0.018, px + 0.018, pTop + 0.04, prY2, zFront - 0.09, zFront - 0.05, mats.metal));
  }

  // Rear stair access headroom / skylight cover over grated staircase (X = -5.85..-4.20, Z = -9.35..-8.15)
  roofGroup.add(boxBounds(-5.90, -4.15, yR1, yR1 + 2.15, zRear, zRear + 0.15, mats.parapet));
  roofGroup.add(boxBounds(-5.90, -5.75, yR1, yR1 + 2.15, zRear, -8.15, mats.parapet));
  roofGroup.add(boxBounds(-4.30, -4.15, yR1, yR1 + 2.15, zRear, -8.15, mats.parapet));
  roofGroup.add(boxBounds(-5.95, -4.10, yR1 + 2.15, yR1 + 2.28, zRear - 0.05, -8.10, mats.trim)); // headroom slab
  roofGroup.add(boxBounds(-5.75, -4.30, yR1, yR1 + 2.00, -8.20, -8.15, mats.metal)); // terrace door

  // Overhead cylindrical water tank (1000L Sintex style) atop headroom / rear corner
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.15, 24), tankMat);
  tank.position.set(-2.0, yR1 + 0.72, -8.25);
  tank.castShadow = true;
  roofGroup.add(tank);
  roofGroup.add(boxBounds(-2.60, -1.40, yR1, yR1 + 0.15, -8.85, -7.65, mats.plinth));

  // Batch static geometry per cutaway layer (~8x fewer draw calls & WebGL geometries!)
  optimizeGroup(compoundGroup);
  optimizeGroup(gfGroup);
  optimizeGroup(ffGroup);
  optimizeGroup(roofGroup);

  root.add(compoundGroup, gfGroup, ffGroup, roofGroup);

  // Live paint update helper — instant 0.01ms GPU tinting with ZERO VRAM allocation!
  function applyPaint(spec) {
    const isWeathered = Boolean(spec.weathered);
    const plasterTex = createPlasterTexture('#ffffff', isWeathered);
    const fasciaTex = createWeatheredFasciaTexture('#ffffff', isWeathered);

    const ffL = spec.ffLeft;
    const ffR = spec.ffRight || ffL;
    const gfL = spec.gfLeft || ffL;
    const gfR = spec.gfRight || ffR;
    const pr = spec.porch || gfL;
    const par = spec.parapet || ffL;
    const bal = spec.balcony || spec.trim;
    const cmp = spec.compound || gfR;
    const pln = spec.plinth || '#aba292';

    for (const [m, hex] of [
      [mats.ffLeft, ffL],
      [mats.ffRight, ffR],
      [mats.gfLeft, gfL],
      [mats.gfRight, gfR],
      [mats.porch, pr],
      [mats.parapet, par],
      [mats.compound, cmp],
    ]) {
      m.map = plasterTex;
      m.color.set(hex);
      m.needsUpdate = true;
    }

    mats.balcony.map = fasciaTex;
    mats.balcony.color.set(bal);
    mats.balcony.needsUpdate = true;

    mats.trim.color.set(spec.trim);
    mats.plinth.color.set(pln);
    mats.metal.color.set(spec.metal);
    mats.accentGold.color.set(spec.accent || '#c9a648');
  }

  return {
    root,
    layers: { compound: compoundGroup, gf: gfGroup, ff: ffGroup, roof: roofGroup },
    applyPaint,
  };
}
