// Japan's palettes (docs/specs/japan-theme.md §5.1): three for each era, each a different idea of the era's colour. A
// palette is the ground's colours (street, ruts, yard, lawn, plaza, the country's), a remap of the building materials
// (Field guide's Japan part: public/fieldguide/japan.js), the night's tint, the sky (day, dusk, night) and the colour of
// its lights. The hex values are the prototype's (prototype/japan-palettes, proto-japan-palette.js), its building
// colours named as the toolkit's materials.

const CITY_SKY = { day: ['#7dbde6', '#b8def2', '#e8f4f9'], dusk: ['#233062', '#8a5480', '#f2a160'], night: ['#050915', '#0c1430', '#1a2550'] };

const PALETTES = {
  edo: {
    A: {
      name: '48 browns, 100 greys',
      about: 'Edo A. The sumptuary laws\' muted town: pale grey-brown earth streets, packed-earth yards, moss-dull lawns, raked gravel round the keep, grey tile and warm plaster. The paddies are a soft grey-green. Night is indigo, the town dark but for pools of lantern light at each shop and the walkers\' chōchin.',
      ground: {
        street: ['#b9a98b', '#b5a586', '#bcac8f'], rut: '#9e8e72', yard: ['#cdbfa2', '#c9bb9e', '#d1c3a6'],
        lawn: ['#93a26c', '#8f9e68', '#97a670'], plaza: ['#dcd6c6', '#d8d2c2', '#e0dacb'], plazaLine: '#c4bdab',
        paddy: ['#9fb2a6', '#9aada1'], rows: '#7f9a6a', bund: ['#a9a079', '#a59c75'], rim: '#8a7558',
      },
      tree: ['#4a5e3e', '#62784f'], trunk: '#5b4636',
      remap: {},
      night: [0.3, 0.36, 0.62], sky: { day: ['#9cbcd0', '#cbdbe2', '#efede4'], dusk: ['#2c3358', '#7a5a72', '#e0a070'], night: ['#060a18', '#0d1530', '#1c2650'] },
      light: '#ffcf8a',
    },
    B: {
      name: 'Hiroshige blue and green',
      about: 'Edo B. The prints\' colour, flattened into City\'s style: deep indigo sky, fresh green lawns, warm sand streets, bright water in the paddies, blue-grey tile and cool white plaster, vermilion on the tea houses. Night is a deep blue with warm windows.',
      ground: {
        street: ['#d8bf8e', '#d4bb8a', '#dcc392'], rut: '#bba174', yard: ['#e3d2ac', '#dfcea8', '#e7d6b0'],
        lawn: ['#6fae57', '#6aa952', '#74b35c'], plaza: ['#ece3cc', '#e8dfc8', '#f0e7d0'], plazaLine: '#d4c9ad',
        paddy: ['#6fb3c9', '#69adc3'], rows: '#5c9a4c', bund: ['#c7b27a', '#c3ae76'], rim: '#9a7a52',
      },
      tree: ['#2f6a3e', '#438a4f'], trunk: '#5b4030',
      remap: { tile: '#4f5d72', plaster: '#f4f2ec', timber: '#94683f', darkwood: '#3f2c22' },
      night: [0.26, 0.33, 0.66], sky: { day: ['#2f5f9e', '#9cc6e2', '#f3efe0'], dusk: ['#1c2a5e', '#9a5a7a', '#f4a35c'], night: ['#040818', '#0a1538', '#16285c'] },
      light: '#ffd27a',
    },
    C: {
      name: 'City\'s ground, Edo\'s materials',
      about: 'Edo C. The least change from City: City\'s lawns, plazas and sky are kept, and only the materials change (earth streets for asphalt, tile and plaster on the buildings, paddies for the farms). City\'s own night tint. Japan would sit closest to City in the picker.',
      ground: {
        street: ['#bda57c', '#b9a178', '#c1a980'], rut: '#a08a64', yard: ['#d3d0c7', '#d7d4cb', '#cfccc3'],
        lawn: ['#86c34b', '#8cc851', '#81bd47'], plaza: ['#e2d5b6', '#dccfb0', '#e6dabc'], plazaLine: '#cbbd9c',
        paddy: ['#8cc0c4', '#86bac0'], rows: '#6aa844', bund: ['#c9b98e', '#c5b58a'], rim: '#8b6f4e',
      },
      tree: ['#3f7434', '#5a9442'], trunk: '#6b4e36',
      remap: {},
      night: [0.34, 0.4, 0.6], sky: CITY_SKY,
      light: '#ffd890',
    },
  },
  sengoku: {
    A: {
      name: 'Black, white and gold',
      about: 'Sengoku A. The research\'s high-contrast reading: black boards, lime white and gold on the keep and turrets, vermilion on the temples, over a town of raw wood and earth. Rough grass, earth streets, a stone forecourt. Night is near-black and warm, lit only by torches at the gates, temple lanterns and the beacon on the hill.',
      ground: {
        street: ['#8b6f4e', '#876b4a', '#8f7352'], rut: '#6f5639', yard: ['#a38a68', '#9f8664', '#a78e6c'],
        lawn: ['#7d9a4f', '#79964b', '#819e53'], plaza: ['#8f8f88', '#8b8b84', '#93938c'], plazaLine: '#7a7a73',
        field: [['#a07c52', '#9c784e'], ['#c4a75a', '#c0a356'], ['#7f9a4a', '#7b9646']], rows: '#6e5636', bund: ['#8a7a52'], rim: '#6f5639',
      },
      tree: ['#34502f', '#4b6a3e'], trunk: '#4a3626',
      remap: { tile: '#3e4148', plaster: '#efeadf', blackBoard: '#1c1a1a', blackBoardShade: '#1c1a1a', gold: '#c9a227', goldTrim: '#c9a227', vermilion: '#c8422c' },
      night: [0.24, 0.24, 0.36], sky: { day: ['#8fb4cc', '#c6d8de', '#ece6d6'], dusk: ['#241c2e', '#7a3a3a', '#e07a3a'], night: ['#040406', '#0a0a12', '#161624'] },
      light: '#ffa64a',
    },
    B: {
      name: 'Board, thatch and earth',
      about: 'Sengoku B. The early-Sengoku town (most of the era): grey-brown board roofs, thatch and exposed timber, few plastered walls, dark earth, olive grass. The keep and turrets read as weathered wood, not lacquer. The darkest night: no shop lanterns at all, only torches and the beacon.',
      ground: {
        street: ['#7a634a', '#766046', '#7e674e'], rut: '#5f4b36', yard: ['#8f7a5e', '#8b765a', '#937e62'],
        lawn: ['#8a9a5a', '#869656', '#8e9e5e'], plaza: ['#9a8c72', '#96886e', '#9e9076'], plazaLine: '#84775e',
        field: [['#8b6f4e', '#876b4a'], ['#a8925f', '#a48e5b'], ['#86955a', '#829156']], rows: '#5f4b36', bund: ['#7a6a52'], rim: '#5f4b36',
      },
      tree: ['#3d5232', '#556e42'], trunk: '#4a3626',
      remap: { tile: '#7a6a58', plaster: '#d8cdb6', blackBoard: '#4e3a2a', blackBoardShade: '#5a4636', gold: '#a88a4c', goldTrim: '#a88a4c', board: '#a8925f', vermilion: '#8a4a36' },
      night: [0.2, 0.2, 0.3], sky: { day: ['#a3b8c2', '#ccd6d4', '#e8e2d2'], dusk: ['#221c26', '#6a3a30', '#c86a3a'], night: ['#030304', '#08080e', '#12121c'] },
      light: '#ff9a40',
    },
    C: {
      name: 'Momoyama screens',
      about: 'Sengoku C. The era as its painted screens show it: malachite-green lawns, azurite water and sky, black and gold on the castle, and bands of gold mist (suyari-gasumi) drifting across the town. Earth streets stay. Night: the gold dims to bronze, torches and temple lanterns.',
      ground: {
        street: ['#b39a70', '#af966c', '#b79e74'], rut: '#95805a', yard: ['#c9b48a', '#c5b086', '#cdb88e'],
        lawn: ['#3f8a5a', '#3b8656', '#438e5e'], plaza: ['#d9cfb4', '#d5cbb0', '#ddd3b8'], plazaLine: '#c0b493',
        field: [['#b08a5a', '#ac8656'], ['#d0b062', '#ccac5e'], ['#5f9a5a', '#5b9656']], rows: '#806040', bund: ['#a89060'], rim: '#7a5f3e',
      },
      tree: ['#24563a', '#2f6e48'], trunk: '#3a2a20',
      remap: { tile: '#33363c', plaster: '#f2ede0', blackBoard: '#1c1a1a', blackBoardShade: '#1c1a1a', gold: '#e8c24a', goldTrim: '#e8c24a', vermilion: '#c8422c' },
      night: [0.26, 0.26, 0.4], sky: { day: ['#2f5d8a', '#8ab4cc', '#efe4c4'], dusk: ['#1e2240', '#8a4a50', '#e8a04a'], night: ['#05060c', '#0c1020', '#1a1e34'] },
      light: '#ffb85a', mist: true,
    },
  },
  meiji: {
    A: {
      name: 'Brick and gaslight',
      about: 'Meiji A. Ginza Brick Town and bunmei kaika: red brick, grey tile, white giyōfū stucco, willow green along macadam streets with brick pavements, earth back lanes, a faint coal-haze day sky, and an amber gaslit night.',
      ground: {
        street: ['#8e8b84', '#8a8780', '#928f88'], pavement: ['#a65444', '#a04f40'], lane: ['#b5a486', '#b1a082', '#b9a88a'],
        rut: '#78746c', laneRut: '#98886c', yard: ['#c9bda4', '#c5b9a0', '#cdc1a8'],
        lawn: ['#7fa05c', '#7b9c58', '#83a460'], plaza: ['#d4cdc0', '#d0c9bc', '#d8d1c4'], plazaLine: '#b5aea0',
        paddy: ['#95aeb0', '#90a9ab'], mulberry: ['#5d8748', '#588244'], tea: ['#6d964e', '#68914a'],
        rows: '#4b7338', bund: ['#a69c76', '#a29872'], rim: '#847056',
      },
      tree: ['#4c6e42', '#6a8e58'], trunk: '#584434',
      remap: {
        tile: '#585e68', ridge: '#2d3138', plaster: '#eee8dc', stucco: '#f2eee2',
        brick: '#a84838', brickDark: '#7c3226', mortar: '#e2dcd0', iron: '#343a40',
        copper: '#4e8a78', brass: '#d4a63e', glass: '#89afc4',
      },
      night: [0.34, 0.37, 0.56],
      sky: { day: ['#8eaec2', '#c3d3da', '#e8e4da'], dusk: ['#2a2e4e', '#845468', '#e4985a'], night: ['#070a16', '#101830', '#202a4e'] },
      light: '#ffd27d',
    },
    B: {
      name: 'Kaika-e prints',
      about: 'Meiji B. Kiyochika\'s and Hiroshige III\'s woodblock prints of brick Ginza: sharp aniline red and Prussian blue, crisp white stucco, vivid willow greens, and a deep-blue gaslit night.',
      ground: {
        street: ['#9aa4b2', '#959fad', '#9fa9b7'], pavement: ['#c24236', '#bc3d31'], lane: ['#d4bc8c', '#d0b888', '#d8c090'],
        rut: '#7b8696', laneRut: '#b59c70', yard: ['#dfd0ae', '#dbcca8', '#e3d4b2'],
        lawn: ['#539e58', '#4e9953', '#58a35d'], plaza: ['#eae2ce', '#e6deca', '#eee6d2'], plazaLine: '#cfc4aa',
        paddy: ['#5ca6c4', '#56a0be'], mulberry: ['#388248', '#337d43'], tea: ['#49944e', '#448f49'],
        rows: '#2b6b3a', bund: ['#c2ae76', '#bea972'], rim: '#8f6f4a',
      },
      tree: ['#296e46', '#3f915e'], trunk: '#4e3628',
      remap: {
        tile: '#364d73', ridge: '#1d2d4a', plaster: '#f6f2e8', stucco: '#faf6ee',
        brick: '#c4382c', brickDark: '#8f241c', mortar: '#f0eadc', iron: '#22324d',
        copper: '#3b8c7a', brass: '#e6b438', vermilion: '#d43628', glass: '#6fa4cc',
      },
      night: [0.25, 0.33, 0.68],
      sky: { day: ['#1f4e8c', '#7fb2d9', '#f5ebd6'], dusk: ['#172352', '#a63e5c', '#f59b4c'], night: ['#03081c', '#091742', '#142b66'] },
      light: '#ffcf6e',
    },
    C: {
      name: "Edo's ground, Meiji's materials",
      about: 'Meiji C. Edo palette A\'s earth, lawns and paddies kept under Meiji\'s red brick, white stucco, iron and gaslight: the softest transition from Edo.',
      ground: {
        street: ['#9d9585', '#999181', '#a19989'], pavement: ['#a65a48', '#a15543'], lane: ['#b9a98b', '#b5a586', '#bcac8f'],
        rut: '#847c6d', laneRut: '#9e8e72', yard: ['#cdbfa2', '#c9bb9e', '#d1c3a6'],
        lawn: ['#93a26c', '#8f9e68', '#97a670'], plaza: ['#dcd6c6', '#d8d2c2', '#e0dacb'], plazaLine: '#c4bdab',
        paddy: ['#9fb2a6', '#9aada1'], mulberry: ['#6f8c56', '#6a8752'], tea: ['#7d9a60', '#78955c'],
        rows: '#617d4c', bund: ['#a9a079', '#a59c75'], rim: '#8a7558',
      },
      tree: ['#4a5e3e', '#62784f'], trunk: '#5b4636',
      remap: {
        brick: '#a84838', brickDark: '#7c3226', mortar: '#e2dcd0', stucco: '#f0ece0',
        iron: '#343a40', copper: '#4e8a78', brass: '#d4a63e', glass: '#89afc4',
      },
      night: [0.32, 0.36, 0.6],
      sky: { day: ['#95b5c9', '#c7d7de', '#edeae0'], dusk: ['#2b3154', '#7e566e', '#e29c68'], night: ['#060a18', '#0e1630', '#1d2750'] },
      light: '#ffd085',
    },
  },
};

/** Era's palette id ('A', 'B', 'C'), or its first. */
const paletteOf = (era, id) => PALETTES[era][id] || PALETTES[era].A;
/** A palette as Town flow's look (light.js useLook): its night, sky and lights. */
const lookOf = (p) => ({ night: p.night, dusk: null, snow: null, sky: p.sky, lights: p.light });
/** A palette's remap of the materials, its lights' colour among them. */
const materialsOf = (p) => ({ ...p.remap, lampLight: p.light, shoji: p.light, leaf: p.tree[0], leafLight: p.tree[1], trunk: p.trunk });

export { PALETTES, paletteOf, lookOf, materialsOf };
