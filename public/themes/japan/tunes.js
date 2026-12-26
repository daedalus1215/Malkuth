// Japan's music (docs/specs/japan-theme.md §5.8): the score's tunes, two an era, one by day and one after dark, played
// on the band score.js makes. A part is its notes, as score.js reads them (melodic: a note, its length in beats, its
// marks; drummed: a letter a step), its bars between '|'. A section is its parts, each as many bars as the others;
// a tune is its sections in its form. wet: how much of the hall; gain: how loud, overall (by day about -16 LUFS,
// after dark -17, as rendered); mix: an instrument's own level in this tune.

/** A bar, n times. */
const rep = (bar, n) => Array(n).fill(bar).join(' | ');

// Each tune is written for the theme: nothing is borrowed. Edo's by day is a festival band (matsuri-bayashi) on the yō
// scale; by night, koto and shakuhachi in hirajōshi (the in scale). Sengoku's by day is a war-drum ensemble with the
// nohkan and conch, in the min'yō scale; by night, biwa and shakuhachi, in the in scale.

// --- Edo, by day: "Kanda Morning" (shinobue, shime-daiko, ō-daiko, atarigane), D yō: D E G A B
// (A festival band coming up the street: shinobue over shime-daiko, ō-daiko and the atarigane's "chan-chiki".)
const KANDA = (() => {
  const A = `A5/.5 A5/.5 B5/.5 A5/.5 | G5/.5 A5/.5 D6!/1 | B5/.5 A5/.5 G5/.5 E5/.5 | B5+A5/2~ |
             D6/.5 D6/.5 E6/.5 D6/.5 | B5/.5 D6/.5 A5/1 | G5/.5 E5/.5 G5/.5 A5/.5 | E5+D5/2~`;
  const B = `G5/.5 A5/.5 B5/.5 D6/.5 | E6!/1 D6/1 | E6/.5 G6/.5 E6/.5 D6/.5 | B5/1 A5/1 |
             B5/.5 D6/.5 B5/.5 A5/.5 | G5/.5 E5/.5 D5/1 | E5/.5 G5/.5 A5/.5 B5/.5 | B5+A5/2~`;
  const C = `D5/1 E5/1 | G5/1.5 E5/.5 | D5/.5 E5/.5 G5/.5 A5/.5 | G5/2~ |
             A5/1 B5/1 | A5/.5 G5/.5 E5/1 | D5/.5 E5/.5 G5/.5 E5/.5 | D5/2~`;
  const fill = 'T.TkT.TT';
  return {
    id: 'kanda', era: 'edo', when: 'day', name: 'Kanda Morning', jp: '神田の朝',
    scale: 'Yō scale on D', bpm: 120, beats: 2, steps: 8, wet: 0.18, gain: 0.692,
    form: ['intro', 'A', 'A', 'B', 'C', 'A', 'B', 'A2', 'end'],
    sections: {
      intro: {
        kane: 'C.c.C.c. | C.c.C.c. | C.ccC.cc | C.ccC.cc',
        shime: '........ | T.T.T.T. | T.tkT.tk | T.TkTTTT',
        odaiko: '........ | ........ | D....... | D...D.D.',
        shinobue: 'r/2 | r/2 | r/1 B5/.5 D6/.5 | E6+D6/2~',
      },
      A: {
        shinobue: A,
        shime: [rep('T.tkT.tk', 7), fill].join(' | '),
        odaiko: rep('D.......|....D.d.', 4),
        kane: rep('C.ccC.cc', 8),
      },
      A2: {
        shinobue: A.replace('E5+D5/2~', 'E5+D5/1 D5/.5 D5/.5'),
        shime: [rep('T.tkT.tk', 7), 'TTTTT.T.'].join(' | '),
        odaiko: [rep('D.......|....D.d.', 3), 'D.......', 'D.D.D.D.'].join(' | '),
        kane: rep('C.ccC.cc', 8),
      },
      B: {
        shinobue: B,
        shime: [rep('T.T.tktk', 7), fill].join(' | '),
        odaiko: rep('D...D...|D...D.D.', 4),
        kane: rep('C.ccC.cc', 8),
      },
      C: {
        shinobue: C,
        shime: [rep('T...t.t.', 7), 'T.T.TkTk'].join(' | '),
        odaiko: rep('D.......|........', 4),
        kane: rep('C.......|C...C...', 4),
      },
      end: {
        shinobue: 'D6!/2~ | r/2',
        shime: 'T.T.T.T. | T.......',
        odaiko: 'D.D.D.D. | D.......',
        kane: 'C.c.C.c. | C.......',
      },
    },
  };
})();

