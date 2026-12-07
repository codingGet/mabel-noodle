// Mabel & Noodle: a six-page pop-up picture book (papercraft, three.js harness).
//
// PAPER SPEC
// BRIEF    a children's picture book for petbe.shop: owner Mabel (brown wavy hair, cream striped tee, from her chibi
//          avatar) and Noodle, a blue-bicolour Ragdoll (grey-blue points, white inverted V and bib, blue eyes, a pink
//          gingham collar, from the customer photo). Noodle wears a customised acrylic pet tag cut in the shape of his
//          own face (from the "How we package" photo); the tag can locate him, so he never gets lost again. Spring,
//          day, gentle and warm. Must: the tag reads clearly, its name "Noodle", petbe.shop once at the end.
// SUBJECT  a little town lane that winds from Mabel's cottage to the park: each page is one pop-up stage on it.
// STOCK    smooth cream cardstock, quiet fibre; kraft for the parcel.
// PALETTE  ground #dfe0c8 / lawn #c9d1a4 #b9c493, lead: rose-pink family #ec93a6 #e8677e #f2a9b4 (collar, pin,
//          blossom), cat grey-blue #9593a6 #73718a, accents teal door #4f8f8a and butter #f1c45c, ink #3b2a22,
//          shadow tint #93604e (warm rose-amber).
// LIGHT    warm day key from upper left (harness default), fill ~0.27, shadows rose-amber.
// LENS     fov 26, pitch 45, dist 34 per page, sharp band on the stage, big blurred bushes over the bottom edge.
// FORMAT   16:9 browser page; page turns are camera glides along the lane (1.7 s) with fold-down / pop-up.
// GROUND   meadow washes, a torn cream lane with grit, a lawn by the cottage, a pond in the park, Noodle's paw
//          prints and a pink dashed "location" route between pages 4 and 6.
// LAYOUT   six stages along x (44 apart), the lane runs through all of them.
// MOTION   each page's cards rise nearest first, staggered ~0.05 s; the old page folds down before the glide.
// LIFE     butterflies at the flower beds, blossom petals, a bird flock, cloud shadows, floating hearts on the last page.
// TYPES    characters and props: printed cards / layered cards; trees: slotted crosses; cottage: box fold.
// SOUND    harness paper flaps only.
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { layeredCard, boxFold, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { createHarness } from './harness.js';

const C = {
  ground: '#dfe0c8', lawn: '#c9d1a4', lawnB: '#b9c493', lawnWarm: '#e4dcbd', path: '#f4e9d0', grit: '#cdb994',
  leaf: '#6e9a7a', leafB: '#89a96b', leafDark: '#4f7a62', blossom: '#f2a9b4', blossomB: '#f8d3cb', butter: '#f1c45c',
  wall: '#f4dcc4', roof: '#d9735a', door: '#4f8f8a', window: '#ffd98a', trunk: '#7a4d34', wood: '#b9875a',
  hair: '#6b4330', hairHi: '#8f5f43', skin: '#f7dcc8', shirt: '#f5ecd6', stripe: '#3d2c24', blush: '#f2a6a0', lip: '#e2707c',
  catGrey: '#9593a6', catPoint: '#73718a', catWhite: '#f8f3ea', eye: '#5e9fd8', collar: '#ec93a6',
  kraft: '#c99a66', kraftD: '#a97b4c', pin: '#e8677e', ink: '#3b2a22', water: '#93c2c0', waterD: '#6aa3a8', cream: '#fbf3e3',
};
const D = P2.draw2;

// ---- the book: six stages along the lane ------------------------------------------------------------------------
const PAGE_X = [-110, -66, -22, 22, 66, 110];
const laneZ = (x) => 2.2 + Math.sin(x * 0.045 + 0.6) * 3.2 + Math.sin(x * 0.11 + 2) * 1.4;
const PAGES = PAGE_X.map((x, i) => ({ i, x, z: laneZ(x) - 3, list: [] }));
const H = createHarness({
  ground: C.ground, bounds: { x0: -150, x1: 150, z0: -48, z1: 34 }, autoOpen: false, roam: true,
  view: { pitch: 44, dist: 28, target: [PAGES[0].x, 1.8, PAGES[0].z + 1.2] }, light: { leak: '#93604e' },
});
let cur = 0;                      // the page being built (popups register on it) and later the page shown
let RES = 1;
// the art: Codex-drawn cutout sheets (garden-gpt-image-2/), cut into cutouts/*.png, mounted as printed image cards.
// A piece given as ['name', height] becomes an imageCard of that cutout (its own cut line: no second rim).
const ART = ['mabel_stand', 'mabel_worried', 'mabel_cheer', 'mabel_phone', 'mabel_hug', 'noodle_sit_tag', 'noodle_walk_tag', 'noodle_walk', 'noodle_sit',
  'tag', 'parcel', 'phone', 'pin', 'heart', 'sign', 'mailbox', 'bench', 'lamp', 'tree_bloom', 'tree_green', 'bush_pink', 'bush_yellow', 'tulips_pink', 'tulips_yellow', 'fence', 'pot', 'stone'];
const IMG = {};
const loadBar = document.getElementById('loadbar'); let loaded = 0;
const setLoad = (k) => { if (loadBar) loadBar.style.width = `${Math.round(8 + k * 92)}%`; };
await Promise.all(ART.map(async (n) => { const im = new Image(); im.src = `cutouts/${n}.webp`; await im.decode(); IMG[n] = im; setLoad(0.7 * ++loaded / ART.length); }));
const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
const CARD_CACHE = new Map();
const popup = (pts, paint, o = {}) => {
  let h;
  if (typeof pts === 'string') {
    const { cross = false, flipX = false, maxPx = PHONE ? 400 : 640, yaw = null, ...r } = o;
    // one print per cutout, shared by every copy (clone keeps the geometry, textures and materials): hundreds of bushes
    // and tulips used to print their own canvases and textures, seconds of build and far too much GPU memory for a phone
    // (printed once at the first height asked for; each copy is that card scaled to its own height)
    const key = `${pts}|${cross}|${flipX}|${maxPx}`;
    if (!CARD_CACHE.has(key)) CARD_CACHE.set(key, { h: paint, card: imageCard(IMG[pts], { height: paint, paper: H.paper, cross, flipX, maxPx, back: cross ? 'mirror' : 'kraft' }) });
    const hit = CARD_CACHE.get(key), card = new THREE.Group(), copy = hit.card.clone();
    copy.scale.multiplyScalar(paint / hit.h); card.add(copy);
    h = H.popup(null, null, { node: card, height: paint * (r.scale ?? 1), yaw: yaw ?? (cross ? (rnd() - 0.5) * 0.4 : 0), ...r });
  } else h = H.popup(pts, paint, { res: RES, ...o });
  PAGES[cur].list.push(h); return h;
};
const node = (n, height, x, z, o = {}) => popup(null, null, { node: n, height, x, z, yaw: 0, ...o });
const lane = P2.pathLine(Array.from({ length: 31 }, (_, i) => { const x = -150 + i * 10; return [x, laneZ(x)]; }));

// ---- 1. the printed ground --------------------------------------------------------------------------------------
const POND = { x: PAGE_X[3] - 9, z: -5.5, rx: 5.2, rz: 2.8 };
const pondPts = (k) => Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2, w = 1 + 0.07 * Math.sin(a * 3 + 1); return [POND.x + Math.cos(a) * POND.rx * k * w, POND.z + Math.sin(a) * POND.rz * k * w]; });
const inPond = (x, z, k = 1) => ((x - POND.x) / (POND.rx * k)) ** 2 + ((z - POND.z) / (POND.rz * k)) ** 2 < 1;
H.printGround(({ g, ppu, X, Z, rnd, washes, torn, bandOf, drifts }) => {
  washes([C.lawn, C.lawn, C.lawnB, C.lawnWarm, C.lawnWarm]);
  // the cottage lawn (pages 1-3) and the park meadow (pages 4-6): torn greener paper
  torn([[-135, -30], [-5, -32], [-4, -1], [-30, 0], [-80, -2], [-136, -1]].map(([x, z]) => [x, z]), P2.rgba(C.lawnB, 0.55));
  torn([[4, -30], [138, -31], [137, 0], [90, -1], [40, 0], [5, -2]], P2.rgba(C.lawn, 0.6));
  // the pond
  torn(pondPts(1.14), '#f2e6c6'); torn(pondPts(1.0), C.water, 'rgba(250,240,220,0.35)'); torn(pondPts(0.55), P2.rgba(C.waterD, 0.5), 'rgba(0,0,0,0)');
  for (let k = 0; k < 40; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.85, x = POND.x + Math.cos(a) * POND.rx * r, z = POND.z + Math.sin(a) * POND.rz * r, l = (0.4 + rnd() * 0.6) * ppu;
    g.strokeStyle = P2.rgba(C.cream, 0.8); g.lineWidth = 0.1 * ppu; g.beginPath(); g.moveTo(X(x) - l / 2, Z(z)); g.quadraticCurveTo(X(x), Z(z) - 0.1 * ppu, X(x) + l / 2, Z(z)); g.stroke(); }
  for (let k = 0; k < 7; k++) { const a = rnd() * 6.283, r = 0.5 + rnd() * 0.3, x = POND.x + Math.cos(a) * POND.rx * r, z = POND.z + Math.sin(a) * POND.rz * r, rr = (0.35 + rnd() * 0.2) * ppu;
    g.fillStyle = '#6f9a6a'; g.beginPath(); g.moveTo(X(x), Z(z)); g.arc(X(x), Z(z), rr, a, a + 5.6); g.closePath(); g.fill();
    if (k % 2 === 0) { g.fillStyle = C.blossomB; g.beginPath(); g.arc(X(x) + rr * 0.3, Z(z) - rr * 0.2, rr * 0.3, 0, 7); g.fill(); } }
  // the lane: torn pale paper, a worn centre, grit
  torn(bandOf(lane.pts, 1.5), C.path);
  for (let k = 0; k < 5200; k++) {
    const p = lane.pts[Math.floor(rnd() * lane.pts.length)], x = p[0] + (rnd() - 0.5) * 2.4, z = p[1] + (rnd() - 0.5) * 2.4, r = (0.05 + rnd() * 0.06) * ppu;
    g.fillStyle = rnd() < 0.6 ? P2.rgba(C.grit, 0.55) : P2.rgba('#fff8e6', 0.7); g.beginPath(); g.ellipse(X(x), Z(z), r * 1.3, r, rnd() * 3, 0, 7); g.fill();
  }
  // stepping stones up to the cottage door (page 1)
  for (let k = 0; k < 4; k++) { const x = PAGE_X[0] - 3 + k * 0.4, z = laneZ(PAGE_X[0]) - 2 - k * 1.3;
    g.fillStyle = '#d8cdb6'; g.beginPath(); g.ellipse(X(x), Z(z), 0.6 * ppu, 0.4 * ppu, 0.2, 0, 7); g.fill();
    g.strokeStyle = P2.rgba(C.ink, 0.25); g.lineWidth = 0.06 * ppu; g.stroke(); }
  // Noodle's paw prints from page 3's gate to the park (page 4), wandering off the lane
  const paw = (x, z, a) => { g.save(); g.translate(X(x), Z(z)); g.rotate(a); g.fillStyle = P2.rgba('#8a7f8f', 0.55);
    g.beginPath(); g.ellipse(0, 0, 0.17 * ppu, 0.14 * ppu, 0, 0, 7); g.fill();
    for (const [dx, dy] of [[-0.17, -0.17], [-0.06, -0.24], [0.06, -0.24], [0.17, -0.17]]) { g.beginPath(); g.arc(dx * ppu, dy * ppu, 0.06 * ppu, 0, 7); g.fill(); }
    g.restore(); };
  for (let x = PAGE_X[2] + 4, k = 0; x < PAGE_X[3] + 1; x += 0.9, k++) { const z = laneZ(x) - 2.2 + Math.sin(x * 0.2) * 1.5 + (k % 2 ? 0.25 : -0.25); paw(x, z, Math.PI / 2 + Math.cos(x * 0.2) * 0.3); }
  // the location route: a pink dashed line with a dot every few steps, page 5 to page 6 (the tag shows Mabel the way)
  g.strokeStyle = P2.rgba(C.pin, 0.75); g.lineWidth = 0.3 * ppu; g.setLineDash([0.7 * ppu, 0.55 * ppu]); g.lineCap = 'round';
  g.beginPath(); for (let x = PAGE_X[4] + 3; x <= PAGE_X[5] - 2; x += 0.5) { const z = laneZ(x) + 0.2; x === PAGE_X[4] + 3 ? g.moveTo(X(x), Z(z)) : g.lineTo(X(x), Z(z)); } g.stroke(); g.setLineDash([]);
  drifts((x, y) => {
    if (rnd() < 0.72) { g.strokeStyle = P2.rgba(rnd() < 0.5 ? '#7d9460' : '#9aab6c', 0.7); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 5); g.stroke(); }
    else { g.fillStyle = [C.cream, C.blossom, C.butter][Math.floor(rnd() * 3)]; for (let q = 0; q < 5; q++) { const t = q / 5 * 6.283; g.beginPath(); g.arc(x + Math.cos(t) * 2.2, y + Math.sin(t) * 2.2, 1.6, 0, 7); g.fill(); } }
  });
});

