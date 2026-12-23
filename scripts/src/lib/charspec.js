// Body measurements (metres) and costumes, shared by the model generator and the rig.
const base = {
  skin: 'skin', boots: 'boot', neckR: 0.075, collar: null, hats: [],
};

export const SPECS = {
  hero: {
    ...base,
    shirt: 'shirt_red', trousers: 'trousers_grey', hair: 'hair_brown', beard: true, mustache: true, collar: 'shirt_red',
    hipZ: 0.8, kneeZ: 0.45, ankleZ: 0.12, waistZ: 0.9, shoulderZ: 1.31, neckZ: 1.37, headZ: 1.585, headR: 0.215,
    shoulderX: 0.29, hipX: 0.12, tw: 0.28, td: 0.185, armR: 0.075, legR: 0.095, upperArm: 0.29, foreArm: 0.25, neckR: 0.085,
    hats: ['cloth', 'flat'],
  },
  neighbor: {
    ...base,
    shirt: 'shirt_blue', trousers: 'trousers_brown', hair: 'hair_grey', fringe: true, freckles: true, nose: 'skin_pink',
    hipZ: 1.0, kneeZ: 0.55, ankleZ: 0.12, waistZ: 1.09, shoulderZ: 1.53, neckZ: 1.6, headZ: 1.815, headR: 0.19,
    shoulderX: 0.228, hipX: 0.092, tw: 0.205, td: 0.128, armR: 0.055, legR: 0.07, upperArm: 0.35, foreArm: 0.31, neckR: 0.058,
    hats: ['cloth', 'flat'],
  },
};