// --- Edo, by night: "Lantern Boats at Ryōgoku" (koto in hirajōshi, shakuhachi), D in: D Eb G A Bb
// (Pleasure boats on the Sumida after dark: koto in hirajōshi, a shakuhachi drifting over it.)
const RYOGOKU = (() => {
  const SA = `A4^/3~ Bb4/1 | A4/2 G4/1 Eb4/1 | D4/4~ | r/2 G4/1 A4/1 |
              Bb4/2~ A4/1 Bb4/1 | D5^/3~ Bb4/1 | A4/2 G4/1.5 A4/.5 | A4/4~`;
  const KA = `[D3 A3]/2 A4/.5 Bb4/.5 A4/1 | [G3 D4]/2 Eb4/.5 D4/.5 Bb3/1 | [D3 A3]/1 D4/1 A4/1 D4/1 | G3/1 D4/1 G4/2 |
              [G3 D4]/2 Bb4/.5 A4/.5 G4/1 | [Bb3 D4]/2 D5/1 Bb4/1 | [A3 D4]/2 Eb4/.5 D4/.5 A3/1 | [D3 A3]/1 A4/.5 Bb4/.5 A4>/2`;
  return {
    id: 'ryogoku', era: 'edo', when: 'night', name: 'Lantern Boats at Ryōgoku', jp: '両国の灯舟',
    scale: 'In scale (hirajōshi) on D', bpm: 66, beats: 4, steps: 8, wet: 0.38, gain: 0.399,
    koto: ['G3', 'A3', 'Bb3', 'D4', 'Eb4', 'G4', 'A4', 'Bb4', 'D5', 'Eb5', 'G5', 'A5'],
    form: ['intro', 'A', 'B', 'A2', 'coda'],
    sections: {
      intro: {
        koto: `S/1 A4/.5 Bb4/.5 A4/1 D4/1 | Eb4/.5 D4/.5 Bb3/.5 A3/.5 D4/2 | [G3 D4]/1 A4/.5 Bb4/.5 D5/1 A4/1 | Bb4/.5 A4/.5 G4/.5 Eb4/.5 D4/2`,
      },
      A: { shakuhachi: SA, koto: KA },
      B: {
        shakuhachi: `D5^/2~ Eb5/1 D5/1 | Bb4/1 A4/1 Bb4/2~ | G5^/3~ Eb5/1 | D5/2~ Bb4/2 |
                     A4/1.5 Bb4/.5 D5/1 Eb5/1 | D5/2 Bb4/1 A4/1 | G4/1.5 A4/.5 Bb4/1 A4/1 | G4/4~`,
        koto: `D4/.5 A4/.5 D5/.5 A4/.5 Eb5/.5 D5/.5 A4/.5 D4/.5 | G3/.5 D4/.5 Bb4/.5 D4/.5 A4/.5 D4/.5 Bb4/.5 D4/.5 |
               [G3 D4 G4]/2 Eb5/.5 D5/.5 Bb4/1 | [Bb3 D4]/2 A4/.5 Bb4/.5 D5/1 |
               D4/.5 A4/.5 Bb4/.5 A4/.5 D5/.5 A4/.5 Eb5/.5 A4/.5 | [Bb3 D4]/2 Bb4/.5 A4/.5 G4/1 |
               [G3 D4]/1 G4/1 [A3 Eb4]/1 A4/1 | S/1 [G3 D4 G4]/3`,
      },
      A2: { shakuhachi: SA.replace('A4/4~', 'Eb4/2 D4/2~'), koto: KA.replace('A4>/2', 'D4/2') },
      coda: {
        shakuhachi: 'r/4 | r/4 | D5^/2~ A4/2_ | r/4',
        koto: 'A4/.5 Bb4/.5 A4/1 G4/1 D4/1 | Eb4/1.5 D4/.5 D4/2 | [D3 A3]/4 | r/4',
      },
    },
  };
})();