// ---- 2. the characters -------------------------------------------------------------------------------------------
// Mabel: a back card of long wavy hair and a front card (legs, striped tee, arms, face, fringe), one hinge.
// pose: 'down' (arms at her sides), 'hold' (both hands up holding the tag), 'phone' (phone at her chest),
// 'cheeks' (worried, hands on her cheeks), 'hug' (arms open and forward).
function mabel(pose = 'down', mood = 'happy') {
  const hairBack = P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(P2.shade(C.hair, -0.12));
    D.ell(g, 0, 3.15, 1.12, 1.05);
    for (const s of [-1, 1]) for (const [y, r] of [[2.7, 0.5], [2.25, 0.48], [1.85, 0.44], [1.5, 0.38]]) D.ell(g, s * (0.86 + Math.sin(y * 4) * 0.08), y, r, r * 0.95);
    D.rect(g, -0.9, 1.4, 1.8, 1.8, 0.3);
    g.fillStyle = ink(C.hairHi, 'print'); for (const s of [-1, 1]) for (const y of [2.5, 1.95]) D.ell(g, s * 1.02, y, 0.08, 0.28, s * 0.3);
  }, { w: 2.9, h: 4.4, name: 'hair back' });
  const front = P2.drawnPiece((g, ink) => {
    const skin = ink(C.skin);
    g.fillStyle = skin; D.rect(g, -0.4, 0, 0.32, 1.25, 0.13); D.rect(g, 0.08, 0, 0.32, 1.25, 0.13);           // legs
    g.fillStyle = ink(C.blush, 'print'); D.ell(g, -0.24, 0.55, 0.1, 0.07); D.ell(g, 0.24, 0.55, 0.1, 0.07); D.ell(g, -0.24, 0.06, 0.13, 0.05); D.ell(g, 0.24, 0.06, 0.13, 0.05);
    // the tee: a soft trapezoid with sleeves, printed stripes
    g.fillStyle = ink(C.shirt); D.poly(g, [[-0.66, 0.95], [0.66, 0.95], [0.56, 2.42], [-0.56, 2.42]]); D.rect(g, -0.3, 2.3, 0.6, 0.2, 0.08);
    g.fillStyle = ink(C.shirt); D.ell(g, -0.62, 2.18, 0.3, 0.26); D.ell(g, 0.62, 2.18, 0.3, 0.26);
    g.fillStyle = ink(C.stripe, 'print');
    for (let y = 1.05; y < 2.42; y += 0.15) { const hw = 0.66 - (y - 0.95) / 1.47 * 0.1; D.rect(g, -hw, y, hw * 2, 0.045); }
    for (const s of [-1, 1]) for (let y = 2.0; y < 2.4; y += 0.15) D.rect(g, s * 0.62 - 0.27, y, 0.54, 0.04);
    // arms
    g.fillStyle = skin;
    const arm = (pts) => D.poly(g, pts);
    if (pose === 'down') { D.rect(g, -0.98, 1.15, 0.27, 1.05, 0.13); D.rect(g, 0.71, 1.15, 0.27, 1.05, 0.13); }
    else if (pose === 'hold') { arm([[-0.9, 2.15], [-0.66, 2.0], [-0.2, 2.55], [-0.38, 2.72]]); arm([[0.9, 2.15], [0.66, 2.0], [0.2, 2.55], [0.38, 2.72]]); }
    else if (pose === 'phone') { arm([[-0.92, 2.1], [-0.68, 2.0], [-0.12, 1.75], [-0.18, 1.55]]); arm([[0.92, 2.1], [0.68, 2.0], [0.12, 1.75], [0.18, 1.55]]);
      g.fillStyle = ink('#4a3a44'); D.rect(g, -0.26, 1.45, 0.52, 0.72, 0.08); g.fillStyle = ink('#bfe0de', 'print'); D.rect(g, -0.2, 1.53, 0.4, 0.56, 0.04);
      g.fillStyle = ink(C.pin, 'print'); D.ell(g, 0.02, 1.86, 0.07, 0.07); }
    else if (pose === 'cheeks') { arm([[-0.92, 2.1], [-0.68, 2.0], [-0.5, 2.85], [-0.74, 2.9]]); arm([[0.92, 2.1], [0.68, 2.0], [0.5, 2.85], [0.74, 2.9]]); }
    else if (pose === 'hug') { arm([[-0.92, 2.15], [-0.7, 1.98], [-1.25, 1.35], [-1.42, 1.5]]); arm([[0.92, 2.15], [0.7, 1.98], [1.25, 1.35], [1.42, 1.5]]); }
    // face
    g.fillStyle = skin; D.rect(g, -0.14, 2.35, 0.28, 0.25, 0.06); D.ell(g, 0, 3.05, 0.8, 0.76);
    if (pose === 'cheeks') { g.fillStyle = skin; D.ell(g, -0.66, 2.86, 0.15, 0.15); D.ell(g, 0.66, 2.86, 0.15, 0.15); }
    // fringe and side locks over the face
    g.fillStyle = ink(C.hair); D.ell(g, -0.36, 3.55, 0.62, 0.42, 0.45); D.ell(g, 0.36, 3.55, 0.62, 0.42, -0.45); D.ell(g, 0, 3.72, 0.7, 0.32);
    D.ell(g, -0.78, 2.95, 0.2, 0.62, 0.08); D.ell(g, 0.78, 2.95, 0.2, 0.62, -0.08);
    g.fillStyle = ink(C.hairHi, 'print'); D.ell(g, -0.42, 3.62, 0.22, 0.07, 0.5); D.ell(g, 0.44, 3.64, 0.2, 0.06, -0.5);
    // eyes, brows, blush, mouth, earbuds
    const worried = mood === 'worried';
    g.fillStyle = ink('#3a2216', 'print'); D.ell(g, -0.3, 2.98, 0.14, 0.17); D.ell(g, 0.3, 2.98, 0.14, 0.17);
    g.fillStyle = ink('#a4683e', 'print'); D.ell(g, -0.3, 2.94, 0.09, 0.1); D.ell(g, 0.3, 2.94, 0.09, 0.1);
    g.fillStyle = ink('#ffffff', 'print'); D.ell(g, -0.34, 3.04, 0.05, 0.05); D.ell(g, 0.26, 3.04, 0.05, 0.05);
    g.fillStyle = ink('#3a2216', 'print');
    D.rect(g, -0.46, worried ? 3.28 : 3.24, 0.24, 0.035, 0.02); D.rect(g, 0.22, worried ? 3.28 : 3.24, 0.24, 0.035, 0.02);
    g.fillStyle = ink(C.blush, 'print'); D.ell(g, -0.48, 2.76, 0.15, 0.09); D.ell(g, 0.48, 2.76, 0.15, 0.09);
    g.fillStyle = ink(C.lip, 'print'); if (mood === 'happy') { D.ell(g, 0, 2.66, 0.12, 0.07); g.fillStyle = ink(C.skin, 'print'); D.ell(g, 0, 2.69, 0.12, 0.05); } else D.ell(g, 0, 2.64, 0.07, 0.07);
    g.fillStyle = ink('#ffffff'); D.ell(g, -0.83, 2.82, 0.07, 0.1); D.ell(g, 0.83, 2.82, 0.07, 0.1);
  }, { w: 3.1, h: 4.3, name: 'mabel' });
  return [{ pts: hairBack[0], paint: hairBack[1], z: 0 }, { pts: front[0], paint: front[1], z: 0.14 }];
}
const MABEL_ART = { down: 'mabel_stand', cheeks: 'mabel_worried', hold: 'mabel_cheer', phone: 'mabel_phone', hug: 'mabel_hug' };
function placeMabel(x, z, pose, mood, { scale = 1.2, yaw = 0 } = {}) {
  return popup(MABEL_ART[pose], pose === 'hug' ? 4.5 : 4.4, { x, z, scale, yaw, sway: 0.1, maxPx: 900 });
}

