// Roman's palettes (City · Roman, docs/grills/city-roman.md R51): A Marble and terracotta (default), B Pompeian
// fresco, C City's ground with Rome's materials. Each palette gives the ground's colours, a remap of Field guide's
// materials (and Roman's own named materials), the night tint, the sky and the colour of firelight.
const CITY_SKY = { day: ['#7dbde6', '#b8def2', '#e8f4f9'], dusk: ['#233062', '#8a5480', '#f2a160'], night: ['#050915', '#0c1430', '#1a2550'] };

const ROMAN_MATS = {
  romanRed: '#a84a35', romanOchre: '#c99a4a', stuccoWhite: '#efe8da', brick: '#b26a4a', retic: '#8f8b7e',
  marble: '#efe8da', basalt: '#6f737a', terracotta: '#b85f3e', travertine: '#d8ccb4', bronze: '#8d6a43', patina: '#73a491',
  timberLight: '#b08a58', awningCloth: '#a8332a',
};

const PALETTES = {
  roman: {
    A: {
      name: 'Marble and terracotta',
      about: 'Roman A. Travertine-cream civic stone, red-tile roofs, ochre and white stucco, umbrella-pine greens, basalt-paved streets, a warm brown night lit only by firelight.',
      ground: {
        street: ['#6f737a', '#6a6e75', '#74787f'], rut: '#52565c', yard: ['#cbbda4', '#c7b9a0', '#cfc1a8'],
        lawn: ['#8aa85a', '#85a355', '#8fad5f'], plaza: ['#e8dcc4', '#e3d7bf', '#ede1c9'], plazaLine: '#d1c4a8',
        field: [['#c9a85a', '#c4a356'], ['#b9a24c', '#b49d47'], ['#8f9a54', '#8a9550'], ['#a7835a', '#a27e55'], ['#7d9a4c', '#789546']],
        rows: '#8a7a4e', bund: ['#b8a57d', '#b3a078'], rim: '#9a8464',
      },
      tree: ['#4d6b45', '#688a54'], trunk: '#5b4636',
      remap: { tile: '#b85f3e', ridge: '#7d3f2c', plaster: '#f1e6d0', cutStone: '#d8ccb4', roughStone: '#b4a78e', stoneJoint: '#8b806c',
        timber: '#9a7a52', darkwood: '#4e3a2a', vermilion: '#a64b32', gold: '#d6ad3c', goldTrim: '#c39a34', paper: '#f0e6cf',
        shoji: '#ffcf85', lanternRed: '#b8402e', ...ROMAN_MATS },
      night: [0.32, 0.36, 0.54],
      sky: { day: ['#7fb8dc', '#c8dfe6', '#f2e6ca'], dusk: ['#312d5a', '#9a5a64', '#e8a05a'], night: ['#050816', '#0d1430', '#1c2248'] },
      light: '#ffc078',
    },
    B: {
      name: 'Pompeian fresco',
      about: 'Roman B. Saturated Pompeian red, yellow ochre, black and cinnabar on the houses, bright ochre paving, deep-blue night.',
      ground: {
        street: ['#7c7770', '#77726b', '#817c75'], rut: '#5d5852', yard: ['#d8b98a', '#d4b586', '#dcbd8e'],
        lawn: ['#6f9a4e', '#6a9549', '#74a053'], plaza: ['#f0dca8', '#ebd7a3', '#f4e0ad'], plazaLine: '#d9c087',
        field: [['#d9b64e', '#d4b149'], ['#c7a041', '#c29b3c'], ['#7da052', '#789b4d'], ['#b88257', '#b37d52'], ['#6f9647', '#6a9142']],
        rows: '#8a6e3f', bund: ['#c4a26a', '#bf9d65'], rim: '#a07a50',
      },
      tree: ['#3f6b3c', '#5a8a48'], trunk: '#5b4030',
      remap: { tile: '#a83f2e', ridge: '#6f281f', plaster: '#f4e4c4', cutStone: '#e6d6b0', roughStone: '#c2ad84', stoneJoint: '#94805c',
        timber: '#a07040', darkwood: '#3f2a20', vermilion: '#b03a26', gold: '#e2b84a', goldTrim: '#c9a23c', paper: '#f4e9c9',
        shoji: '#ffd27a', lanternRed: '#b8402e', romanRed: '#a8322a', romanOchre: '#d8ac3a', stuccoWhite: '#f4e9d0',
        brick: '#b0523a', retic: '#777769', marble: '#f2ead8', basalt: '#7c7770', terracotta: '#a83f2e', travertine: '#e6d6b0',
        bronze: '#8d6a43', patina: '#73a491', timberLight: '#b88a50', awningCloth: '#a8322a' },
      night: [0.25, 0.3, 0.64],
      sky: { day: ['#3f6fa8', '#a8cde0', '#f6e6c0'], dusk: ['#1c2248', '#9a4a5a', '#f0a050'], night: ['#030818', '#0a1438', '#16245a'] },
      light: '#ffca70',
    },
    C: {
      name: "City's ground, Rome's materials",
      about: "Roman C. City's lawns, plazas, sky and night are kept, and only the materials change to Rome's terracotta, travertine and stucco.",
      ground: {
        street: ['#6f737a', '#6a6e75', '#74787f'], rut: '#52565c', yard: ['#d3d0c7', '#d7d4cb', '#cfccc3'],
        lawn: ['#86c34b', '#8cc851', '#81bd47'], plaza: ['#e2d5b6', '#dccfb0', '#e6dabc'], plazaLine: '#cbbd9c',
        field: [['#e6c76c', '#e1c066'], ['#dcd28f', '#d6cc88'], ['#a2c95e', '#9cc458'], ['#b08259', '#aa7c53'], ['#74ad45', '#79b24a']],
        rows: '#8a9a5a', bund: ['#c9b98e', '#c5b58a'], rim: '#8b6f4e',
      },
      tree: ['#3f7434', '#5a9442'], trunk: '#6b4e36',
      remap: { tile: '#b85f3e', ridge: '#7d3f2c', plaster: '#f1e6d0', cutStone: '#d8ccb4', roughStone: '#b4a78e', stoneJoint: '#8b806c',
        timber: '#9a7a52', darkwood: '#4e3a2a', vermilion: '#a64b32', gold: '#d6ad3c', goldTrim: '#c39a34', paper: '#f0e6cf',
        shoji: '#ffcf85', lanternRed: '#b8402e', ...ROMAN_MATS },
      night: [0.34, 0.4, 0.6],
      sky: CITY_SKY,
      light: '#ffd890',
    },
  },
};

const paletteOf = (id) => PALETTES.roman[id] || PALETTES.roman.A;
const lookOf = (p) => ({ night: p.night, dusk: null, snow: null, sky: p.sky, lights: p.light });
const materialsOf = (p) => ({ ...p.remap, lampLight: p.light, shoji: p.light, leaf: p.tree[0], leafLight: p.tree[1], trunk: p.trunk });

export { PALETTES, paletteOf, lookOf, materialsOf, ROMAN_MATS };