// --- Sengoku, by day: "Banners on the Castle Road" (horagai, ō-daiko, nagadō, atarigane, nohkan), E min'yō: E G A B D
// (A column on the march: the conch calls it out, war drums under a shrill nohkan.)
const BANNERS = (() => {
  const A = `E5/2 G5/1 A5/1 | B5/2~ A5/1 G5/1 | A5/1 B5/1 D6/1 B5/1 | B5+A5/4~ |
             E6!/2~ D6/1 B5/1 | D6/1 B5/1 A5/2 | G5/1 A5/1 B5/1 G5/1 | E5/4~`;
  const B = `B5/1 D6/1 E6!/2~ | G6/1 E6/1 D6/2 | E6/1 D6/1 B5/1 D6/1 | A5/4~ |
             B5/.5 A5/.5 G5/1 A5/1 B5/1 | D6/1.5 B5/.5 A5/2 | G5/1 E5/1 G5/1 A5/1 | B5+A5/2 E5/2~`;
  return {
    id: 'banners', era: 'sengoku', when: 'day', name: 'Banners on the Castle Road', jp: '城下の旗',
    scale: "Min'yō scale on E", bpm: 96, beats: 4, steps: 16, wet: 0.22, gain: 0.989, mix: { odaiko: 0.5, nagado: 0.4, kane: 0.6 },
    form: ['intro', 'A', 'A', 'B', 'break', 'A', 'B', 'end'],
    sections: {
      intro: {
        horagai: 'B3/3 r/1 | B3/1 E4_/2 r/1 | r/4 | r/4',
        odaiko: '................ | ................ | D.......D....... | D...D...D.D.D...',
        nagado: '................ | ................ | ................ | ........M.mmM.mm',
      },
      A: {
        nohkan: A,
        odaiko: rep('D.......D...D... | D.......D.D.D...', 4),
        nagado: rep('M..mM..mM..mM.mm', 8),
        kane: rep('....C.......C...', 8),
      },
      B: {
        nohkan: B,
        odaiko: rep('D...D...D...D.D.', 8),
        nagado: rep('M.mmM.mmM.mmM.mm', 8),
        kane: rep('C...C...C...C.c.', 8),
      },
      break: {
        odaiko: 'D..D..D.D....... | D..D..D.D....... | D..D..D.D...D... | D.D.D.D.DDDDDDDD',
        nagado: '........M.mmM.mm | ........M.mmM.mm | ........M.mmM.mm | ................',
        horagai: 'r/4 | r/4 | r/4 | r/4',
      },
      end: {
        nohkan: 'E6!/4~ | r/4',
        horagai: 'r/2 B3/2 | E4/3_ r/1',
        odaiko: 'D...D...D.D.D... | D...............',
        nagado: 'M.mmM.mmM.mmM.mm | ................',
        kane: 'C...C...C...C... | C...............',
      },
    },
  };
})();

// --- Sengoku, by night: "Moon over the Stone Walls" (biwa, shakuhachi), E in: E F A B C
// (A watch on the walls: a biwa's buzzing strokes, a shakuhachi in the dark between them.)
const STONE = (() => {
  const SA = `E4^/4~ | F4/1 E4/1 r/2 | A4^/3~ B4/1 | C5/2~ B4/2 |
              r/4 | B4^/2~ A4/1 F4/1 | A4/2 F4/1 E4/1 | E4/4~`;
  const BA = `{E2 B2 E3}/2 r/2 | r/2 B2/.5 C3/.5 B2/1 | {A2 E3 A3}/2 r/2 | r/4 |
              {E2 B2 E3 B3}/1 C4/.5 B3/.5 A3/.5 F3/.5 E3/1 | r/4 | {A2 E3}/2 r/2 | {E2 B2 E3}/2 r/2`;
  return {
    id: 'stone', era: 'sengoku', when: 'night', name: 'Moon over the Stone Walls', jp: '石垣の月',
    scale: 'In scale on E', bpm: 58, beats: 4, steps: 8, wet: 0.4, gain: 0.384,
    form: ['intro', 'A', 'B', 'A', 'coda'],
    sections: {
      intro: {
        biwa: '{E2 B2 E3}/2 r/1 F3/.5 E3/.5 | B2/1 C3/1 B2/1 A2/1 | {E2 B2 E3 B3}/3 A3/.5 F3/.5 | E3/4',
      },
      A: { shakuhachi: SA, biwa: BA },
      B: {
        shakuhachi: `E5^/3~ F5/1 | E5/2 C5/1 B4/1 | C5/1.5 B4/.5 A4/2~ | r/4 |
                     F5^/2~ E5/2 | C5/1 B4/1 A4/1 B4/1 | E4/4~ | r/4`,
        biwa: `{E2 B2 E3}/1 r/3 | r/4 | {A2 E3 A3}/1 r/3 | E3/.25 E3/.25 E3/.25 E3/.25 F3/.5 E3/.5 B2/1 {E2 B2 E3}/1 |
               {F2 C3 F3}/1 r/3 | r/4 | {E2 B2 E3 B3}/2 r/2 | B3/.5 A3/.5 F3/.5 E3/.5 C3/.5 B2/.5 {E2 B2 E3}/1`,
      },
      coda: { shakuhachi: 'E4^/4~ | r/4', biwa: 'r/4 | {E2 B2 E3}/4' },
    },
  };
})();