// Noodle, a blue-bicolour Ragdoll. 'sit' faces the reader; 'walk' is a profile (f = 1 faces right, -1 left).
function noodle(pose = 'sit', { tag = true, f = 1 } = {}) {
  if (pose === 'sit') return P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.catPoint); D.ell(g, 0.78, 0.32, 0.62, 0.26, 0.35); D.ell(g, 1.08, 0.6, 0.3, 0.24, 0.9);    // tail
    g.fillStyle = ink(C.catGrey); D.ell(g, 0, 0.78, 0.82, 0.8);                                                     // body
    g.fillStyle = ink(C.catWhite); D.ell(g, 0, 0.72, 0.52, 0.68); D.ell(g, -0.3, 0.13, 0.26, 0.15); D.ell(g, 0.3, 0.13, 0.26, 0.15);
    g.fillStyle = ink(P2.shade(C.catWhite, -0.08), 'print'); for (const y of [0.5, 0.85, 1.1]) for (const s of [-1, 0, 1]) D.ell(g, s * 0.2, y, 0.09, 0.05);
    // head with fluffy cheeks, ears, a white inverted V
    g.fillStyle = ink(C.catPoint); D.poly(g, [[-0.62, 1.82], [-0.5, 2.38], [-0.12, 2.0]]); D.poly(g, [[0.62, 1.82], [0.5, 2.38], [0.12, 2.0]]);
    g.fillStyle = ink('#f3b9c2', 'print'); D.poly(g, [[-0.5, 1.9], [-0.47, 2.22], [-0.25, 1.98]]); D.poly(g, [[0.5, 1.9], [0.47, 2.22], [0.25, 1.98]]);
    g.fillStyle = ink(C.catGrey); D.ell(g, 0, 1.66, 0.72, 0.56); D.ell(g, -0.6, 1.5, 0.22, 0.2); D.ell(g, 0.6, 1.5, 0.22, 0.2);
    g.fillStyle = ink(C.catWhite); D.poly(g, [[0, 2.1], [0.46, 1.25], [-0.46, 1.25]]); D.ell(g, 0, 1.42, 0.42, 0.3);
    g.fillStyle = ink(C.eye, 'print'); D.ell(g, -0.3, 1.68, 0.13, 0.14); D.ell(g, 0.3, 1.68, 0.13, 0.14);
    g.fillStyle = ink('#22202e', 'print'); D.ell(g, -0.3, 1.67, 0.06, 0.1); D.ell(g, 0.3, 1.67, 0.06, 0.1);
    g.fillStyle = ink('#ffffff', 'print'); D.ell(g, -0.34, 1.73, 0.035, 0.035); D.ell(g, 0.26, 1.73, 0.035, 0.035);
    g.fillStyle = ink('#e88a9a', 'print'); D.poly(g, [[-0.07, 1.5], [0.07, 1.5], [0, 1.42]]);
    g.fillStyle = ink(C.ink, 'print'); D.rect(g, -0.1, 1.36, 0.08, 0.02); D.rect(g, 0.02, 1.36, 0.08, 0.02);
    for (const s of [-1, 1]) for (const dy of [0, 0.07]) D.rect(g, s > 0 ? 0.28 : -0.62, 1.42 - dy, 0.34, 0.012);
    // the pink gingham collar and the tag
    g.fillStyle = ink(C.collar); D.ell(g, 0, 1.15, 0.5, 0.09);
    g.fillStyle = ink('#ffffff', 'print'); for (let x = -0.4; x <= 0.41; x += 0.13) D.ell(g, x, 1.15, 0.03, 0.03);
    if (tag) { g.fillStyle = ink(C.cream); D.ell(g, 0, 0.92, 0.17, 0.15); D.poly(g, [[-0.16, 0.98], [-0.12, 1.12], [-0.04, 1.02]]); D.poly(g, [[0.16, 0.98], [0.12, 1.12], [0.04, 1.02]]);
      g.fillStyle = ink(C.catGrey, 'print'); D.ell(g, 0, 0.94, 0.11, 0.09); g.fillStyle = ink(C.catWhite, 'print'); D.poly(g, [[0, 1.0], [0.07, 0.86], [-0.07, 0.86]]);
      g.fillStyle = ink(C.pin, 'print'); D.ell(g, 0.12, 0.82, 0.04, 0.04); }
  }, { w: 2.9, h: 2.5, name: 'noodle sit' });
  return P2.drawnPiece((g, ink) => {
    const X = (x) => x * f;
    g.fillStyle = ink(C.catPoint); D.ell(g, X(-1.05), 1.2, 0.26, 0.42, f * 0.4); D.ell(g, X(-1.22), 1.62, 0.24, 0.3, f * 0.2);   // plumed tail
    g.fillStyle = ink(C.catWhite); for (const [x, a] of [[-0.62, 0.15], [-0.32, -0.2], [0.38, -0.15], [0.66, 0.2]]) D.poly(g, [[X(x - 0.12), 0.9], [X(x + 0.12), 0.9], [X(x + 0.1 + a * 0.6), 0.02], [X(x - 0.12 + a * 0.6), 0.02]]);
    g.fillStyle = ink(C.catGrey); D.ell(g, 0, 1.0, 0.98, 0.42);
    g.fillStyle = ink(C.catWhite); D.ell(g, X(0.15), 0.8, 0.78, 0.24); D.ell(g, X(0.8), 0.95, 0.3, 0.3);
    g.fillStyle = ink(C.catPoint); D.poly(g, [[X(0.86), 1.62], [X(0.96), 2.08], [X(1.12), 1.7]]); D.poly(g, [[X(1.16), 1.66], [X(1.36), 2.02], [X(1.4), 1.62]]);
    g.fillStyle = ink(C.catGrey); D.ell(g, X(1.12), 1.48, 0.42, 0.38);
    g.fillStyle = ink(C.catWhite); D.ell(g, X(1.3), 1.32, 0.26, 0.2); D.poly(g, [[X(1.24), 1.72], [X(1.4), 1.3], [X(1.08), 1.3]]);
    g.fillStyle = ink(C.eye, 'print'); D.ell(g, X(1.3), 1.52, 0.08, 0.09); g.fillStyle = ink('#22202e', 'print'); D.ell(g, X(1.32), 1.52, 0.035, 0.07);
    g.fillStyle = ink('#e88a9a', 'print'); D.ell(g, X(1.52), 1.38, 0.05, 0.04);
    g.fillStyle = ink(C.collar); D.ell(g, X(0.88), 1.22, 0.12, 0.3, f * -0.35);
    if (tag) { g.fillStyle = ink(C.cream); D.ell(g, X(0.98), 0.92, 0.13, 0.12); g.fillStyle = ink(C.catGrey, 'print'); D.ell(g, X(0.98), 0.93, 0.08, 0.07); }
  }, { w: 3.3, h: 2.3, name: 'noodle walk' });
}
const placeNoodle = (x, z, pose, o = {}) => {
  const tag = o.tag !== false, name = pose === 'sit' ? (tag ? 'noodle_sit_tag' : 'noodle_sit') : (tag ? 'noodle_walk_tag' : 'noodle_walk');
  return popup(name, pose === 'sit' ? 2.5 : 2.3, { x, z, yaw: o.yaw ?? 0, scale: (o.scale ?? 1) * 1.2, sway: 0.15, flipX: o.f === -1, maxPx: 900 });
};

