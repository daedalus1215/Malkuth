// Matter (#174, #170): a Town-flow theme whose eras are scales of matter rather than periods of history — the same
// town worn as Dust, Cells and Atoms, each a whole sheet through the era machinery (eras.js, docs/specs/eras.md,
// ADR 0001). The picker's era row becomes a magnification: you do not travel through time, you travel into matter,
// so the row reads Scale (sheetChoice), not Era. Its own theme with its own dark, glowing chrome (data-theme
// "matter", its own light-panel rule in style.css — Matter is not City's light panel). The sheets are placeholders
// until #171–#173 land (matter/placeholder.js); the rails they are built inside are settled in #176: particles are
// the idiom, anchors are the law; the ground is the scale's medium; growth reads in steps; zoomed out, motes
// condense into their anchor's drift.
import { eraTheme } from './eras.js';
import { matterSheet } from './matter/placeholder.js';
import { levelOf } from './matter/js/gpu.js';
import { ownKinds } from './matter/js/pieces.js';
import { addKinds } from './city/js/build.js';

// one mark for the theme until an era brings its own: a mote lit in the dark, grit around it
const FAVICON = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>"
  + "<rect x='2' y='2' width='60' height='60' rx='12' fill='%230a0e1c'/>"
  + "<circle cx='20' cy='42' r='1.6' fill='%23566080'/><circle cx='45' cy='22' r='1.4' fill='%23566080'/>"
  + "<circle cx='36' cy='48' r='1.2' fill='%23475070'/><circle cx='16' cy='24' r='1.1' fill='%23475070'/>"
  + "<circle cx='32' cy='31' r='7.5' fill='%237ad0ff' opacity='0.22'/>"
  + "<circle cx='32' cy='31' r='4.4' fill='none' stroke='%23ffd166' stroke-width='1.2' opacity='0.7'/>"
  + "<circle cx='32' cy='31' r='2.6' fill='%23bfe6ff'/>"
  + '</svg>';

const DUST = matterSheet({ id: 'matter.dust', label: 'Dust', hint: 'the coarsest scale', favicon: FAVICON });
const CELLS = matterSheet({ id: 'matter.cells', label: 'Cells', hint: 'the town that is alive', favicon: FAVICON, look: 'cells' }); // (#172: living tissue)
const ATOMS = matterSheet({ id: 'matter.atoms', label: 'Atoms', hint: 'what everything is made of', favicon: FAVICON, look: 'atoms' }); // (#173: lattices and molecules)

export default eraTheme({
  id: 'matter',
  label: 'Matter',
  description: 'The same town, magnified into matter — dust, cells, atoms',
  family: 'matter', // (its own light-panel rule: dark and glowing, not City's paper — style.css)
  // the free-movement prototype (#180): Motion (the Scale section's own setting) picks how the sheet's roam config
  // drives the motes — Zoned (the default): each kept anywhere in its zone (its lot, its group's Area, or one it's
  // dragged into: roam.zoned); Free: no home at all (roam.free); neither draws an anchor ring or tether. Anchored:
  // no roam at all, they keep to their anchors as #176 settled it.
  // The flock's scales (its sliders) ride along as roam.tune, read live each frame, so a slider moves the motes as it's dragged
  dress: (sheet, { setting }) => {
    if (sheet.fx) { // (the mote's light, by its scale's setting: Auto is Full with a GPU, Light without — js/gpu.js)
      const choice = setting('particles') || 'auto';
      sheet.fx.choice = choice;
      sheet.fx.level = choice === 'auto' && sheet.fx.slow ? 'light' : levelOf(choice);
    }
    const motion = setting('motion');
    if (motion === 'anchored' || !sheet.roam) return { ...sheet, roam: null };
    const tune = () => ({ separation: setting('separation'), cohesion: setting('cohesion'), alignment: setting('alignment'), circulation: setting('circulation'), groupSpacing: setting('groupSpacing') });
    return { ...sheet, roam: { ...sheet.roam, ...(motion === 'free' ? sheet.roam.free : sheet.roam.zoned), tune }, features: { ...sheet.features, building: { ...sheet.features.building, drawStation: () => {} } } }; // (no anchor ring or tether: nothing on the map says where home is)
  },
  eras: [ // (coarse to fine, zooming into matter: adding an era is a new sheet and a line here)
    { id: 'dust', sheet: DUST, hint: 'the coarsest scale' },
    { id: 'cells', sheet: CELLS, hint: 'the town that is alive' },
    { id: 'atoms', sheet: ATOMS, hint: 'what everything is made of' },
  ],
  defaultEra: 'dust',
  register: (era) => addKinds(ownKinds(era)), // (each scale's four pieces, with no City piece: City's build rules take them — matter/js/pieces.js)
  own: () => ({
    // the Options row's word: these eras are scales, not periods (#174)
    sheetChoice: { label: 'Scale', aria: 'Scale: how far into the matter the town is drawn' },
    // the wheel pushed past the closest zoom glides a scale finer, past the farthest a scale coarser: a magnification
    // (app/options.js zoomScale; the glide itself is the sheets': matter/js/glide.js)
    zoomEras: true,
  }),
});