// --- Meiji, by day (M60): "Ginza Brick Street" (jinta street band: cornet, clarinet, shinobue, snare, bassdrum),
//     G yonanuki major: G A B D E (the pentatonic of Meiji shōka & jinta promenade bands), 2/4 at 112.
const GINZA = (() => {
  const CA = `D5/.5 E5/.5 G5/1 | A5/.5 G5/.5 E5/1 | D5/.5 E5/.5 G5/.5 A5/.5 | B5!/2~ |
              A5/.5 B5/.5 D6!/1 | B5/.5 A5/.5 G5/1 | E5/.5 G5/.5 A5/.5 E5/.5 | G5/2~`;
  const LA = `B4/.5 B4/.5 D5/1 | E5/.5 D5/.5 B4/1 | B4/.5 B4/.5 D5/.5 E5/.5 | G5/2~ |
              E5/.5 G5/.5 B5/1 | G5/.5 E5/.5 D5/1 | B4/.5 D5/.5 E5/.5 B4/.5 | D5/2~`;
  const SA = `r/2 | r/2 | D5/.5 E5/.5 G5/.5 A5/.5 | B5/2~ |
              A5/.5 B5/.5 D6/1 | B5/.5 A5/.5 G5/1 | E5/.5 G5/.5 A5/.5 E5/.5 | G5/2~`;
  const CB = `B5/1 A5/.5 G5/.5 | E5/1 D5/1 | E5/.5 G5/.5 A5/.5 B5/.5 | A5/2~ |
              B5/.5 D6/.5 E6!/1 | D6/.5 B5/.5 A5/1 | G5/.5 A5/.5 B5/.5 A5/.5 | G5/2~`;
  const LB = `G5/1 E5/.5 D5/.5 | B4/1 A4/1 | B4/.5 D5/.5 E5/.5 G5/.5 | E5/2~ |
              G5/.5 B5/.5 B5/1 | A5/.5 G5/.5 E5/1 | D5/.5 E5/.5 G5/.5 D5/.5 | B4/2~`;
  const CC = `D5/1 E5/1 | G5/1.5 E5/.5 | D5/.5 E5/.5 G5/.5 E5/.5 | D5/2~ |
              E5/1 G5/1 | A5/1.5 G5/.5 | E5/.5 D5/.5 E5/.5 A5/.5 | G5/2~`;
  return {
    id: 'ginza', era: 'meiji', when: 'day', name: 'Ginza Brick Street', jp: '銀座煉瓦街',
    scale: 'Yonanuki major on G', bpm: 112, beats: 2, steps: 8, wet: 0.2, gain: 0.68,
    form: ['intro', 'A', 'A', 'B', 'C', 'A', 'B', 'end'],
    sections: {
      intro: {
        snare: 'R...S.s. | S.s.S.s. | S.s.R.s. | S.S.R...',
        bassdrum: 'B...B... | B...b... | B...B... | C...B...',
        cornet: 'r/2 | r/2 | r/1 D5/.5 E5/.5 | G5!/1 D5/1',
      },
      A: {
        cornet: CA,
        clarinet: LA,
        shinobue: SA,
        snare: [rep('..S...s.', 7), '..S.R.S.'].join(' | '),
        bassdrum: [rep('B...b...', 7), 'C...B...'].join(' | '),
      },
      B: {
        cornet: CB,
        clarinet: LB,
        shinobue: CB.replace('D6/.5 E6!/1', 'D6/.5 E6/1'),
        snare: [rep('S.s.S.s.', 7), 'R...S.S.'].join(' | '),
        bassdrum: [rep('B...C...', 7), 'C...B...'].join(' | '),
      },
      C: {
        clarinet: CC,
        shinobue: CC,
        snare: rep('..s...s.', 8),
        bassdrum: rep('B.......', 8),
      },
      end: {
        cornet: 'G5!/1.5 D5/.5 | G5!/2~',
        clarinet: 'B4/1.5 A4/.5 | B4/2~',
        shinobue: 'G5!/1.5 D5/.5 | G5!/2~',
        snare: 'R...S.s. | S.......',
        bassdrum: 'C...B... | C.......',
      },
    },
  };
})();

