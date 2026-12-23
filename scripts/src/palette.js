// One list of material names shared by the Sculta models and the Three.js renderer.
// Sculta writes these colours into the GLB (for previews); Three.js replaces every
// material by name so the look, texture and reflections are controlled here.
//
// c = sRGB colour, r = roughness, m = metalness, p = procedural pattern, e = emissive
export const PALETTE = {
  // people
  skin: { c: '#f0b48c', r: 0.62 },
  skin_tan: { c: '#dd9a70', r: 0.62 },
  skin_pink: { c: '#e88f78', r: 0.55 },
  hair_brown: { c: '#5a3418', r: 0.8, p: 'hair' },
  hair_red: { c: '#c4521c', r: 0.75, p: 'hair' },
  hair_grey: { c: '#8d8780', r: 0.8, p: 'hair' },
  shirt_green: { c: '#3f9a4a', r: 0.85, p: 'cloth' },
  shirt_white: { c: '#eeeade', r: 0.85, p: 'cloth' },
  shirt_blue: { c: '#4a78b8', r: 0.85, p: 'cloth' },
  shirt_plum: { c: '#8a4a78', r: 0.85, p: 'cloth' },
  shirt_red: { c: '#b53a32', r: 0.85, p: 'cloth' },
  shirt_ochre: { c: '#c79a35', r: 0.85, p: 'cloth' },
  trousers_blue: { c: '#27406e', r: 0.88, p: 'cloth' },
  trousers_grey: { c: '#6d7076', r: 0.88, p: 'cloth' },
  trousers_brown: { c: '#5d4632', r: 0.88, p: 'cloth' },
  hat_brown: { c: '#7a4f2a', r: 0.9, p: 'cloth' },
  hat_tweed: { c: '#6f6a52', r: 0.95, p: 'tweed' },
  boot: { c: '#6b4022', r: 0.6 },
  boot_sole: { c: '#2e2018', r: 0.8 },
  belt: { c: '#3a2415', r: 0.5 },
  button: { c: '#f6e2b0', r: 0.4 },
  eye_white: { c: '#fbfaf6', r: 0.25 },
  pupil: { c: '#1a120e', r: 0.18 },
  glint: { c: '#ffffff', r: 0.2, e: '#ffffff', ei: 0.55 },
  mouth: { c: '#5a1d18', r: 0.6 },
  tongue: { c: '#d0605a', r: 0.55 },
  teeth: { c: '#fdfaf0', r: 0.35 },

  // timber, rope, stone
  wood: { c: '#a9712f', r: 0.75, p: 'wood' },
  wood_dark: { c: '#744a1f', r: 0.78, p: 'wood' },
  wood_light: { c: '#d9a860', r: 0.7, p: 'wood' },
  wood_end: { c: '#e8c288', r: 0.75, p: 'rings' },
  rope: { c: '#c9a56a', r: 0.95, p: 'rope' },
  stone: { c: '#cdbf9f', r: 0.92, p: 'stone' },
  stone_b: { c: '#bfae8d', r: 0.92, p: 'stone' },
  stone_c: { c: '#d9cdb0', r: 0.92, p: 'stone' },
  stone_dark: { c: '#9a8a6c', r: 0.95, p: 'stone' },
  mortar: { c: '#e6dcc4', r: 0.98, p: 'stone' },

  // metal
  iron: { c: '#4a4f57', r: 0.42, m: 0.75 },
  iron_dark: { c: '#2b2e34', r: 0.45, m: 0.7 },
  steel: { c: '#a9b2bc', r: 0.35, m: 0.85 },
  chrome: { c: '#e8edf2', r: 0.12, m: 1.0 },
  brass: { c: '#d9a93a', r: 0.25, m: 1.0 },
  copper: { c: '#c46b3c', r: 0.3, m: 1.0 },
  brick_red: { c: '#b0583a', r: 0.9, p: 'brick' },

  // paint
  yellow: { c: '#ffbe0f', r: 0.38, m: 0.1 },
  yellow_dark: { c: '#d99400', r: 0.45, m: 0.15 },
  white_paint: { c: '#f2f3f5', r: 0.35, m: 0.1 },
  blue_paint: { c: '#2b7de0', r: 0.35, m: 0.1 },
  red_paint: { c: '#da2f28', r: 0.32, m: 0.12 },
  red_dark: { c: '#8e1f1c', r: 0.45, m: 0.2 },
  orange_paint: { c: '#f26b1d', r: 0.4, m: 0.1 },
  rubber: { c: '#1f2024', r: 0.85 },

  // building
  concrete: { c: '#b9b7b0', r: 0.93, p: 'concrete' },
  wall_inside: { c: '#f3e3c2', r: 0.95 },
  wall_blue: { c: '#b9d6e6', r: 0.95 },
  floor_wood: { c: '#c48d55', r: 0.7, p: 'wood' },
  door: { c: '#5b3a22', r: 0.6, p: 'wood' },
  window_dark: { c: '#2d4256', r: 0.12, m: 0.5 },
  window_warm: { c: '#ffd27a', r: 0.3, e: '#ffb340', ei: 1.1 },

  // setting
  grass: { c: '#69b23c', r: 0.98, p: 'grass' },
  grass_dark: { c: '#4f9433', r: 0.98, p: 'grass' },
  topsoil: { c: '#5d3c24', r: 1, p: 'soil' },
  clay: { c: '#c4773a', r: 1, p: 'soil' },
  gravel: { c: '#8f8c88', r: 1, p: 'gravel' },
  pebble: { c: '#b4afa6', r: 0.9, p: 'stone' },
  path: { c: '#cbb995', r: 0.98, p: 'gravel' },
  brick: { c: '#c0603f', r: 0.93, p: 'brick' },
  brick_b: { c: '#a94f36', r: 0.93, p: 'brick' },
  brick_c: { c: '#cf8150', r: 0.93, p: 'brick' },
  roof_tile: { c: '#5c4750', r: 0.75, p: 'tile' },
  roof_red: { c: '#8f3b30', r: 0.75, p: 'tile' },
  trim: { c: '#f4ead6', r: 0.8 },
  leaves: { c: '#4ea03a', r: 0.95, p: 'leaves' },
  leaves_b: { c: '#6cb53f', r: 0.95, p: 'leaves' },
  trunk: { c: '#6e4526', r: 0.95, p: 'wood' },
  sand: { c: '#e5bd7e', r: 1, p: 'soil' },
  sea: { c: '#2b93b8', r: 0.12, m: 0.35 },

  // misc
  water: { c: '#37a6d8', r: 0.1, m: 0.1 },
  paper: { c: '#f5f0e2', r: 0.9 },
};

export const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