// the customised tag, standing big on page 3: acrylic cut in Noodle's own face, a ring at the top, his name, petbe
function tagCardProc() {
  const pts = P2.fromDrawing((g) => {
    D.ell(g, 0, 1.25, 1.15, 1.0); D.poly(g, [[-1.1, 1.45], [-0.95, 2.55], [-0.35, 2.05]]); D.poly(g, [[1.1, 1.45], [0.95, 2.55], [0.35, 2.05]]);
    D.ell(g, 0, 2.35, 0.36, 0.36); D.rect(g, -0.18, 0, 0.36, 0.4);
  }, { w: 2.6, h: 2.8, name: 'tag' });
  const paint = (P) => {
    P.fill('#fdf8ee'); P.felt(0.3);
    P.layer((g) => { g.fillStyle = C.catGrey; g.beginPath(); g.ellipse(0, 1.3, 0.95, 0.8, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-0.9, 1.5); g.lineTo(-0.82, 2.32); g.lineTo(-0.35, 1.95); g.fill(); g.beginPath(); g.moveTo(0.9, 1.5); g.lineTo(0.82, 2.32); g.lineTo(0.35, 1.95); g.fill(); }, C.catGrey);
    P.layer((g) => { g.fillStyle = C.catWhite; g.beginPath(); g.moveTo(0, 1.95); g.lineTo(0.62, 0.75); g.lineTo(-0.62, 0.75); g.closePath(); g.fill(); g.beginPath(); g.ellipse(0, 1.0, 0.6, 0.4, 0, 0, 7); g.fill(); }, C.catWhite);
    P.draw((g) => {
      g.fillStyle = C.eye; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.4, 1.42, 0.16, 0.17, 0, 0, 7); g.fill(); }
      g.fillStyle = '#22202e'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.4, 1.41, 0.07, 0.12, 0, 0, 7); g.fill(); }
      g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.4 - 0.05, 1.48, 0.045, 0, 7); g.fill(); }
      g.fillStyle = '#e88a9a'; g.beginPath(); g.moveTo(-0.09, 1.2); g.lineTo(0.09, 1.2); g.lineTo(0, 1.1); g.fill();
      // the ring hole's metal ring
      g.strokeStyle = '#8c8c98'; g.lineWidth = 0.09; g.beginPath(); g.arc(0, 2.38, 0.17, 0, 7); g.stroke();
      // name banner and petbe
      g.fillStyle = C.collar; g.beginPath(); g.roundRect(-0.78, 0.38, 1.56, 0.42, 0.2); g.fill();
      g.save(); g.scale(1, -1); g.fillStyle = C.cream; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'italic bold 0.3px Georgia, serif'; g.fillText('Noodle', 0, -0.59);
      g.fillStyle = C.ink; g.font = 'bold 0.14px sans-serif'; g.fillText('PETBE', 0, -2.02); g.restore();
      // a little location pin: the tag that finds him
      g.fillStyle = C.pin; g.beginPath(); g.arc(0.82, 0.62, 0.16, Math.PI, 0); g.lineTo(0.82, 0.36); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(0.82, 0.63, 0.06, 0, 7); g.fill();
    });
    P.innerShade('#4a3a44', { alpha: 0.18, blurPx: 6 });
  };
  return [pts, paint];
}

