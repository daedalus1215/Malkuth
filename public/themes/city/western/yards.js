// Western's zones and industry (W42-W43): an industrial lot shows one of five frontier works by seed (stamp mill, mine
// headframe, smelter, sawmill, stockyard); the other four zones show one yard piece by seed (residential, commercial,
// harbor, civic). Agents stay storefronts and the courthouse stays (except the industrial mine office).
import { iso, hash, hash2, ellipse, poly, glow, alpha, faceCols } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls } from '../../../fieldguide/japan.js';

const T = (n) => dim(mat(n));
const lit = () => darkness() > 0.3;
const WORKS = ['stampmill', 'headframe', 'smelter', 'sawmill', 'stockyard'];
const YARDS = {
  residential: ['rowhouse', 'cottage', 'garden', 'washyard', 'boarding'],
  commercial: ['storeporch', 'saloonfront', 'assay', 'newspaper', 'bank'],
  harbor: ['wharf', 'landing', 'riverwarehouse', 'fishrack', 'ferry'],
  civic: ['schoolhouse', 'churchyard', 'jail', 'townhall', 'doctor'],
};
const worksOf = (p) => WORKS[hash(String(p.key || '')) % WORKS.length];
const worksAt = (p) => [p.ox + 0.15, p.oy + 4.65];
const yardOf = (p, zone) => { const list = YARDS[zone]; return list ? list[hash(String(p.key || '') + zone) % list.length] : null; };

function smoke(ctx, x, y, t, col = '210,200,185') {
  for (let i = 0; i < 4; i++) {
    const r = (t * 0.45 + i * 0.25) % 1;
    ellipse(ctx, x + r * 10, y - r * 26, 3 + r * 6, 2 + r * 4, `rgba(${col},${0.45 * (1 - r)})`);
  }
}
function water(ctx, x0, y0, x1, y1, col = '#6d9ab8') { poly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], dim(col)); }
function roundTree(ctx, gx, gy, s = 1) {
  const [x, y] = iso(gx, gy);
  ctx.fillStyle = T('trunk'); ctx.fillRect(x - 1.2, y - 13 * s, 2.4, 13 * s);
  for (const [dx, dy, r] of [[-4, 14, 8], [4, 17, 7], [0, 22, 6]]) ellipse(ctx, x + dx * s, y - dy * s, r * s, r * 0.55 * s, T('leaf'));
}

