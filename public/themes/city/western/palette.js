// Western's palettes (City · Western, W51): A Dust and timber (default), B Painted false fronts, C City's ground with
// Western's materials. Each palette gives the ground's colours, a remap of Field guide's materials (and Western's own
// named materials), the night tint, the sky and the colour of lamplight.
const CITY_SKY = { day: ['#7dbde6', '#b8def2', '#e8f4f9'], dusk: ['#233062', '#8a5480', '#f2a160'], night: ['#050915', '#0c1430', '#1a2550'] };

const WEST_MATS = {
  clapboard: '#b79a74', clapboardDark: '#8e7254', boardwalk: '#a8875e', plank: '#9a7a58', rawWood: '#9b7a56',
  adobe: '#c9a37a', adobeDark: '#9f7a58', sandstone: '#c8b08a', brickFront: '#a85f4a', dust: '#c7ae86', dirt: '#b89a72',
  rust: '#8a4a3a', iron: '#6a6763', tin: '#8f9498', canvas: '#d8c9a8', rope: '#8a7658', leather: '#6a4a34',
};

const PALETTES = {
  western: {
    A: {
      name: 'Dust and timber',
      about: 'Western A. Sun-bleached clapboard, barn red and ochre false fronts, raw timber, buff dirt streets, sagebrush greens, a warm amber lantern night.',
      ground: {
        street: ['#b89a72', '#b4956d', '#bc9e76'], rut: '#8f7658', yard: ['#cbb58f', '#c7b18b', '#cfb993'],
        lawn: ['#9aa85a', '#95a355', '#9fad5f'], plaza: ['#d8c9a2', '#d3c49d', '#ddcea7'], plazaLine: '#b9a67f',
        field: [['#d2b46a', '#cdae65'], ['#c7a85a', '#c2a355'], ['#9aa45a', '#959f55'], ['#b98a5c', '#b48557'], ['#879a52', '#82954d']],
        rows: '#8f7a4e', bund: ['#bca47a', '#b79f75'], rim: '#9a7a58',
      },
      tree: ['#6a7a46', '#7f9154'], trunk: '#6a4e36',
      remap: { tile: '#8a5a46', ridge: '#6a3e30', plaster: '#efe2c8', cutStone: '#d8c8aa', roughStone: '#bda98a', stoneJoint: '#8f7e68',
        timber: '#9a7a56', darkwood: '#4e3828', vermilion: '#a44836', gold: '#d2a846', goldTrim: '#bf9638', paper: '#efe4c8',
        shoji: '#ffcf8a', lanternRed: '#b04830', ...WEST_MATS },
      night: [0.34, 0.32, 0.56],
      sky: { day: ['#86b8d8', '#c9dce2', '#f0dfc2'], dusk: ['#3a2a4a', '#b06a58', '#f0a060'], night: ['#060a18', '#10183a', '#202a58'] },
      light: '#ffb86a',
    },
    B: {
      name: 'Painted false fronts',
      about: 'Western B. Saturated frontier paints (turquoise, oxide red, mustard, cream) under a bright high-plains blue sky, a deep violet night.',
      ground: {
        street: ['#c4a070', '#bf9b6b', '#c8a474'], rut: '#967452', yard: ['#d8c08a', '#d4bc86', '#dcc48e'],
        lawn: ['#7fa84e', '#7aa349', '#84ad53'], plaza: ['#e6d4a8', '#e1cfa3', '#ead8ad'], plazaLine: '#c8b07a',
        field: [['#ddb84c', '#d8b347'], ['#d0a042', '#cb9b3d'], ['#8aa852', '#85a34d'], ['#c88652', '#c3814d'], ['#769a44', '#71953f']],
        rows: '#967038', bund: ['#caa060', '#c59b5b'], rim: '#a07048',
      },
      tree: ['#567a3a', '#6f9648'], trunk: '#5c402c',
      remap: { tile: '#7a4a3a', ridge: '#5a3228', plaster: '#f4e8cc', cutStone: '#e0ceb0', roughStone: '#c8b088', stoneJoint: '#9a8468',
        timber: '#a07a52', darkwood: '#3f2a1e', vermilion: '#b0402e', gold: '#e0b84a', goldTrim: '#caa23a', paper: '#f4eacc',
        shoji: '#ffd47a', lanternRed: '#b8402e', clapboard: '#c8aa7a', clapboardDark: '#9a7854', boardwalk: '#b89062', plank: '#aa825a', rawWood: '#a8835a',
        adobe: '#d2aa7a', adobeDark: '#a8825a', sandstone: '#d4bc92', brickFront: '#b0503a', dust: '#d4b888', dirt: '#c4a674',
        rust: '#8a4436', iron: '#6a6763', tin: '#9aa0a6', canvas: '#e2d4b0', rope: '#947a5a', leather: '#6a4a34' },
      night: [0.26, 0.28, 0.68],
      sky: { day: ['#4a86c8', '#a8d0ec', '#f2e4c8'], dusk: ['#2a2448', '#a85a66', '#f0a860'], night: ['#04081c', '#0c1640', '#1a2864'] },
      light: '#ffc06a',
    },
    C: {
      name: "City's ground, frontier materials",
      about: "Western C. City's lawns, plazas, sky and night are kept, and only the materials change to frontier timber, dust and painted boards.",
      ground: {
        street: ['#b89a72', '#b4956d', '#bc9e76'], rut: '#8f7658', yard: ['#d3d0c7', '#d7d4cb', '#cfccc3'],
        lawn: ['#86c34b', '#8cc851', '#81bd47'], plaza: ['#e2d5b6', '#dccfb0', '#e6dabc'], plazaLine: '#cbbd9c',
        field: [['#e6c76c', '#e1c066'], ['#dcd28f', '#d6cc88'], ['#a2c95e', '#9cc458'], ['#b08259', '#aa7c53'], ['#74ad45', '#79b24a']],
        rows: '#8a9a5a', bund: ['#c9b98e', '#c5b58a'], rim: '#8b6f4e',
      },
      tree: ['#3f7434', '#5a9442'], trunk: '#6b4e36',
      remap: { tile: '#8a5a46', ridge: '#6a3e30', plaster: '#efe2c8', cutStone: '#d8c8aa', roughStone: '#bda98a', stoneJoint: '#8f7e68',
        timber: '#9a7a56', darkwood: '#4e3828', vermilion: '#a44836', gold: '#d2a846', goldTrim: '#bf9638', paper: '#efe4c8',
        shoji: '#ffcf8a', lanternRed: '#b04830', ...WEST_MATS },
      night: [0.34, 0.4, 0.6],
      sky: CITY_SKY,
      light: '#ffd890',
    },
  },
};

const paletteOf = (id) => PALETTES.western[id] || PALETTES.western.A;
const lookOf = (p) => ({ night: p.night, dusk: null, snow: null, sky: p.sky, lights: p.light });
const materialsOf = (p) => ({ ...p.remap, lampLight: p.light, shoji: p.light, leaf: p.tree[0], leafLight: p.tree[1], trunk: p.trunk });

export { PALETTES, paletteOf, lookOf, materialsOf, WEST_MATS };