// ---- 3. the world's pieces (this town's own) -------------------------------------------------------------------
let rnd = P2.rng(11);
const between = (a, b) => a + rnd() * (b - a);
const K = {
  // a spring tree: a short trunk and a lobed crown of green with a scatter of pink blossom (slotted cross)
  tree: (h = between(6.5, 8.5), bloom = rnd() < 0.6) => { const seed = Math.floor(rnd() * 1e6); return P2.drawnPiece((g, ink) => {
    const r = P2.rng(seed), cw = h * 0.42;
    g.fillStyle = ink(C.trunk); D.poly(g, [[-0.32, 0], [0.32, 0], [0.18, h * 0.5], [-0.18, h * 0.5]]);
    g.fillStyle = ink(C.leafDark); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; D.ell(g, Math.cos(a) * cw * 0.62, h * 0.66 + Math.sin(a) * cw * 0.5, cw * 0.48, cw * 0.44); }
    g.fillStyle = ink(rnd() < 2 ? C.leaf : C.leafB); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3; D.ell(g, Math.cos(a) * cw * 0.4, h * 0.7 + Math.sin(a) * cw * 0.32, cw * 0.4, cw * 0.36); }
    g.fillStyle = ink(P2.shade(C.leafB, 0.12)); for (let k = 0; k < 4; k++) D.ell(g, (r() - 0.5) * cw * 0.9, h * 0.72 + (r() - 0.3) * cw * 0.5, cw * 0.22, cw * 0.18);
    if (bloom) { g.fillStyle = ink(C.blossom); for (let k = 0; k < 16; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * cw * 0.85; D.ell(g, Math.cos(a) * d, h * 0.68 + Math.sin(a) * d * 0.8, cw * 0.1, cw * 0.1); }
      g.fillStyle = ink(C.blossomB, 'print'); for (let k = 0; k < 10; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * cw * 0.8; D.ell(g, Math.cos(a) * d, h * 0.68 + Math.sin(a) * d * 0.8, cw * 0.05, cw * 0.05); } }
  }, { w: h * 0.95, h: h * 1.02, name: 'tree' }); },
  bush: (w = between(3.2, 4.4)) => { const seed = Math.floor(rnd() * 1e6), flower = [C.blossom, C.butter, C.cream][Math.floor(rnd() * 3)], body = rnd() < 0.5 ? C.leafDark : P2.shade(C.leaf, -0.1); return P2.drawnPiece((g, ink) => {
    const r = P2.rng(seed);
    g.fillStyle = ink(body); for (let k = 0; k < 6; k++) { const t = k / 5; D.ell(g, (t - 0.5) * w * 0.75, w * 0.18 + Math.sin(t * Math.PI) * w * 0.12, w * 0.2, w * 0.2); } D.rect(g, -w * 0.45, 0, w * 0.9, w * 0.2, 0.1);
    g.fillStyle = ink(C.leafB); for (let k = 0; k < 4; k++) D.ell(g, (k / 3 - 0.5) * w * 0.55, w * 0.22 + (k % 2) * 0.12, w * 0.15, w * 0.13);
    g.fillStyle = ink(flower); for (let k = 0; k < 7; k++) D.ell(g, (r() - 0.5) * w * 0.8, w * 0.12 + r() * w * 0.26, 0.13, 0.13);
  }, { w: w * 1.15, h: w * 0.6, name: 'bush' }); },
  tulips: () => { const seed = Math.floor(rnd() * 1e6), col = [C.pin, C.butter, C.blossom, '#e98b5c'][Math.floor(rnd() * 4)]; return P2.drawnPiece((g, ink) => {
    const r = P2.rng(seed), n = 5;
    g.fillStyle = ink(C.leafB); D.ell(g, 0, 0.18, 0.95, 0.24);
    for (let k = 0; k < n; k++) { const x = (k / (n - 1) - 0.5) * 1.5, h = 0.9 + r() * 0.6; g.fillStyle = ink(C.leafDark); D.rect(g, x - 0.05, 0.1, 0.1, h, 0.04); D.ell(g, x + 0.12, 0.45, 0.12, 0.3, -0.4);
      g.fillStyle = ink(k % 2 ? col : P2.shade(col, 0.15)); D.ell(g, x, h + 0.1, 0.19, 0.22); D.poly(g, [[x - 0.19, h + 0.15], [x - 0.12, h + 0.42], [x, h + 0.22], [x + 0.12, h + 0.42], [x + 0.19, h + 0.15]]); }
  }, { w: 2.3, h: 2.0, name: 'tulips' }); },
  fence: (w = 5) => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.cream); D.rect(g, -w / 2, 0.45, w, 0.22, 0.05); D.rect(g, -w / 2, 1.05, w, 0.22, 0.05);
    for (let x = -w / 2 + 0.15; x <= w / 2 - 0.1; x += 0.55) D.poly(g, [[x - 0.17, 0], [x + 0.17, 0], [x + 0.17, 1.45], [x, 1.62], [x - 0.17, 1.45]]);
    g.fillStyle = ink(P2.shade(C.cream, -0.15), 'print'); for (let x = -w / 2 + 0.15; x <= w / 2 - 0.1; x += 0.55) D.rect(g, x + 0.06, 0.05, 0.05, 1.3);
  }, { w: w + 0.3, h: 1.8, name: 'fence' }),
  mailbox: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.wood); D.rect(g, -0.1, 0, 0.2, 1.4);
    g.fillStyle = ink(C.door); D.rect(g, -0.45, 1.3, 0.9, 0.6, 0.28);
    g.fillStyle = ink(C.pin); D.rect(g, 0.42, 1.55, 0.08, 0.6); D.rect(g, 0.42, 1.95, 0.3, 0.2);
    g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.25, 1.5, 0.5, 0.14, 0.05);
  }, { w: 1.4, h: 2.3, name: 'mailbox' }),
  lamp: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#4f5560'); D.rect(g, -0.08, 0, 0.16, 3.2); D.rect(g, -0.25, 0, 0.5, 0.18, 0.05); D.poly(g, [[-0.34, 3.6], [0, 3.85], [0.34, 3.6]]);
    g.fillStyle = ink(C.window); D.rect(g, -0.24, 3.1, 0.48, 0.52, 0.06);
  }, { w: 0.9, h: 4.0, name: 'lamp' }),
  bench: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(P2.shade(C.wood, -0.25)); D.rect(g, -1.1, 0, 0.14, 0.9); D.rect(g, 0.96, 0, 0.14, 0.9);
    g.fillStyle = ink(C.wood); D.rect(g, -1.25, 0.65, 2.5, 0.2, 0.05); for (const y of [1.05, 1.35]) D.rect(g, -1.2, y, 2.4, 0.2, 0.05); D.rect(g, -1.05, 0.8, 0.12, 0.8); D.rect(g, 0.93, 0.8, 0.12, 0.8);
  }, { w: 2.7, h: 1.7, name: 'bench' }),
  sign: (text = 'PARK') => { const [pts] = P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -0.1, 0, 0.2, 2.2); D.poly(g, [[-0.9, 1.6], [0.7, 1.6], [1.05, 1.85], [0.7, 2.1], [-0.9, 2.1]]); }, { w: 2.3, h: 2.4, name: 'sign' });
    return [pts, (P) => { P.fill(C.wood); P.marks('hatch', { color: P2.shade(C.wood, -0.3), alpha: 0.35, size: 0.05 });
      P.layer([[-0.8, 1.66], [0.66, 1.66], [0.94, 1.85], [0.66, 2.04], [-0.8, 2.04]], C.cream);
      P.draw((g) => { g.save(); g.scale(1, -1); g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.26px Georgia, serif'; g.fillText(text, -0.05, -1.85); g.restore(); }); }]; },
  pin: (s = 1) => { const [pts] = P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.pin); D.ell(g, 0, 1.75 * s, 0.6 * s, 0.6 * s); D.poly(g, [[-0.5 * s, 1.45 * s], [0.5 * s, 1.45 * s], [0, 0.2 * s]]); D.rect(g, -0.08, 0, 0.16, 0.4 * s); }, { w: 1.4 * s, h: 2.5 * s, name: 'pin' });
    return [pts, (P) => { P.gradient(P2.shade(C.pin, 0.12), P2.shade(C.pin, -0.12), 0.6);
      P.layer((g) => { g.fillStyle = C.cream; g.beginPath(); g.arc(0, 1.75 * s, 0.34 * s, 0, 7); g.fill(); }, C.cream);
      P.draw((g) => { g.fillStyle = C.catGrey; g.beginPath(); g.arc(0, 1.72 * s, 0.2 * s, 0, 7); g.fill(); g.beginPath(); g.moveTo(-0.2 * s, 1.78 * s); g.lineTo(-0.16 * s, 2.0 * s); g.lineTo(-0.04 * s, 1.88 * s); g.fill(); g.beginPath(); g.moveTo(0.2 * s, 1.78 * s); g.lineTo(0.16 * s, 2.0 * s); g.lineTo(0.04 * s, 1.88 * s); g.fill();
        g.fillStyle = C.catWhite; g.beginPath(); g.moveTo(0, 1.86 * s); g.lineTo(0.1 * s, 1.6 * s); g.lineTo(-0.1 * s, 1.6 * s); g.fill(); }); }]; },
  stone: () => [P2.roughen(P2.shape.mound(rnd, { w: between(1.4, 2.2), h: between(0.7, 1.0), lobes: 3, depth: 0.1 }), rnd), (P) => { P.gradient('#d6ccb8', '#b3a690', 0.5); P.marks('dot', { color: '#8f8270', alpha: 0.35, size: 0.04 }); P.innerShade('#5a4a3a', { alpha: 0.3, blurPx: 6 }); }],
  reeds: () => { const seed = Math.floor(rnd() * 1e6); return P2.drawnPiece((g, ink) => { const r = P2.rng(seed); g.fillStyle = ink(C.leafB);
    for (let k = 0; k < 7; k++) { const x = (k / 6 - 0.5) * 1.2, h = 1.2 + r() * 0.9; D.poly(g, [[x - 0.09, 0], [x + 0.09, 0], [x + 0.05 + (r() - 0.5) * 0.4, h], [x - 0.02, h]]); }
    g.fillStyle = ink('#9a6a42'); D.rect(g, -0.25, 1.4, 0.12, 0.45, 0.06); D.rect(g, 0.22, 1.2, 0.12, 0.45, 0.06); }, { w: 1.8, h: 2.4, name: 'reeds' }); },
  pot: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.leaf); for (let k = 0; k < 5; k++) D.ell(g, (k - 2) * 0.18, 1.0 + Math.abs(k - 2) * -0.08, 0.16, 0.36, (k - 2) * 0.3);
    g.fillStyle = ink(C.blossom); D.ell(g, -0.2, 1.3, 0.13, 0.13); D.ell(g, 0.22, 1.25, 0.13, 0.13); D.ell(g, 0, 1.42, 0.13, 0.13);
    g.fillStyle = ink('#d98a62'); D.poly(g, [[-0.42, 0.75], [0.42, 0.75], [0.3, 0], [-0.3, 0]]); g.fillStyle = ink('#c2714e'); D.rect(g, -0.48, 0.66, 0.96, 0.18, 0.05); }, { w: 1.1, h: 1.7, name: 'pot' }),
  bowl: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.blossom); D.poly(g, [[-0.5, 0.36], [0.5, 0.36], [0.36, 0], [-0.36, 0]]); g.fillStyle = ink('#c99a66'); D.ell(g, 0, 0.42, 0.42, 0.1);
    g.fillStyle = ink(C.cream, 'print'); D.ell(g, 0, 0.18, 0.09, 0.07); }, { w: 1.1, h: 0.6, name: 'bowl' }),
  parcel: () => {
    const back = P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.kraftD); D.rect(g, -1.1, 0, 2.2, 1.6); D.poly(g, [[-1.1, 1.55], [-1.6, 2.15], [-0.9, 2.2], [-0.4, 1.55]]); D.poly(g, [[1.1, 1.55], [1.6, 2.15], [0.9, 2.2], [0.4, 1.55]]); }, { w: 3.4, h: 2.4, name: 'parcel back' });
    const [fpts] = P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.kraft); D.rect(g, -1.15, 0, 2.3, 1.45); }, { w: 2.5, h: 1.6, name: 'parcel front' });
    const fpaint = (P) => { P.gradient(P2.shade(C.kraft, 0.08), P2.shade(C.kraft, -0.1), 0.5); P.marks('hatch', { color: P2.shade(C.kraft, -0.25), alpha: 0.18, size: 0.04 });
      P.layer([[-0.2, 0], [0.2, 0], [0.2, 1.45], [-0.2, 1.45]], '#e8d7b6');
      P.layer([[-0.85, 0.35], [0.85, 0.35], [0.85, 1.1], [-0.85, 1.1]], C.cream);
      P.draw((g) => { g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.pin; g.font = 'bold 0.26px Georgia, serif'; g.fillText('petbe.shop', 0, -0.83); g.fillStyle = C.ink; g.font = '0.15px sans-serif'; g.fillText('for Noodle  ♥', 0, -0.56); g.restore(); });
      P.innerShade('#4a2a10', { alpha: 0.3, blurPx: 6 }); };
    return [{ pts: back[0], paint: (P) => { back[1](P); P.marks('hatch', { color: '#7a5634', alpha: 0.2, size: 0.04 }); }, z: 0 }, { pts: fpts, paint: fpaint, z: 0.5 }];
  },
  phone: () => { const [pts] = P2.drawnPiece((g, ink) => { g.fillStyle = ink('#4a3a44'); D.rect(g, -1.15, 0, 2.3, 4.0, 0.35); }, { w: 2.5, h: 4.2, name: 'phone' });
    return [pts, (P) => { P.fill('#4a3a44');
      P.layer([[-0.98, 0.35], [0.98, 0.35], [0.98, 3.7], [-0.98, 3.7]], '#e9efd8');
      P.draw((g) => { g.save(); g.beginPath(); g.rect(-0.98, 0.35, 1.96, 3.35); g.clip();
        g.fillStyle = '#c6d6a8'; g.fillRect(-0.98, 2.4, 0.9, 1.3); g.fillRect(0.2, 0.35, 0.8, 1.1); g.fillStyle = C.water; g.beginPath(); g.ellipse(0.55, 2.9, 0.35, 0.22, 0, 0, 7); g.fill();
        g.strokeStyle = '#fbf6ea'; g.lineWidth = 0.16; g.beginPath(); g.moveTo(-1, 1.0); g.bezierCurveTo(-0.2, 1.4, 0.1, 2.2, 1, 2.3); g.moveTo(-0.3, 0.3); g.lineTo(-0.1, 3.8); g.stroke();
        g.strokeStyle = C.pin; g.lineWidth = 0.07; g.setLineDash([0.12, 0.09]); g.beginPath(); g.moveTo(-0.6, 0.9); g.bezierCurveTo(-0.1, 1.5, 0.2, 2.0, 0.42, 2.55); g.stroke(); g.setLineDash([]);
        g.fillStyle = C.pin; g.beginPath(); g.arc(0.42, 2.85, 0.26, Math.PI, 0); g.lineTo(0.42, 2.45); g.closePath(); g.fill(); g.beginPath(); g.arc(0.42, 2.85, 0.26, 0, 7); g.fill();
        g.fillStyle = C.catGrey; g.beginPath(); g.arc(0.42, 2.85, 0.15, 0, 7); g.fill(); g.fillStyle = C.catWhite; g.beginPath(); g.moveTo(0.42, 2.96); g.lineTo(0.5, 2.76); g.lineTo(0.34, 2.76); g.fill();
        g.fillStyle = '#4f8f8a'; g.beginPath(); g.arc(-0.6, 0.9, 0.11, 0, 7); g.fill();
        g.fillStyle = 'rgba(251,246,234,0.92)'; g.beginPath(); g.roundRect(-0.9, 3.2, 1.8, 0.4, 0.1); g.fill();
        g.restore();
        g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.ink; g.font = 'bold 0.2px sans-serif'; g.fillText('Noodle ● 180 m', 0, -3.4); g.restore(); });
      P.innerShade('#1a1018', { alpha: 0.3, blurPx: 6 }); }]; },
  heart: (s = 1) => [P2.fromDrawing((g) => { D.ell(g, -0.26 * s, 0.75 * s, 0.32 * s, 0.32 * s); D.ell(g, 0.26 * s, 0.75 * s, 0.32 * s, 0.32 * s); D.poly(g, [[-0.56 * s, 0.68 * s], [0.56 * s, 0.68 * s], [0, 0.02]]); }, { w: 1.3 * s, h: 1.2 * s, name: 'heart' }),
    (P) => { P.gradient(P2.shade(C.pin, 0.15), P2.shade(C.pin, -0.1), 0.6); P.layer((g) => { g.fillStyle = C.blossomB; g.beginPath(); g.ellipse(-0.26 * s, 0.85 * s, 0.1 * s, 0.07 * s, -0.5, 0, 7); g.fill(); }, C.blossomB); }],
};

