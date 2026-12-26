// The pagoda in both of Japan's eras (public/themes/japan/pagoda.js, looks.js): how often a ward hands one out over
// many seeds (1 in 12 in Edo, 1 in 4 in Sengoku), never two side by side, always in Change look, never a crown to
// change; and its five tiers by its own ladder.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage ??= { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { eraLooks } = await import('../public/themes/japan/looks.js');
const { LADDER, drawPagoda } = await import('../public/themes/japan/pagoda.js');
const { stepOf } = await import('../public/townflow/ladder.js');
const { default: EDO } = await import('../public/themes/japan/edo.js');
const { default: SENGOKU } = await import('../public/themes/japan/sengoku.js');
const { default: MEIJI } = await import('../public/themes/japan/meiji.js');

for (const [sheet, share, label] of [[EDO, 1 / 12, '1 in 12'], [SENGOKU, 1 / 4, '1 in 4'], [MEIJI, 1 / 16, '1 in 16']]) {
  test(`${sheet.label}: the pagoda ${label} over many seeds, never two side by side`, () => {
    const L = eraLooks(sheet);
    let n = 0;
    let p = 0;
    for (let w = 0; w < 400; w++) {
      const ward = `/ward/${w}`;
      let last = null;
      for (let st = 0; st < 24; st++) {
        const { kind } = L.blockLook(`agent-${w}-${st}`, st, ward);
        n++;
        if (kind === 'pagoda') { p++; assert.notEqual(last, 'pagoda', `${ward} stations ${st - 1} and ${st}`); }
        last = kind;
      }
    }
    assert.ok(Math.abs(p / n - share) < 0.01, `${(p / n).toFixed(4)} of them, for ${share.toFixed(4)}`);
  });
  test(`${sheet.label}: always in Change look, and no Change crown for it`, () => {
    const L = eraLooks(sheet);
    const e = { id: 'a', station: 0, plotKey: '/w', a: { key: `s-${sheet.id}` } };
    const seen = new Set();
    for (let i = 0; i < sheet.kindsOf.length; i++) seen.add(L.changeLook(e, 'kind').name);
    assert.ok(seen.has('pagoda'));
    while (L.lookOf('a', 0, '/w', e.a.key).kind !== 'pagoda') L.changeLook(e, 'kind');
    assert.equal(L.lookHas(e, 'crown'), false, 'its sōrin always');
    assert.equal(L.lookHas({ ...e, a: { key: 'other' } }, 'crown'), L.lookOf('a', 0, '/w', 'other').kind !== 'pagoda');
  });
}

test('one ladder in both: five tiers at 0, 30K, 70K, 130K and 250K; it draws at every tier', () => {
  assert.deepEqual([0, 29999, 30e3, 70e3, 130e3, 250e3, 9e6].map((t) => stepOf(LADDER, t).n), [1, 1, 2, 3, 4, 5, 5]);
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => (k.startsWith('create') ? { addColorStop() {} } : undefined)), set: (o, k, v) => { o[k] = v; return true; } });
  for (const tokens of [0, 30e3, 70e3, 130e3, 250e3]) {
    const hit = drawPagoda(ctx, 0, 0, { tokens, busy: true });
    assert.ok(hit.y1 > hit.y0 && hit.x1 > hit.x0);
  }
});

for (const sheet of [EDO, SENGOKU, MEIJI]) test(`${sheet.label}: neighbours on a ward never match, kind or crown, over many wards`, () => {
  const L = eraLooks(sheet);
  for (let w = 0; w < 300; w++) {
    let last = null;
    for (let st = 0; st < 30; st++) {
      const K = L.blockLook(`a${st}`, st, `/w/${w}`);
      if (last) assert.ok(K.kind !== last.kind, `/w/${w}: stations ${st - 1} and ${st} both ${K.kind}`);
      if (last && K.kind !== 'pagoda' && last.kind !== 'pagoda') assert.notEqual(K.crown, last.crown);
      last = K;
    }
  }
});