function drawWork(ctx, x, y, kind, t) {
  switch (kind) {
    case 'stampmill': {
      walls(ctx, x, y, 1.1, 0.9, 0, 16, 'clapboardDark', { posts: false });
      roof(ctx, [x, y, x + 1.1, y + 0.9], 16, 7, 0.14, 'board');
      for (const u of [0.25, 0.55, 0.85]) { box(ctx, x + u, y + 0.95, 0.12, 0.2, 8, faceCols(T('timber'))); box(ctx, x + u - 0.02, y + 0.92, 0.16, 0.26, 2, faceCols(T('iron')), 8 + ((Math.sin(t * 6 + u) + 1) * 3)); }
      smoke(ctx, ...iso(x + 0.9, y + 0.2, 22), t);
      break;
    }
    case 'headframe': {
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 2.2;
      for (const [u, v] of [[0.2,0.2],[1.0,0.2],[0.2,0.9],[1.0,0.9]]) { ctx.beginPath(); ctx.moveTo(...iso(x+u,y+v,0)); ctx.lineTo(...iso(x+0.6+(u-0.6)*0.3, y+0.55+(v-0.55)*0.3, 42)); ctx.stroke(); }
      ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(...iso(x+0.3,y+0.55,30)); ctx.lineTo(...iso(x+0.9,y+0.55,30)); ctx.stroke();
      const [wx, wy] = iso(x + 0.6, y + 0.55, 34); ctx.strokeStyle = T('iron'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(wx, wy, 6, 4, 0, 0, Math.PI * 2); ctx.stroke();
      box(ctx, x + 0.1, y + 1.0, 0.5, 0.4, 8, faceCols(T('boardwalk')));
      break;
    }
    case 'smelter': {
      walls(ctx, x, y, 1.0, 0.8, 0, 14, 'adobe', { posts: false });
      roof(ctx, [x, y, x + 1.0, y + 0.8], 14, 6, 0.12, 'board');
      box(ctx, x + 1.1, y + 0.2, 0.22, 0.22, 30, faceCols(T('brickFront')));
      smoke(ctx, ...iso(x + 1.21, y + 0.31, 32), t, '190,180,170');
      if (lit()) { const [fx, fy] = iso(x + 0.5, y + 0.9, 4); glow(ctx, fx, fy, 18, alpha('#ff8a3a', 0.55 * darkness())); ellipse(ctx, fx, fy, 3, 2, alpha('#ffb060', 0.8)); }
      break;
    }
    case 'sawmill': {
      walls(ctx, x, y, 1.2, 0.9, 0, 14, 'clapboard', { posts: false });
      roof(ctx, [x, y, x + 1.2, y + 0.9], 14, 6, 0.12, 'board');
      for (let i = 0; i < 4; i++) box(ctx, x + 1.25 + (i % 2) * 0.18, y + 0.2 + Math.floor(i / 2) * 0.18, 0.14, 0.6, 2.5, faceCols(T('boardwalk')), i * 1.2);
      const [sx, sy] = iso(x + 0.7, y + 1.0, 8);
      ctx.strokeStyle = T('iron'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(sx, sy, 8, 5, 0, 0, Math.PI * 2); ctx.stroke();
      const a = t * 2; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 8, sy + Math.sin(a) * 5); ctx.lineTo(sx - Math.cos(a) * 8, sy - Math.sin(a) * 5); ctx.stroke();
      break;
    }
    case 'stockyard': {
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.2;
      for (const [ax, ay, bx, by] of [[x, y, x+1.6, y], [x+1.6, y, x+1.6, y+1.2], [x, y+1.2, x+1.6, y+1.2], [x, y, x, y+1.2], [x+0.8,y,x+0.8,y+1.2]]) {
        ctx.beginPath(); ctx.moveTo(...iso(ax, ay, 6)); ctx.lineTo(...iso(bx, by, 6)); ctx.stroke();
        for (let k = 0; k <= 2; k++) { const u = ax + (bx-ax)*k/2, v = ay + (by-ay)*k/2; ctx.beginPath(); ctx.moveTo(...iso(u,v,0)); ctx.lineTo(...iso(u,v,8)); ctx.stroke(); }
      }
      box(ctx, x + 1.2, y + 0.1, 0.3, 0.4, 10, faceCols(T('boardwalk')));
      break;
    }
    default: break;
  }
}

function drawPiece(ctx, x, y, kind, t) {
  switch (kind) {
    case 'rowhouse': walls(ctx, x + 0.2, y + 0.2, 1.2, 0.9, 0, 14, 'clapboard', { posts: false }) || roof(ctx, [x + 0.2, y + 0.2, x + 1.4, y + 1.1], 14, 6, 0.12, 'board'); break;
    case 'cottage': walls(ctx, x + 0.35, y + 0.35, 0.9, 0.8, 0, 12, 'adobe', { posts: false }) || roof(ctx, [x + 0.35, y + 0.35, x + 1.25, y + 1.15], 12, 5, 0.1, 'board'); break;
    case 'garden': { poly(ctx, [iso(x+0.3,y+0.3), iso(x+1.7,y+0.3), iso(x+1.7,y+1.6), iso(x+0.3,y+1.6)], dim('#7f9a4e')); for (let i=0;i<3;i++) box(ctx,x+0.45,y+0.45+i*0.35,1.1,0.18,2,faceCols(dim('#6a5a3e'))); roundTree(ctx,x+1.4,y+0.5,0.8); break; }
    case 'washyard': { box(ctx,x+0.7,y+0.7,0.6,0.45,5,faceCols(T('cutStone'))); poly(ctx,[iso(x+0.76,y+0.76,5),iso(x+1.24,y+0.76,5),iso(x+1.24,y+1.09,5),iso(x+0.76,y+1.09,5)],dim('#6d9ab8')); roundTree(ctx,x+0.3,y+0.4,0.7); break; }
    case 'boarding': walls(ctx, x + 0.2, y + 0.2, 1.4, 0.9, 0, 20, 'clapboard', { posts: false }) || roof(ctx, [x + 0.2, y + 0.2, x + 1.6, y + 1.1], 20, 7, 0.14, 'board'); break;
    case 'storeporch': case 'saloonfront': case 'assay': case 'newspaper': case 'bank': { walls(ctx, x+0.2,y+0.3,1.3,0.8,0,13,'clapboard',{posts:false}); roof(ctx,[x+0.18,y+0.26,x+1.52,y+1.14],13,4,0.1,'board'); box(ctx,x+0.2,y+1.1,1.3,0.18,2,faceCols(T('boardwalk'))); const [sx,sy]=iso(x+0.85,y+0.2,17); ctx.fillStyle=dim('#f2e2b8'); ctx.font='700 6px sans-serif'; ctx.fillText(kind==='bank'?'BANK':kind==='assay'?'ASSAY':kind==='newspaper'?'NEWS':kind==='saloonfront'?'SALOON':'STORE', sx-12, sy); break; }
    case 'wharf': { water(ctx,x,y,x+0.7,y+1.8); box(ctx,x+0.7,y,0.2,1.8,3,faceCols(T('boardwalk'))); box(ctx,x+1.0,y+0.4,0.6,0.6,8,faceCols(T('clapboardDark'))); break; }
    case 'landing': { water(ctx,x,y,x+0.9,y+1.8); box(ctx,x+0.9,y,0.2,1.8,3,faceCols(T('boardwalk'))); const [bx,by]=iso(x+0.45,y+0.9,2); poly(ctx,[[bx-16,by],[bx+10,by-4],[bx+12,by+4],[bx-14,by+8]],T('timber')); break; }
    case 'riverwarehouse': { water(ctx,x,y,x+0.45,y+1.8); box(ctx,x+0.45,y,0.15,1.8,3,faceCols(T('boardwalk'))); walls(ctx,x+0.75,y+0.2,0.9,1.2,0,16,'clapboardDark',{posts:false}); roof(ctx,[x+0.75,y+0.2,x+1.65,y+1.4],16,7,0.14,'board'); break; }
    case 'fishrack': { water(ctx,x,y,x+0.5,y+1.8); for(const u of [0.8,1.2,1.6]){ ctx.strokeStyle=T('darkwood'); ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(...iso(x+u,y+0.4,0)); ctx.lineTo(...iso(x+u,y+0.4,14)); ctx.moveTo(...iso(x+u,y+1.2,0)); ctx.lineTo(...iso(x+u,y+1.2,14)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(...iso(x+u,y+0.4,12)); ctx.lineTo(...iso(x+u,y+1.2,12)); ctx.stroke(); } break; }
    case 'ferry': { water(ctx,x,y,x+1.0,y+1.8); box(ctx,x+1.0,y+0.2,0.2,1.2,3,faceCols(T('boardwalk'))); const [fx,fy]=iso(x+0.5,y+1.0,2); poly(ctx,[[fx-14,fy],[fx+14,fy-2],[fx+14,fy+8],[fx-14,fy+10]],T('boardwalk')); break; }
    case 'schoolhouse': { walls(ctx,x+0.4,y+0.35,1.0,0.8,0,14,'clapboard',{posts:false}); roof(ctx,[x+0.4,y+0.35,x+1.4,y+1.15],14,7,0.14,'board'); box(ctx,x+0.8,y+0.25,0.2,0.2,10,faceCols(T('boardwalk')),14); ellipse(ctx,...iso(x+0.9,y+0.35,26),2.2,2.4,T('gold')); break; }
    case 'churchyard': { walls(ctx,x+0.5,y+0.4,0.8,0.8,0,14,'plaster',{posts:false}); roof(ctx,[x+0.5,y+0.4,x+1.3,y+1.2],14,8,0.16,'board'); ctx.strokeStyle=T('darkwood'); ctx.lineWidth=1; for(let i=0;i<3;i++){ const [cx,cy]=iso(x+0.2+i*0.2,y+1.4,0); ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx,cy-8); ctx.moveTo(cx-2,cy-5); ctx.lineTo(cx+2,cy-5); ctx.stroke(); } break; }
    case 'jail': { walls(ctx,x+0.35,y+0.35,1.0,0.8,0,14,'sandstone',{posts:false}); roof(ctx,[x+0.35,y+0.35,x+1.35,y+1.15],14,5,0.1,'board'); ctx.strokeStyle=T('iron'); ctx.lineWidth=0.8; for(let i=0;i<3;i++){ const [wx,wy]=iso(x+0.55+i*0.25,y+1.16,6); ctx.strokeRect(wx-2,wy-3,4,5); ctx.beginPath(); ctx.moveTo(wx,wy-3); ctx.lineTo(wx,wy+2); ctx.stroke(); } break; }
    case 'townhall': { walls(ctx,x+0.25,y+0.25,1.3,1.0,0,18,'clapboard',{posts:false}); roof(ctx,[x+0.25,y+0.25,x+1.55,y+1.25],18,8,0.16,'board'); for(const u of [0.45,0.85,1.25]){ ctx.strokeStyle=T('plaster'); ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(...iso(x+u,y+1.26,0)); ctx.lineTo(...iso(x+u,y+1.26,14)); ctx.stroke(); } break; }
    case 'doctor': { walls(ctx,x+0.35,y+0.35,1.0,0.8,0,13,'clapboard',{posts:false}); roof(ctx,[x+0.35,y+0.35,x+1.35,y+1.15],13,6,0.12,'board'); const [sx,sy]=iso(x+0.85,y+0.3,17); ctx.fillStyle=dim('#efe2c8'); ctx.fillRect(sx-7,sy-5,14,8); ctx.fillStyle=dim('#a44836'); ctx.fillRect(sx-1,sy-4,2,6); ctx.fillRect(sx-3,sy-2,6,2); break; }
    default: { walls(ctx, x+0.3, y+0.3, 1.0, 0.8, 0, 12, 'clapboard', { posts: false }); roof(ctx, [x+0.3, y+0.3, x+1.3, y+1.1], 12, 6, 0.12, 'board'); break; }
  }
}

function drawYard(ctx, x, y, kind, t = 0) {
  if (WORKS.includes(kind)) return drawWork(ctx, x, y, kind, t);
  return drawPiece(ctx, x, y, kind, t);
}

export { WORKS, YARDS, worksOf, worksAt, yardOf, drawYard, drawWork, drawPiece };