// the Codex art replaces the procedural prints of these kinds (same call shapes: popup(...K.kind(), opts))
Object.assign(K, {
  tree: (h = between(7, 9), bloom = rnd() < 0.55) => [bloom ? 'tree_bloom' : 'tree_green', h],
  bush: (w = between(3.2, 4.4)) => [rnd() < 0.5 ? 'bush_pink' : 'bush_yellow', w * 0.55],
  tulips: () => [rnd() < 0.5 ? 'tulips_pink' : 'tulips_yellow', between(1.5, 1.85)],
  fence: (w = 5) => ['fence', 1.7 * Math.min(1.1, w / 5)],
  mailbox: () => ['mailbox', 2.4], lamp: () => ['lamp', 4.0], bench: () => ['bench', 1.9], sign: () => ['sign', 2.5],
  pin: (s = 1) => ['pin', 2.6 * s], stone: () => ['stone', between(0.8, 1.15)], pot: () => ['pot', 1.6], heart: (s = 1) => ['heart', 1.4 * s],
  phone: () => ['phone', 3.8], parcel: () => ['parcel', 2.2],
});
const tagCard = () => ['tag', 2.9];

// the cottage: a box fold with a teal door, lit windows and a coral scalloped roof
function cottage(x, z, seed) {
  const n = boxFold({ w: 6.2, d: 4.2, wallH: 4.0, roofH: 2.6, paper: H.paper, seed, print: H.cardOpts(x, z), paints: {
    front: (P) => { const { box } = P; P.gradient(P2.shade(C.wall, 0.06), P2.shade(C.wall, -0.08), 0.5); P.marks('brick', { color: P2.shade(C.wall, -0.25), alpha: 0.25, size: 0.06 });
      P.layer([[-0.7, 0], [0.7, 0], [0.7, 2.3], [0, 2.7], [-0.7, 2.3]].map(([a, b]) => [a, b + box.y0]), C.door);
      P.draw((g) => { g.fillStyle = C.butter; g.beginPath(); g.arc(0.45, box.y0 + 1.2, 0.08, 0, 7); g.fill(); g.fillStyle = C.pin; g.beginPath(); g.arc(0, box.y0 + 2.05, 0.22, 0, 7); g.fill(); });
      for (const s of [-1, 1]) { P.layer([[s * 2.2 - 0.6, box.y0 + 1.5], [s * 2.2 + 0.6, box.y0 + 1.5], [s * 2.2 + 0.6, box.y0 + 2.9], [s * 2.2 - 0.6, box.y0 + 2.9]], C.cream);
        P.glow((g) => { g.fillStyle = C.window; g.fillRect(s * 2.2 - 0.48, box.y0 + 1.62, 0.96, 1.16); });
        P.draw((g) => { g.fillStyle = C.cream; g.fillRect(s * 2.2 - 0.05, box.y0 + 1.6, 0.1, 1.2); g.fillRect(s * 2.2 - 0.5, box.y0 + 2.17, 1.0, 0.08); });
        P.layer([[s * 2.2 - 0.75, box.y0 + 1.2], [s * 2.2 + 0.75, box.y0 + 1.2], [s * 2.2 + 0.7, box.y0 + 1.5], [s * 2.2 - 0.7, box.y0 + 1.5]], C.wood);
        P.layer((g) => { g.fillStyle = C.blossom; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(s * 2.2 - 0.55 + k * 0.27, box.y0 + 1.58, 0.14, 0, 7); g.fill(); } }, C.blossom); }
      P.innerShade('#5a3a2a', { alpha: 0.25, blurPx: 10 }); },
    gable: (P) => { P.gradient(P2.shade(C.wall, 0.0), P2.shade(C.wall, -0.12), 0.5); P.marks('brick', { color: P2.shade(C.wall, -0.25), alpha: 0.22, size: 0.08 }); P.innerShade('#5a3a2a', { alpha: 0.3, blurPx: 10 }); },
    roof: (P) => { P.gradient(P2.shade(C.roof, 0.06), P2.shade(C.roof, -0.1), 0.5); P2.scallopTiles(P, P.box, { color: P2.shade(C.roof, -0.28), rows: 7 }); P.innerShade('#4a1a10', { alpha: 0.25, blurPx: 8 }); },
  } });
  const h = node(n, 6.6, x, z, { solid: 3 });
  H.glowing(h.group);
  return h;
}

