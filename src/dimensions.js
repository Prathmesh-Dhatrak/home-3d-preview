// Exact 1:1 metric architectural dimensions (1 unit = 1.000 m)
export const DIMS = {
  plotWidth: 6.75,
  totalWidth: 13.5,
  plotDepth: 11.5,
  roadWidth: 6.0,

  hallBayWidth: 3.47,
  bedBayWidth: 3.28,

  frontWallZ: -2.20,
  porchRecessZ: -2.65,
  mainDepth: 7.15,
  rearWallZ: -9.35,
  rearYardDepth: 2.15,

  blueprintMainDepth: 5.95,
  blueprintPorchProj: 1.20,

  plotBBalconyProj: 1.15,
  plotABalconyProj: 1.30,

  extWall: 0.15,
  intWall: 0.10,
  partyWall: 0.15,

  yardY: 0.12,
  plinthH: 0.75,
  gfFFL: 0.75,
  floorClearH: 3.00,
  slabT: 0.15,
  ffSlabBottom: 3.75,
  ffFFL: 3.90,
  roofSlabBottom: 6.90,
  roofFFL: 7.05,

  compoundWallH: 1.25,
  compoundRailH: 0.45,
  compoundThick: 0.20,

  plotBParapetSolidH: 0.36,
  plotBParapetRailH: 0.52,
  plotAParapetH: 1.00,

  doorH: 2.10,
  mainDoorW: 1.05,
  intDoorW: 0.90,
  bathDoorW: 0.75,
};

// Baseline fallback preset for buildPlotB() initialization (immediately overridden by active variant!)
export const PAINT_PRESETS = {
  original: {
    ffLeft: '#f2f0eb',
    ffRight: '#cfc9be',
    gfLeft: '#f2f0eb',
    gfRight: '#cfc9be',
    porch: '#f2f0eb',
    balcony: '#4a4e54',
    parapet: '#4a4e54',
    trim: '#ffffff',
    plinth: '#5a5e64',
    compound: '#dcd7ce',
    metal: '#1f2226',
    accent: '#c9a648',
    weathered: false,
  },
};