// --- Meiji, by night (M60): "Gaslight on the Sumida" (solo violin over koto),
//     D yonanuki minor: D E F A B (the Meiji/Taishō street-violin pentatonic), 4/4 at 66.
const SUMIDA = (() => {
  const VA = `A4^/2~ B4/1 A4/1 | F4/2 E4/1 D4/1 | E4/3~ F4/1 | A4/4~ |
              B4^/2~ D5/1 B4/1 | A4/2 F4/1 E4/1 | F4/1.5 E4/.5 D4/1 E4/1 | D4/4~`;
  const KA = `[D3 A3]/1 D4/1 F4/1 A4/1 | [D3 A3]/1 F4/1 E4/1 D4/1 | [E3 B3]/1 E4/1 F4/1 B4/1 | [A3 E4]/1 A4/.5 B4/.5 A4/2 |
              [B3 F4]/1 B4/1 D5/1 B4/1 | [A3 D4]/1 A4/1 F4/1 E4/1 | [D3 A3]/1 F4/1 E4/1 A3/1 | [D3 A3]/1 D4/.5 E4/.5 D4/2`;
  const VB = `D5^/2~ E5/1 D5/1 | B4/2 A4/2~ | F5^/2~ E5/1 D5/1 | B4/3~ A4/1 |
              B4/1.5 A4/.5 F4/1 A4/1 | B4/2 A4/1 F4/1 | E4/2 F4/1 E4/1 | A4/4~`;
  const KB = `D4/.5 A4/.5 D5/.5 A4/.5 E5/.5 D5/.5 A4/.5 D4/.5 | B3/.5 F4/.5 B4/.5 F4/.5 A4/.5 F4/.5 A4/.5 D4/.5 |
              [D3 A3 D4]/2 F5/.5 E5/.5 D5/1 | [B3 F4]/2 B4/.5 A4/.5 F4/1 |
              D4/.5 F4/.5 A4/.5 F4/.5 B4/.5 A4/.5 F4/.5 D4/.5 | [B3 F4]/2 A4/.5 F4/.5 D4/1 |
              [E3 B3]/1 E4/1 F4/1 E4/1 | S/1 [A3 E4 A4]/3`;
  return {
    id: 'sumida', era: 'meiji', when: 'night', name: 'Gaslight on the Sumida', jp: '隅田の瓦斯灯',
    scale: 'Yonanuki minor on D', bpm: 66, beats: 4, steps: 8, wet: 0.36, gain: 0.44,
    koto: ['D3', 'E3', 'F3', 'A3', 'B3', 'D4', 'E4', 'F4', 'A4', 'B4', 'D5', 'E5'],
    form: ['intro', 'A', 'B', 'A2', 'coda'],
    sections: {
      intro: {
        koto: `S/1 A4/.5 B4/.5 A4/1 F4/1 | E4/.5 F4/.5 E4/.5 D4/.5 A3/2 | [D3 A3]/1 F4/.5 A4/.5 B4/1 A4/1 | F4/.5 E4/.5 D4/.5 E4/.5 D4/2`,
      },
      A: { violin: VA, koto: KA },
      B: { violin: VB, koto: KB },
      A2: {
        violin: VA.replace('A4/4~', 'A4/3~ A4/1'),
        koto: KA,
      },
      coda: {
        violin: 'A4^/2~ F4/1 E4/1 | D4/4~ | r/4',
        koto: '[D3 A3]/1 F4/1 E4/1 A3/1 | [D3 A3 D4]/4 | r/4',
      },
    },
  };
})();

const TUNES = [KANDA, RYOGOKU, BANNERS, STONE, GINZA, SUMIDA];

export { TUNES };