// keep fill off the lane and each page's stage
const keep = [], mark = (x, z, r) => keep.push([x, z, r]);
const free = (x, z, m = 0) => lane.dist(x, z) > 2.0 + m && !inPond(x, z, 1.25) && keep.every(([kx, kz, r]) => Math.hypot(x - kx, z - kz) > r + m);
const FLOWERS = [];

// ---- 4. the six stages ------------------------------------------------------------------------------------------
function stage(i, fn) { cur = i; rnd = P2.rng(100 + i * 17); fn(PAGES[i]); }

// 1. cover: Mabel and Noodle in front of their cottage
stage(0, ({ x, z }) => {
  cottage(x - 1.5, z - 6, 71); mark(x - 1.5, z - 6, 5);
  placeMabel(x + 1.2, z + 0.6, 'down', 'happy'); placeNoodle(x + 3.4, z + 1.2, 'sit', { tag: false }); mark(x + 2, z + 1, 3.2);
  popup(...K.fence(5), { x: x - 7.5, z: z - 2.2, yaw: 0.35 }); popup(...K.fence(4.5), { x: x + 6.3, z: z - 3, yaw: -0.3 }); mark(x - 7.5, z - 2.2, 2.6); mark(x + 6.3, z - 3, 2.4);
  popup(...K.mailbox(), { x: x - 4.6, z: z + 1.8, yaw: 0.2 }); mark(x - 4.6, z + 1.8, 1);
  popup(...K.pot(), { x: x - 3.4, z: z - 2.6, scale: 1.1 }); popup(...K.pot(), { x: x + 0.8, z: z - 2.8, scale: 0.95 });
  popup(...K.tree(8.5, true), { x: x - 10, z: z - 8, cross: true, sway: 0.6 }); popup(...K.tree(7.5, false), { x: x + 8, z: z - 9, cross: true, sway: 0.6 });
  mark(x - 10, z - 8, 3); mark(x + 8, z - 9, 3);
});
// 2. Noodle loves to explore: he slips out of the gate after a butterfly; Mabel, at the door, worries
stage(1, ({ x, z }) => {
  popup(...K.fence(6), { x: x - 4.5, z: z - 3.6, yaw: 0.1 }); popup(...K.fence(5), { x: x + 4.8, z: z - 3.8, yaw: -0.15 }); mark(x, z - 3.6, 8);
  placeMabel(x - 3.4, z - 1.2, 'cheeks', 'worried'); mark(x - 3.4, z - 1.2, 2);
  placeNoodle(x + 2.6, z + 1.6, 'walk', { tag: false, f: 1, scale: 1.2 }); mark(x + 2.6, z + 1.6, 2.4);
  popup(...K.tulips(), { x: x + 6.2, z: z + 0.4 }); popup(...K.tulips(), { x: x + 7.6, z: z - 0.8, scale: 0.9 }); FLOWERS.push([x + 6.5, z]);
  popup(...K.bush(), { x: x - 8.5, z: z - 1.5 }); popup(...K.tree(8, true), { x: x + 1, z: z - 10, cross: true, sway: 0.6 }); mark(x + 1, z - 10, 3);
  popup(...K.lamp(), { x: x - 0.6, z: z - 2.6 }); mark(x - 0.6, z - 2.6, 1);
});
// 3. the parcel from petbe.shop: a custom tag cut in Noodle's own face
stage(2, ({ x, z }) => {
  popup(...K.parcel(), { x: x - 4.6, z: z + 0.8, yaw: 0.25 }); mark(x - 4.6, z + 0.8, 2);
  placeMabel(x - 1.4, z - 0.8, 'hold', 'happy');
  popup(...tagCard(), { x: x + 1.2, z: z + 1.2, yaw: -0.1 });
  placeNoodle(x + 3.8, z + 0.4, 'sit', { tag: true }); mark(x + 0.6, z, 4.6);
  popup(...K.bowl(), { x: x + 4.2, z: z + 1.8, scale: 1.1 });
  cottage(x + 1, z - 8.5, 83); mark(x + 1, z - 8.5, 5);
  popup(...K.pot(), { x: x - 6, z: z - 2.2 }); popup(...K.bush(), { x: x + 7, z: z - 2.5 }); popup(...K.tulips(), { x: x + 5.6, z: z - 0.9, scale: 0.9 }); FLOWERS.push([x + 6, z - 1]);
  popup(...K.fence(5.5), { x: x - 7.4, z: z - 4.5, yaw: 0.25 }); mark(x - 7.4, z - 4.5, 2.8);
});
// 4. Noodle wanders into the big park and is out of sight among the flowers
stage(3, ({ x, z }) => {
  placeNoodle(x + 1.5, z - 0.5, 'walk', { tag: true, f: 1, scale: 0.95 }); mark(x + 1.5, z - 0.5, 2);
  for (const [dx, dz, s] of [[-1.6, 1.2, 1.1], [3.5, 1.0, 1.0], [0.2, 2.6, 1.05], [5.2, -1.5, 0.9]]) popup(...K.tulips(), { x: x + dx, z: z + dz, scale: s, sway: 0.5 });
  FLOWERS.push([x, z + 1], [x + 4, z]);
  popup(...K.bush(4.6), { x: x - 3.5, z: z - 2.4 }); popup(...K.bush(4.2), { x: x + 4.5, z: z - 3.4 });
  popup(...K.sign('PARK'), { x: x - 5.8, z: z + 2.4, yaw: 0.3 }); mark(x - 5.8, z + 2.4, 1.2);
  popup(...K.bench(), { x: x + 8, z: z - 6 }); mark(x + 8, z - 6, 1.6);
  for (const [a, r] of [[2.4, 1.05], [3.2, 1.08], [4.4, 1.04], [5.6, 1.06]]) popup(...K.reeds(), { x: POND.x + Math.cos(a) * POND.rx * r, z: POND.z + Math.sin(a) * POND.rz * r, sway: 0.6 });
  popup(...K.tree(9, true), { x: x - 2, z: z - 11, cross: true, sway: 0.6 }); popup(...K.tree(8, false), { x: x + 11, z: z - 9, cross: true, sway: 0.6 });
  mark(x - 2, z - 11, 3); mark(x + 11, z - 9, 3); mark(x + 1, z + 0.5, 4.5);
});
// 5. Mabel opens the app: the tag shows exactly where Noodle is
stage(4, ({ x, z }) => {
  placeMabel(x - 2.6, z + 0.2, 'phone', 'worried');
  { const [p, pa] = K.phone(); popup(p, pa, { x: x + 1.2, z: z - 0.4, scale: 1.05, yaw: -0.12 }); }
  mark(x - 0.6, z, 4);
  popup(...K.pin(0.9), { x: x + 6.4, z: z + 2.0, sway: 0.2 }); mark(x + 6.4, z + 2.0, 1.2);
  popup(...K.lamp(), { x: x - 6.2, z: z - 1.8 }); popup(...K.bench(), { x: x - 6, z: z - 5, yaw: 0.2 }); mark(x - 6, z - 3, 2.6);
  popup(...K.bush(), { x: x + 4.6, z: z - 3.2 }); popup(...K.tulips(), { x: x - 4.2, z: z + 2.6, scale: 0.9 }); FLOWERS.push([x - 4, z + 2]);
  popup(...K.tree(8.5, true), { x: x + 2, z: z - 10.5, cross: true, sway: 0.6 }); mark(x + 2, z - 10.5, 3);
});
// 6. found! a hug under the blossom tree; never lost again
const HEARTS = [];
stage(5, ({ x, z }) => {
  placeMabel(x - 0.8, z - 0.2, 'hug', 'happy');
  placeNoodle(x - 0.8, z + 0.9, 'sit', { tag: true, scale: 1.05 });
  popup(...K.pin(0.8), { x: x + 2.6, z: z - 0.6, sway: 0.2 }); mark(x, z, 3.8);
  popup(...K.tree(10, true), { x: x - 1.5, z: z - 7.5, cross: true, sway: 0.5 }); mark(x - 1.5, z - 7.5, 3.4);
  popup(...K.tulips(), { x: x + 4.6, z: z + 1.2 }); popup(...K.tulips(), { x: x - 5, z: z + 1.6, scale: 0.95 }); popup(...K.bush(), { x: x - 6.6, z: z - 2.4 }); popup(...K.bush(), { x: x + 6.5, z: z - 2.8 });
  FLOWERS.push([x + 4.6, z + 1], [x - 5, z + 1.5]);
  popup(...K.bench(), { x: x + 5.4, z: z - 6, yaw: -0.2 }); mark(x + 5.4, z - 6, 1.6);
  for (const [dx, dy, dz, s] of [[-2.4, 5.4, 0.2, 0.6], [0.7, 6.0, 0.4, 0.75], [-0.9, 6.7, -0.2, 0.5]]) {
    const [p, pa] = K.heart(s); const h = popup(p, pa, { x: x + dx, z: z + dz, yaw: 0 }); h.group.position.y = dy; HEARTS.push([h, dy, dx]);
  }
});

// ---- 5. the fill around each stage: groups of different garden pieces, trees behind, big blurred bushes in front --
PAGES.forEach((pg, i) => {
  cur = i; rnd = P2.rng(500 + i * 31);
  const kinds = ['bush', 'tulips', 'stone', 'pot', 'tulips', 'bush', 'stone', 'reeds'];
  for (let gz = pg.z - 16; gz <= pg.z + 9; gz += 2.6) for (let gx = pg.x - 20; gx <= pg.x + 20; gx += 2.6) {
    const px = gx + (rnd() - 0.5) * 2, pz = gz + (rnd() - 0.5) * 2;
    if (!free(px, pz, 0.6) || rnd() < 0.4) continue;
    mark(px, pz, 1.1);
    if (pz < pg.z - 8 && rnd() < 0.5) { popup(...K.tree(), { x: px, z: pz, cross: true, sway: 0.6 }); mark(px, pz, 2.6); continue; }
    const k = kinds[Math.floor(rnd() * kinds.length)];
    if (k === 'reeds' && i < 3) continue;
    popup(...K[k](), { x: px, z: pz, scale: 0.75 + rnd() * 0.35, sway: k === 'tulips' || k === 'reeds' ? 0.5 : 0 });
    if (k === 'tulips') FLOWERS.push([px, pz]);
  }
  // big near pieces over the bottom edge (the lens blurs them): the miniature scale
  for (const [dx, dz, s] of [[-9, 9.5, 1.8], [-1.5, 11, 1.6], [8, 10, 1.9], [13, 8, 1.5]]) popup(...(rnd() < 0.5 ? K.bush(4.2) : K.tulips()), { x: pg.x + dx, z: pg.z + dz, scale: s, sway: 0.3 });
});

// ---- 6. life: butterflies at the flower beds, blossom petals, birds, cloud shadows, the last page's hearts ----------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 23, wind: [0.9, 0.4] });
life.flyers({ count: 10, colors: ['#fff6e0', C.butter, C.blossom, '#bcd6ef'], anchors: FLOWERS.slice(0, 40), roam: 1.6 });
life.fallers({ count: 36, cut: 'petal', colors: [C.blossom, C.blossomB, '#fbe5e0'], size: [0.16, 0.24], land: 8 });
life.flock({ size: 4, height: 3.6, colors: ['#f6f1e6', '#e9e2d4'] });
life.cloudShadows({ count: 3, alpha: 0.1 });
H.onStep((t, dt) => {
  life.update(dt, H.target);
  for (const [h, y, dx] of HEARTS) { h.group.position.y = y + Math.sin(t * 1.3 + dx) * 0.18; h.group.rotation.z = Math.sin(t * 0.9 + dx) * 0.06; }
});

// ---- 7. turning pages: fold the old stage down, glide along the lane, the new stage pops up -----------------------
const cam = { x: PAGES[0].x, z: PAGES[0].z, from: null, t0: 0 };
let clock = 0, shown = 0;
const ease = (u) => u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
const GLIDE = 1.7;
function raise(i, delay) {
  const list = PAGES[i].list.slice().sort((a, b) => b.z - a.z);
  list.forEach((h, k) => H.fold(h, true, delay + Math.min(1.4, k * 0.045) + h.jit));
}
function lower(i) {
  const list = PAGES[i].list.slice().sort((a, b) => a.z - b.z);
  list.forEach((h, k) => H.fold(h, false, Math.min(0.5, k * 0.012)));
}
function go(i) {
  i = Math.max(0, Math.min(PAGES.length - 1, i));
  if (i === shown) return;
  lower(shown);
  cam.from = { x: cam.x, z: cam.z, to: i }; cam.t0 = clock;
  raise(i, 0.55 + GLIDE * 0.55);
  shown = i; onPage(i);
}
H.setCameraController((t, dt, ctx) => {
  clock = t;
  let x = PAGES[shown].x, z = PAGES[shown].z, lift = 0;
  if (cam.from) {
    const u = Math.min(1, Math.max(0, (t - cam.t0 - 0.35) / GLIDE)), e = ease(u);
    x = cam.from.x + (PAGES[shown].x - cam.from.x) * e; z = cam.from.z + (PAGES[shown].z - cam.from.z) * e;
    lift = Math.sin(Math.PI * e) * 9;
    if (u >= 1) cam.from = null;
  }
  cam.x = x; cam.z = z;
  const tgt = [x, 1.8, z + 1.2];
  ctx.target.set(...tgt);
  ctx.camera.position.set(...polarCameraPos({ target: tgt, azim: Math.sin(t * 0.12) * 0.03, pitchDeg: 44 + lift * 0.35, dist: 28 + lift, time: t, drift: 0.08 }));
  ctx.camera.lookAt(ctx.target);
  ctx.setFocus(x, 1.6, z + 0.6);
  ctx.fitShadow(ctx.lights, ctx.target);
});
H.cue(0.35, () => raise(0, 0));
H.onRestart(() => { shown = 0; cam.from = null; cam.x = PAGES[0].x; cam.z = PAGES[0].z; life.reset(H.target); onPage(0); });
life.reset(H.target);

// ---- 8. the page text (HTML paper card) ---------------------------------------------------------------------------
const TEXT = [
  { t: 'Mabel 和 Noodle', s: '这是 Mabel，和她的布偶猫 Noodle。<br>他们住在小镇巷子尽头的粉屋顶小屋里。', e: 'Mabel & Noodle', cover: true },
  { t: '爱探险的 Noodle', s: 'Noodle 有一双蓝眼睛，最爱追着蝴蝶溜出门去探险。<br>每一次，Mabel 都担心得不得了。', e: 'Noodle loves to explore, and Mabel always worries.' },
  { t: '一份特别的礼物', s: '有一天，petbe.shop 寄来一个包裹——<br>是一枚照着 Noodle 模样定制的宠物牌！Mabel 把它挂在粉色项圈上。', e: 'A Customized Pet Tag, made in Noodle’s own face.' },
  { t: '咦，Noodle 去哪儿了？', s: '午后，Noodle 又悄悄溜进了大公园，<br>钻进花丛里，一下子就不见了。', e: 'Noodle slips into the park and out of sight.' },
  { t: '打开手机，一看就知道', s: 'Mabel 不再慌张。宠物牌能定位 Noodle 的位置，<br>地图上的小粉点告诉她：就在前面的大树下！', e: 'The tag shows exactly where Noodle is.' },
  { t: '再也不怕走丢啦', s: '“找到你啦，Noodle！”<br>有了定制宠物牌，小猫再也不会走丢了。', e: 'Customized Pet Tag · petbe.shop', end: true },
];
const ui = document.getElementById('book');
const cap = document.getElementById('caption'), dots = document.getElementById('dots');
TEXT.forEach((_, i) => { const b = document.createElement('button'); b.className = 'dot'; b.setAttribute('aria-label', `第 ${i + 1} 页`); b.onclick = () => go(i); dots.appendChild(b); });
function onPage(i) {
  const T = TEXT[i];
  cap.classList.remove('in'); void cap.offsetWidth;
  cap.innerHTML = `<div class="num">${i + 1} / ${TEXT.length}</div><h1 class="${T.cover ? 'big' : ''}">${T.t}</h1><p>${T.s}</p><div class="en">${T.e}</div>`;
  cap.classList.add('in');
  [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
  document.getElementById('prev').disabled = i === 0; document.getElementById('next').disabled = i === TEXT.length - 1;
  ui.dataset.page = i;
}
document.getElementById('prev').onclick = () => go(shown - 1);
document.getElementById('next').onclick = () => go(shown + 1);
addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === ' ') go(shown + 1); if (e.key === 'ArrowLeft') go(shown - 1); });
window.book = { go, get page() { return shown; } };
onPage(0);
H.start();
setLoad(1);   // the first frame is drawn: lift the loading sheet
const lift = () => { const l = document.getElementById('loading'); if (l && !l.classList.contains('done')) { l.classList.add('done'); setTimeout(() => l.remove(), 600); } };
requestAnimationFrame(() => requestAnimationFrame(lift)); setTimeout(lift, 1500);   // the timer covers a tab opened in the background
