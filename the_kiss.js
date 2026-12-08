/* the_kiss.js — Klimt's "The Kiss" (1907-08) rebuilt from characters.
 * All geometry below is in "painting space": a 676 x 676 square.      */
'use strict';

/* ═══ 1. LAYOUT ═══════════════════════════════════════════════════ */
const W = 1080, H = 1920;                 // video frame
const ART_H = H;                          // the entire 9:16 canvas is artwork
const SCALE = 1.8, OX = 60, OY = -193.333333; // fit full artwork, centered
const BASE = { w: 6, h: 9, font: 10 };    // main character grid
const FINE = { w: 3, h: 4, font: 5 };         // detail grid: faces and hands
const MONO = '"JetBrains Mono", "DejaVu Sans Mono", Consolas, Menlo, monospace';
const SEED = 1908;

/* ═══ 2. SEEDED RANDOMNESS ════════════════════════════════════════ */
// Same input, same output: nothing flickers and every replay matches.
function hash(x, y, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) +
           Math.imul((s + SEED) | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, s = 0) {             // smooth value noise, 0..1
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
  const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s);
  const c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function rng(seed) {                      // mulberry32 sequence
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ═══ 3. GEOMETRY: SVG paths -> polygons ══════════════════════════ */
// Supports absolute M, L, Q, C, Z. Curves are sampled into points.
function path(d) {
  const t = d.match(/[MLQCZ]|-?[\d.]+/g), pts = [];
  let i = 0, cmd = 'M', px = 0, py = 0;
  const num = () => +t[i++];
  while (i < t.length) {
    if (/[MLQCZ]/.test(t[i])) cmd = t[i++];
    if (cmd === 'Z') { pts.push(pts[0]); continue; }
    if (cmd === 'M' || cmd === 'L') {
      px = num(); py = num(); pts.push([px, py]);
    } else {
      const n = cmd === 'Q' ? 2 : 3, c = [[px, py]];
      for (let k = 0; k < n; k++) c.push([num(), num()]);
      for (let s = 1; s <= 14; s++) {
        let q = c;                        // de Casteljau
        while (q.length > 1) {
          q = q.slice(1).map((p, j) => [q[j][0] + (p[0] - q[j][0]) * s / 14,
                                        q[j][1] + (p[1] - q[j][1]) * s / 14]);
        }
        pts.push(q[0]);
      }
      [px, py] = c[n];
    }
  }
  return pts;
}
function bounds(p) {
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
function inside(poly, x, y) {             // even-odd point in polygon
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}
function nearest(poly, x, y) {            // distance, tangent, arc length
  let best = 1e9, angle = 0, along = 0, run = 0;
  for (let i = 1; i < poly.length; i++) {
    const [ax, ay] = poly[i - 1], dx = poly[i][0] - ax, dy = poly[i][1] - ay;
    const len2 = dx * dx + dy * dy || 1e-6;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
    const d = Math.hypot(x - ax - dx * k, y - ay - dy * k);
    if (d < best) { best = d; angle = Math.atan2(dy, dx); along = run + k * Math.sqrt(len2); }
    run += Math.sqrt(len2);
  }
  return [best, angle, along];
}
const lineChar = a => '-\\|/'[Math.round(((a + Math.PI) % Math.PI) / (Math.PI / 4)) % 4];

/* ═══ 4. COLOR ════════════════════════════════════════════════════ */
const C = {
  goldHi: [255, 226, 128], gold: [236, 186, 52], goldMid: [200, 148, 40],
  goldLo: [140, 98, 28], black: [14, 20, 16], silver: [208, 200, 170],
  white: [240, 232, 208], red: [208, 40, 34], pink: [200, 72, 108],
  blue: [46, 78, 160], green: [44, 128, 82], leaf: [90, 160, 72],
  skin: [208, 188, 164], skinMan: [170, 154, 132], blush: [204, 126, 104],
  ink: [70, 42, 30], lip: [176, 46, 34], hairW: [138, 66, 32], hairM: [18, 66, 42],
};
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = c => `rgb(${Math.min(255, c[0]) | 0},${Math.min(255, c[1]) | 0},${Math.min(255, c[2]) | 0})`;
const pick = (set, r) => set[Math.floor(r * set.length) % set.length];
const RAMP = ' .:;~=+*oO%#@';             // sparse -> dense
const density = v => RAMP[Math.max(1, Math.min(RAMP.length - 1, Math.round(v * (RAMP.length - 1))))];

/* ═══ 5. THE ASCII ENGINE ═════════════════════════════════════════ */
// A Layer collects one glyph per grid cell. paint(x, y) returns
// [char, color, groundStrength] and order(x, y) sets reveal time.
class Layer {
  constructor() { this.cells = new Map(); this.groups = []; this.group = -1; }

  begin(kind) { this.group = this.groups.push(kind) - 1; }
  end() { this.group = -1; }

  scan([x0, y0, x1, y1], g, visit) {      // visit every cell in a box
    const c0 = Math.max(0, Math.floor((x0 - OX) * SCALE / g.w));
    const r0 = Math.max(0, Math.floor((y0 - OY) * SCALE / g.h));
    const c1 = Math.min(Math.ceil(W / g.w), Math.ceil((x1 - OX) * SCALE / g.w));
    const r1 = Math.min(Math.ceil(ART_H / g.h), Math.ceil((y1 - OY) * SCALE / g.h));
    for (let r = r0; r < r1; r++)
      for (let c = c0; c < c1; c++)
        visit((c + 0.5) * g.w / SCALE + OX, (r + 0.5) * g.h / SCALE + OY, c, r);
  }
  put(c, r, g, spec, order) {
    if (!spec) return;
    const [ch, color, ground = 0.3] = spec;
    this.cells.set(g.w * 100000 + r * 1000 + c, {
      x: c * g.w, y: r * g.h, g, ch, fg: css(color),
      bg: css(shade(color, ground)), order, group: this.group,
    });
  }
  fill(poly, paint, order, g = BASE) {
    this.scan(bounds(poly), g, (x, y, c, r) => {
      if (inside(poly, x, y)) this.put(c, r, g, paint(x, y, c, r), order(x, y, c, r));
    });
  }
  stroke(poly, width, color, order, g = BASE, chars = null, ground = 0.3) {
    const [x0, y0, x1, y1] = bounds(poly);
    this.scan([x0 - width, y0 - width, x1 + width, y1 + width], g, (x, y, c, r) => {
      const [d, a, s] = nearest(poly, x, y);
      if (d > width / 2) return;
      const ch = chars ? pick(chars, hash(c, r, 7)) : lineChar(a);
      this.put(c, r, g, [ch, color, ground], order(s, x, y));
    });
  }
  oval(cx, cy, rx, ry, paint, order, g = BASE) {
    this.scan([cx - rx, cy - ry, cx + rx, cy + ry], g, (x, y, c, r) => {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (d <= 1) this.put(c, r, g, paint(d, Math.atan2(y - cy, x - cx), c, r), order(x, y));
    });
  }
  // A concentric ornament: outline ring, inner field, bright or dark eye.
  ring(cx, cy, rad, outer, inner, eye, order, g = BASE) {
    this.begin('ring');
    this.oval(cx, cy, rad, rad * 0.92, (d, a) =>
      d > 0.58 ? [d > 0.82 ? lineChar(a + Math.PI / 2) : 'O', outer, 0.78]
        : d > 0.3 ? ['o', inner, 0.72] : ['@', eye, 0.8],
      () => order, g);
    this.end();
  }
  list() { return [...this.cells.values()].sort((a, b) => a.order - b.order); }
}

/* ═══ 6. THE DRAWING: traced shapes ═══════════════════════════════ */
const FRAME = path('M 60 -194 L 660 -194 L 660 874 L 60 874 Z');
const SHAPE = {
  // the golden cloak that wraps both lovers
  aura: path(`M 250 21 C 290 9 362 6 396 19 C 428 33 452 66 458 100
    C 461 125 452 140 445 152 C 446 190 466 205 475 240 C 486 285 486 310 497 348
    C 509 385 504 415 507 450 C 505 476 488 495 460 499 C 428 502 400 522 370 536
    C 335 552 285 554 252 541 C 224 529 214 502 207 466 C 192 405 193 345 189 285
    C 188 225 198 165 196 105 C 194 55 215 34 250 21 Z`),
  robe: path(`M 207 72 C 215 55 235 48 250 45 C 270 65 300 82 337 88 L 337 150
    C 350 165 346 180 331 200 C 319 235 322 270 328 320 C 332 380 338 440 346 495
    L 346 540 C 310 553 275 551 252 541 C 224 529 214 502 207 466 C 192 405 193 345 190 285
    C 189 225 200 165 198 105 Z`),
  gown: path(`M 337 170 C 352 155 395 150 420 164 C 411 215 400 270 397 330
    C 407 365 400 390 394 425 C 400 455 415 480 446 499 C 420 508 390 526 370 536
    L 346 540 C 346 470 330 390 328 320 C 321 262 320 220 337 170 Z`),
  panel: path(`M 243 322 C 262 318 278 325 279 342 C 281 358 300 362 299 382
    C 300 400 290 412 272 408 C 250 404 242 398 244 380 C 246 360 238 340 243 322 Z`),
  sleeve: path(`M 190 240 C 220 240 245 246 262 258 C 285 270 305 264 330 270
    L 328 281 C 295 280 270 274 240 274 C 220 272 200 268 190 266 Z`),
  meadow: path(`M 60 510 C 100 505 150 488 205 470 C 215 500 224 528 252 541
    C 285 554 335 552 370 536 C 400 522 428 502 460 499 C 475 490 482 470 505 468
    C 530 480 538 505 541 535 C 548 590 552 640 556 680 L 60 680 Z`),
  neck: path(`M 247 46 C 268 36 300 18 335 17 C 322 30 318 50 322 62 C 330 74 342 80 350 88
    C 325 90 300 86 285 80 C 268 70 255 58 247 46 Z`),
  jaw: path(`M 338 82 C 358 90 380 82 398 70 L 405 77 C 392 84 378 87 368 93
    C 358 98 346 94 338 82 Z`),
  hairM: path(`M 317 46 C 316 28 330 15 358 12 C 385 9 402 24 406 36 C 415 44 412 56 403 64
    C 392 76 376 82 362 88 C 350 90 344 82 336 76 C 324 68 317 58 317 46 Z`),
  hairW: path(`M 397 71 C 405 62 407 48 415 50 C 436 60 454 80 456 106
    C 456 126 446 142 436 147 C 428 135 420 124 414 118 C 426 104 431 88 425 79
    C 417 73 406 72 397 71 Z`),
  locks: path(`M 337 86 C 350 90 362 96 362 103 C 352 108 346 118 340 128
    C 332 124 330 100 337 86 Z`),
  face: path(`M 361 99 C 368 89 386 83 402 76 C 416 72 428 77 428 88 C 429 101 421 114 411 121
    C 402 127 394 122 386 117 C 378 111 372 109 365 107 C 360 105 358 103 361 99 Z`),
  chest: path(`M 362 143 C 372 128 396 124 408 133 C 416 142 420 152 424 160
    C 410 168 396 158 380 156 C 370 158 360 158 354 156 C 360 152 361 148 362 143 Z`),
  handW: path(`M 320 148 C 330 138 336 124 345 114 C 354 105 366 108 375 113
    C 386 117 396 118 399 124 C 398 129 388 127 376 126 C 384 130 378 134 370 132
    C 368 140 358 140 354 146 C 346 150 334 148 322 154 Z`),
  handM: path(`M 406 119 C 408 114 414 116 420 122 C 428 130 436 140 442 148
    C 440 154 434 156 429 150 C 421 151 417 143 414 137 C 409 133 405 125 406 119 Z`),
  arm: path(`M 321 186 C 326 181 332 190 336 198 L 340 210 L 346 200 C 354 197 366 199 373 201
    C 368 215 359 230 351 247 C 346 257 334 258 331 246 C 326 228 318 205 321 186 Z`),
  leg: path(`M 442 456 C 465 453 490 453 505 452 C 512 441 528 440 537 447
    C 543 460 548 478 551 492 C 550 502 543 510 537 507 C 531 496 527 488 518 481
    C 500 477 478 481 462 486 C 452 490 445 488 442 480 Z`),
};

// The man's robe: [x, y, width, height, type]  0 black, 1 framed, 2 silver
const ROBE_BLOCKS = [
  [214,66,8,24,0],[229,63,4,22,0],[232,92,4,22,2],[277,80,5,27,0],[319,86,9,20,0],
  [205,116,6,24,0],[219,114,6,24,0],[229,139,6,18,0],[312,108,5,33,0],[196,162,6,23,0],
  [215,160,7,26,0],[242,157,4,28,0],[298,146,5,6,0],[316,163,6,9,0],[325,148,4,6,0],
  [200,208,4,18,0],[210,202,5,27,1],[222,207,12,22,2],[250,181,6,36,0],[254,222,4,21,0],
  [268,181,10,22,0],[265,238,10,19,1],[280,238,4,23,0],[289,245,11,13,1],[307,239,7,16,0],
  [191,284,8,18,1],[202,285,4,18,0],[213,272,9,14,2],[223,272,6,14,0],[241,281,4,26,0],
  [265,278,6,35,0],[277,279,6,34,0],[300,295,9,17,1],[320,290,5,14,2],[194,321,4,9,0],
  [206,322,14,41,0],[211,338,7,16,1],[231,350,7,26,1],[232,311,4,10,0],[305,357,17,39,0],
  [309,373,8,18,1],[296,357,6,6,0],[194,362,9,12,2],[199,378,10,24,2],[220,378,6,19,1],
  [243,375,5,30,0],[203,394,7,31,0],[216,398,4,29,0],[247,402,5,20,1],[265,403,7,22,0],
  [286,406,4,22,1],[299,406,5,22,0],[274,425,5,19,0],[285,418,5,22,1],[334,423,5,15,0],
  [215,449,6,16,1],[233,442,6,13,1],[262,443,7,13,0],[272,443,6,12,0],[304,443,4,14,0],
  [317,445,5,12,1],[284,457,6,28,1],[297,459,5,22,1],[231,463,17,53,0],[264,485,6,23,1],
  [293,487,5,27,0],[318,481,17,49,0],[232,521,5,14,0],[278,515,4,20,0],[254,532,6,9,1],
  [282,535,6,12,1],[323,530,4,9,1],[333,455,4,17,0],[343,421,17,28,2],[343,447,15,30,2],
];
// Flower beds on the dress: [cx, cy, rx, ry, field, ringColor, [[x, y, r]...]]
const BEDS = [
  [354,186,20,19,C.green,C.red,[[345,176,6],[358,175,5],[368,184,6],[342,189,6],[355,188,6],[350,199,5],[364,197,6]]],
  [405,181,10,18,C.green,C.red,[[405,170,5],[402,182,6],[409,191,5]]],
  [379,243,29,25,C.green,C.pink,[[372,226,7],[393,229,6],[384,238,8],[401,241,7],[360,244,7],[373,252,8],[394,248,7],[364,261,7],[385,263,7],[397,259,7]]],
  [349,305,20,17,[32,70,76],C.blue,[[346,296,7],[360,297,6],[337,307,6],[352,309,7],[343,317,5],[359,315,6]]],
  [380,384,18,19,[36,66,50],C.pink,[[377,376,8],[390,372,6],[371,390,6],[384,392,7],[380,400,5]]],
  [381,476,25,20,C.green,C.red,[[364,466,6],[379,463,6],[392,467,6],[370,477,7],[386,479,6],[397,477,5],[363,489,6],[377,491,6],[392,490,6]]],
  [327,256,7,15,C.green,C.red,[[327,247,5],[328,260,5]]],
];
// Gold and silver ovals on the dress: [x, y, r, color]
const OVALS = [
  [341,285,6,C.goldHi],[354,277,5,C.goldHi],[372,282,6,C.goldHi],[340,298,4,C.goldHi],
  [376,319,8,C.goldHi],[388,340,10,C.silver],[354,337,6,C.goldHi],[381,353,7,C.goldHi],
  [399,357,5,C.goldHi],[349,364,11,C.silver],[364,371,6,C.goldHi],[371,414,7,C.goldHi],
  [394,441,10,C.silver],[366,439,6,C.green],[352,394,5,C.silver],[391,315,4,C.goldHi],
  [337,339,5,C.goldHi],[363,415,4,C.silver],[355,427,5,C.goldHi],[404,505,7,C.goldHi],
];
// Ornaments on the cape: [x, y, r, eyeColor]
const CAPE_RINGS = [
  [442,198,6,C.red],[422,219,7,C.red],[419,245,11,C.red],[448,246,14,C.red],[470,260,6,C.white],
  [438,268,5,C.red],[457,275,8,C.red],[416,280,11,C.goldLo],[449,296,14,C.red],[473,308,9,C.white],
  [424,318,7,C.silver],[419,347,8,C.goldLo],[464,338,12,C.red],[446,372,19,C.red],[414,367,6,C.red],
  [418,395,9,C.silver],[449,405,13,C.red],[480,408,11,C.silver],[445,436,9,C.white],[409,432,6,C.red],
  [485,362,8,C.goldLo],[491,386,10,C.white],[470,462,8,C.goldLo],[431,225,4,C.goldLo],
  [424,470,9,C.goldLo],[439,175,5,C.silver],[474,430,6,C.red],
];
const VINES = [
  'M 350 535 C 338 575 372 600 356 630 C 350 650 362 668 374 680',
  'M 372 532 C 385 570 372 610 392 650 L 398 680',
  'M 408 520 C 424 560 402 600 416 640 C 424 660 408 672 412 680',
  'M 438 505 C 436 545 458 575 450 615 C 446 640 462 660 455 680',
  'M 466 498 C 482 535 462 580 478 620 C 486 645 468 665 474 680',
  'M 490 478 C 498 520 514 555 508 600 C 505 630 522 655 520 680',
  'M 504 482 C 520 520 540 545 534 590 C 530 620 545 650 536 680',
].map(path);
// Big blossoms in the meadow [x, y, r]
const BLOSSOMS = [
  [220,596,11],[243,615,7],[255,614,7],[268,604,7],[288,609,8],[262,620,7],[250,650,13],
  [307,585,10],[352,642,11],[378,583,9],[432,542,10],[186,540,7],[142,566,9],[118,615,8],
  [165,646,10],[300,660,8],[205,575,6],[395,665,9],[135,520,6],[84,570,8],
];

/* ═══ 7. TEXTURES ═════════════════════════════════════════════════ */
function goldLeaf(x, y, c, r) {           // antique mosaic background
  const cloud = noise(x / 55, y / 55) * 0.65 + noise(x / 13, y / 13, 2) * 0.35;
  const edge = Math.min(1.75, Math.max(0, Math.hypot((x - 335) / 330, (y - 270) / 400) - 0.35));
  let col = mix([88, 63, 20], [200, 148, 42], cloud);
  col = mix(col, [64, 62, 30], noise(x / 34, y / 40, 9) * 0.6);
  if (x > 455) col = shade(col, 0.82);
  const px = Math.floor(x / 15), py = Math.floor((y + hash(px, 0, 3) * 20) / 19);
  const patch = hash(px, py, 4);          // rectangular leaf squares
  const strength = x > 450 && y < 340 ? 0.34 : 0.1;
  if (patch < strength) col = shade(col, patch < strength / 2 ? 1.34 : 0.68);
  col = shade(col, 1 - edge * 0.46);
  const h = hash(c, r, 5);
  if (h > 0.988) return [pick('*o+', hash(c, r, 6)), mix(col, C.goldHi, 0.75), 0.2];
  if (patch < strength) return [pick('=#%:', hash(px, py, 8)), col, 0.55];
  return [density(cloud * 0.6 + (h - 0.5) * 0.3), shade(col, 1.14), 0.58];
}
function robeGold(x, y, c, r) {           // tall tessellated tiles
  const col = Math.floor((x + noise(0, y / 60, 11) * 6) / 9);
  const row = Math.floor((y + hash(col, 1, 12) * 40) / 21);
  const k = hash(col, row, 13);
  let tone = k < 0.06 ? C.goldLo : k < 0.22 ? C.goldMid : k < 0.84 ? C.gold : C.goldHi;
  if (k > 0.93) tone = C.silver;
  tone = shade(tone, 0.86 + noise(x / 20, y / 20, 14) * 0.28 - Math.max(0, 215 - x) / 130);
  return [hash(c, r, 15) < 0.75 ? pick('|=+:', k) : pick('#%;', hash(c, r, 16)), tone, 0.68];
}
function swirlGold(x, y, base) {          // Klimt's spiral engraving
  let best = 1e9, dx = 0, dy = 0;
  const gx = Math.floor(x / 24), gy = Math.floor(y / 24);
  for (let i = gx - 1; i <= gx + 1; i++) for (let j = gy - 1; j <= gy + 1; j++) {
    const ax = x - (i + 0.2 + hash(i, j, 21) * 0.6) * 24;
    const ay = y - (j + 0.2 + hash(i, j, 22) * 0.6) * 24;
    if (ax * ax + ay * ay < best) { best = ax * ax + ay * ay; dx = ax; dy = ay; }
  }
  const d = Math.sqrt(best), a = Math.atan2(dy, dx);
  const wave = Math.sin(d * 0.95 - a);    // Archimedean spiral
  const tone = shade(base, 0.9 + noise(x / 26, y / 26, 23) * 0.22);
  if (d < 14 && wave > 0.45) return [lineChar(a + Math.PI / 2), mix(tone, C.goldHi, 0.85), 0.78];
  if (d < 14 && wave < -0.7) return ['o', shade(tone, 0.68), 0.74];
  return [pick(':;+=*', hash(x * 3, y * 3, 24)), tone, 0.7];
}
function meadowGreen(x, y, c, r) {
  const v = noise(x / 18, y / 14, 31), h = hash(c, r, 32);
  let col = mix([20, 70, 46], [76, 134, 50], v);
  if (h > 0.9) col = pick([C.goldMid, C.blue, [196, 90, 120], C.goldHi, [214, 96, 40]], hash(c, r, 33));
  const ch = h > 0.9 ? pick('*o@+', hash(c, r, 34)) : pick('|/\;:|"\'', h);
  return [ch, shade(col, 1.18 - Math.max(0, y - 640) / 130), 0.42];
}
function skin(tone, cx, cy, radius) {     // soft light from upper left
  return (x, y, c, r) => {
    const light = 1.04 - Math.hypot(x - cx + 8, y - cy + 6) / radius * 0.34;
    const col = shade(tone, light + (noise(x / 5, y / 5, 41) - 0.5) * 0.12);
    return [density(light - 0.6 + (hash(c, r, 42) - 0.5) * 0.2), col, 0.7];
  };
}

/* ═══ 8. THE SEVEN STAGES ═════════════════════════════════════════ */
// Each function adds one layer to the artwork.

function gold(L) {
  // gold leaf, laid one character at a time
  L.fill(FRAME, goldLeaf,
    (x, y, c, r) => y + hash(c, r, 1) * 90);
  // loose squares of brighter leaf
  const random = rng(SEED);
  for (let i = 0; i < 46; i++) {
    const x = 100 + random() * 520, y = 10 + random() * 440;
    const s = 6 + random() * 11, tone = shade(C.goldMid, 0.55 + random() * 0.4);
    L.begin('block');
    L.fill(box(x, y, s, s * 1.15), (px, py, c, r) =>
      hash(c, r, i) < 0.7 ? [pick('#=:%', hash(c, r, 2)), tone, 0.5] : null,
      () => 200 + i * 9);
    L.end();
  }
}

function meadow(L) {
  const up = (x, y) => 680 - y + hash(x * 7, y * 7) * 30;
  L.fill(SHAPE.meadow, meadowGreen, up);
  const random = rng(SEED + 1);
  for (let i = 0; i < 520; i++) {         // tiny flowers
    const x = 100 + random() * 450, y = 478 + random() * 200;
    const col = pick([C.goldHi, C.blue, C.pink, C.white, C.red], random());
    if (!inside(SHAPE.meadow, x, y)) continue;
    L.oval(x, y, 3.4, 3.4, d => d < 0.5 ? ['@', C.goldHi, 0.4]
      : [pick('*+o', random()), col, 0.4], () => up(x, y) + 12);
  }
  for (const [x, y, r] of BLOSSOMS)       // magenta blossoms
    L.oval(x, y, r, r, (d, a) => d < 0.28 ? ['@', C.goldHi, 0.5]
      : d < 0.46 ? ['o', C.black, 0.6]
      : [Math.cos(a * 6) > 0 ? '%' : '*', C.pink, 0.55],
      () => up(x, y) + 25);
}

function aura(L) {
  const down = (x, y) => 400 + y + noise(x / 20, y / 20) * 70;
  L.fill(SHAPE.aura, (x, y) => swirlGold(x, y, C.gold), down);
  L.fill(SHAPE.robe, robeGold, down);
  L.fill(SHAPE.gown, (x, y, c, r) => [pick(':;|=o', hash(c, r)),
    shade([222, 168, 50], 0.9 + noise(x / 6, y / 22) * 0.3), 0.68], down);
  L.fill(SHAPE.sleeve, (x, y) => swirlGold(x, y, [250, 206, 78]), down);
  L.fill(SHAPE.panel, (x, y) => swirlGold(x, y, [244, 198, 66]), down);
  L.stroke(SHAPE.panel, 2.6, C.goldMid, down);
  // dark contact shadow, then the bright golden contour
  L.stroke(SHAPE.aura, 9, C.goldLo, s => s * 0.4, BASE, ':;', 0.45);
  L.stroke(SHAPE.aura, 4, [255, 214, 96], s => s * 0.4, BASE, '@#%', 0.66);
  L.stroke(SHAPE.sleeve, 2.6, C.goldMid, down);
  L.stroke(SHAPE.gown, 3.2, C.goldLo, down);
}

function blocks(L) {
  ROBE_BLOCKS.forEach(([x, y, w, h, type], i) => {
    const shape = box(x, y, w, h, (hash(i, 0) - 0.5) * 0.14);
    const face = [C.black, C.silver, C.silver][type];
    L.begin('block');
    L.fill(shape, (px, py, c, r) => type === 0
      ? [pick('#%', hash(c, r)), [30, 44, 34], 0.4]
      : [pick('=:+', hash(c, r)), face, 0.55], () => i);
    if (type !== 2)                       // frame each tile
      L.stroke(shape, 3, type ? C.black : C.goldHi,
        () => i + 0.5, BASE, null, type ? 0.6 : 0.4);
    L.end();
  });
  // the great black rectangle on his shoulder
  const big = path('M 243 94 L 272 91 L 281 153 L 251 157 Z');
  L.begin('block');
  L.fill(big, () => ['#', [24, 38, 28], 0.4], () => 90);
  L.stroke(big, 3, C.goldHi, () => 91);
  L.end();
}

function dress(L) {
  const down = (x, y) => y + hash(x, y) * 8;
  BEDS.forEach(([cx, cy, rx, ry, field, tone, rings]) => {
    L.oval(cx, cy, rx, ry, (d, a, c, r) =>
      [pick('*+%;', hash(c, r)), field, 0.55], () => cy);
    rings.forEach(([x, y, r]) =>
      L.ring(x, y, r + 0.6, tone, mix(tone, C.white, 0.5), C.black, cy + y / 20, FINE));
  });
  OVALS.forEach(([x, y, r, tone]) =>
    L.ring(x, y, r + 0.5, shade(tone, 0.55), tone, mix(tone, C.white, 0.3), y, FINE));
  CAPE_RINGS.forEach(([x, y, r, eye]) =>
    L.ring(x, y, r, C.goldLo, C.goldHi, eye, y + 20, FINE));
  const random = rng(SEED + 2);
  for (let i = 0; i < 90; i++) {          // seed beads
    const x = 325 + random() * 80, y = 160 + random() * 365;
    if (inside(SHAPE.gown, x, y))
      L.oval(x, y, 2.4, 2.4, () => ['o', [92, 66, 30], 0.6], () => y);
  }
  for (const [x, y] of [[372,166],[387,171],[401,172],[378,181],
                        [390,184],[382,196],[396,198]]) {
    L.begin('block');                     // little square mosaics
    L.stroke(box(x - 5, y - 5, 10, 10), 2.8, [120, 80, 24],
      () => y, BASE, null, 0.8);
    L.end();
  }
  vines(L, 540);
}

function lovers(L) {
  man(L, 0);                              // neck, jaw, wreath of leaves
  womanHair(L, 1000);                     // auburn hair and blossoms
  womanBody(L, 2000);                     // shoulder, arm and feet
  womanFace(L, 3000);                     // closed eyes, nose, lips
  hands(L, 4000);                         // the embrace
}

function finish(L) {
  const random = rng(SEED + 3);
  for (let i = 0; i < 420; i++) {         // gold dust on the leaf
    const x = 100 + random() * 530, y = 8 + random() * 470;
    const when = random() * 100, ch = pick('.+*.', random());
    if (inside(SHAPE.aura, x, y) || inside(SHAPE.meadow, x, y)) continue;
    L.oval(x, y, 2.3, 3, () => [ch, C.goldHi, 0.2], () => when);
  }
  L.stroke(SHAPE.aura, 2.2, [255, 232, 150], s => s / 12, BASE, '*+.', 0.66);
  vines(L, 120, true);                    // glints along the vines
}

/* ═══ 9. STAGE HELPERS ════════════════════════════════════════════ */
function box(x, y, w, h, tilt = 0) {
  const cx = x + w / 2, cy = y + h / 2, c = Math.cos(tilt), s = Math.sin(tilt);
  const p = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
    .map(([a, b]) => [cx + (a - cx) * c - (b - cy) * s, cy + (a - cx) * s + (b - cy) * c]);
  return [...p, p[0]];
}
function vines(L, start, glintsOnly = false) {
  const random = rng(SEED + 4);
  VINES.forEach((v, i) => {
    const when = (s, x, y) => glintsOnly ? i * 10 + s / 10 : start + s / 3;
    if (!glintsOnly) L.stroke(v, 3.2, C.gold, when, BASE, null, 0.68);
    for (let k = 2; k < v.length; k += 2) {
      const [x, y] = v[k], side = (k % 4 ? 1 : -1) * (3 + random() * 3);
      if (y > 672) continue;
      if (glintsOnly) { if (k % 5 === 0) L.oval(x, y, 2.5, 3, () => ['*', C.goldHi, 0.5], () => i * 10 + k); }
      else L.oval(x + side, y, 3.6, 4.4, d => [d < 0.5 ? '@' : 'v', C.goldMid, 0.62], () => start + (y - 480) / 3 * 3);
    }
  });
}
const detail = (L, shape, paint, when) =>
  L.fill(shape, paint, (x, y) => when + y + x * 0.2, FINE);
const line = (L, d, color, when, width = 2.2, ground = 1.15, chars = null) =>
  d.split(/(?=M)/).forEach(part =>        // every "M" starts a new stroke
    L.stroke(path(part), width, color, s => when + s, FINE, chars, ground));

// Skin-colored cells with darker glyphs give crisp, thin contour lines.
function contour(L, shape, tone, when) {
  L.stroke(shape, 2.1, shade(tone, 0.36), s => when + s, FINE, null, 1.25);
}
function leaves(L, spots, tones, when, rad = 3.6) {
  spots.forEach(([x, y], i) => L.oval(x, y, rad, rad, d =>
    d < 0.36 ? ['@', C.goldHi, 0.45] : [d < 0.75 ? '%' : '*', tones[i % tones.length], 0.55],
    () => when + i * 6, FINE));
}
function man(L, t) {
  detail(L, SHAPE.neck, skin(C.skinMan, 290, 50, 50), t);
  contour(L, SHAPE.neck, C.skinMan, t + 40);
  line(L, 'M 303 30 C 297 45 290 54 281 63 C 277 70 281 75 287 68', [104, 78, 62], t + 90, 2, 1.15);
  line(L, 'M 283 72 C 291 79 298 70 306 63 L 315 52', [104, 78, 62], t + 120, 2, 1.15);
  line(L, 'M 291 70 L 300 58 M 297 73 L 307 61', [104, 78, 62], t + 140, 1.6, 1.15);
  detail(L, SHAPE.jaw, skin([176, 148, 122], 370, 86, 40), t + 160);
  contour(L, SHAPE.jaw, C.skinMan, t + 200);
  detail(L, SHAPE.hairM, (x, y, c, r) => {
    const curl = noise(x / 5, y / 5, 51);
    return [pick('@&%8#', hash(c, r, 52)), mix(C.hairM, [34, 104, 60], curl > 0.6 ? curl : 0), 0.62];
  }, t + 220);
  leaves(L, [[324,32],[328,43],[322,52],[333,55],[340,25],[336,66],[346,72],[392,34],[400,45],
             [394,62],[383,70],[372,79],[357,72],[364,34],[352,50],[378,22]], [C.green, [66,150,90]], t + 330);
}
function womanHair(L, t) {
  const flow = (x, y, c, r) => {
    const strand = noise(x / 2.5, y / 9, 61);
    return [pick('~)(/;', hash(c, r, 62)), mix(shade(C.hairW, 0.7), [186, 100, 46], strand), 0.52];
  };
  detail(L, SHAPE.hairW, flow, t);
  detail(L, SHAPE.locks, (x, y, c, r) => [pick('*%o+', hash(c, r, 63)),
    pick([C.green, C.blue, C.goldMid, [30, 96, 70], C.silver], hash(c, r, 64)), 0.5], t + 60);
  leaves(L, [[413,53],[421,59],[419,68],[408,73],[399,76],[444,77],[450,89],[439,99],[453,100],
             [430,112],[436,129],[444,131],[446,117],[433,86],[352,95],[345,105],[340,115],[356,90]],
         [C.blue, C.green, C.white, [58, 120, 170]], t + 180);
}
function womanBody(L, t) {
  detail(L, SHAPE.chest, skin(C.skin, 388, 140, 52), t);
  contour(L, SHAPE.chest, C.skin, t + 40);
  detail(L, SHAPE.arm, skin(C.skinMan, 345, 215, 62), t + 80);
  contour(L, SHAPE.arm, C.skinMan, t + 140);
  line(L, 'M 340 210 C 339 220 343 232 346 244', C.ink, t + 180, 2, 1.15);
  detail(L, SHAPE.leg, skin([186, 170, 150], 500, 465, 80), t + 220);
  contour(L, SHAPE.leg, C.skinMan, t + 300);
  line(L, 'M 505 456 C 520 462 530 476 538 488', C.ink, t + 340, 2, 1.15);
  line(L, 'M 536 494 L 548 489 M 533 489 L 544 483 M 539 500 L 550 495', C.ink, t + 360, 1.7, 1.15);
  leaves(L, [[364,146],[361,153],[356,158],[417,153],[420,161],[367,139]], [C.green, C.blue, C.silver], t + 400, 3);
}
function womanFace(L, t) {
  detail(L, SHAPE.face, skin([222, 204, 182], 397, 97, 42), t);
  for (const [x, y] of [[396, 87], [398, 112]])          // rosy cheeks
    L.oval(x, y, 6, 5, d =>
      [':', mix([212, 192, 170], C.blush, (1 - d) * 0.65), 0.72], () => t + 90, FINE);
  contour(L, SHAPE.face, C.skin, t + 100);
  // brows, closed lids, lashes
  line(L, 'M 408 76 C 416 77 421 83 421 90',
    [104, 66, 46], t + 160, 1.9, 1.15);
  line(L, 'M 413 102 C 420 104 423 110 421 116',
    [104, 66, 46], t + 180, 1.9, 1.15);
  line(L, 'M 405 79 C 401 86 406 94 415 90', C.ink, t + 220, 2.6, 1.15, '=~');
  line(L, 'M 406 104 C 402 111 408 120 417 115',
    C.ink, t + 240, 2.6, 1.15, '=~');
  line(L, 'M 403 84 L 399 83 M 405 89 L 401 92 M 404 110 L 400 110 M 407 115 L 404 119',
    C.ink, t + 270, 1.6, 1.15);
  line(L, 'M 405 98 C 399 96 393 97 389 100 C 388 104 392 105 395 102',
    [112, 72, 52], t + 300, 1.8, 1.35);
  line(L, 'M 362 107 C 374 107 384 116 396 123 C 404 126 412 121 418 114',
    C.ink, t + 330, 1.9);
  // lips
  const lips = path(`M 379 93 C 384 94 386 97 383 99 C 385 101 383 105 379 106
    C 376 102 376 97 379 93 Z`);
  detail(L, lips, () => ['@', C.lip, 0.8], t + 360);
  line(L, 'M 383 99 L 376 100', [112, 36, 30], t + 420, 1.7, 1.2);
}
function hands(L, t) {
  detail(L, SHAPE.handM, skin([204, 172, 142], 420, 130, 40), t);
  contour(L, SHAPE.handM, C.skinMan, t + 40);
  line(L, 'M 411 119 C 418 128 424 140 430 149', C.ink, t + 80, 1.8, 1.15);
  line(L, 'M 416 119 C 425 128 433 140 439 149', C.ink, t + 100, 1.8, 1.15);
  line(L, 'M 408 126 C 412 134 416 140 422 147', C.ink, t + 120, 1.8, 1.15);
  detail(L, SHAPE.handW, skin([212, 190, 166], 350, 128, 56), t + 200);
  contour(L, SHAPE.handW, C.skin, t + 260);
  line(L, 'M 350 114 C 362 113 380 120 397 124', C.ink, t + 320, 1.8, 1.15);
  line(L, 'M 347 121 C 358 120 368 125 377 127', C.ink, t + 340, 1.8, 1.15);
  line(L, 'M 343 128 C 352 126 362 131 371 133', C.ink, t + 360, 1.8, 1.15);
  line(L, 'M 340 136 C 346 133 352 138 356 144 M 332 140 L 338 147', C.ink, t + 380, 1.8, 1.15);
  leaves(L, [[397,123]], [C.white], t + 440, 3.2);      // her ring
}

/* ═══ 10. TIMELINE ════════════════════════════════════════════════ */
const STAGES = [
  { fn: gold,   secs: 6 }, { fn: meadow, secs: 5 }, { fn: aura,  secs: 6 },
  { fn: blocks, secs: 5 }, { fn: dress,  secs: 7 }, { fn: lovers, secs: 7, also: [womanFace] },
  { fn: finish, secs: 6 },
];
let clock = 0, total = 0;
for (const s of STAGES) {
  const layer = new Layer();
  s.fn(layer);
  s.glyphs = layer.list();
  s.start = clock; clock += s.secs;
  s.first = total; total += s.glyphs.length;
  // glyph index at which each block / ring becomes complete
  const last = new Map();
  s.glyphs.forEach((g, i) => { if (g.group >= 0) last.set(g.group, s.first + i + 1); });
  s.done = { block: [], ring: [] };
  for (const [id, i] of last) s.done[layer.groups[id]].push(i);
}
const DURATION = clock;
const completed = (kind, n) =>
  STAGES.reduce((sum, s) => sum + s.done[kind].filter(i => i <= n).length, 0);

/* ═══ 11. CANVASES AND CACHING ════════════════════════════════════ */
const screen = document.getElementById('stage');
const ctx = screen.getContext('2d');
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
const [art, actx] = makeCanvas(W, ART_H);          // the growing picture
const [bloomA, bA] = makeCanvas(W / 4, ART_H / 4);
const [bloomB, bB] = makeCanvas(W / 10, ART_H / 10);
let shown = 0;                                     // glyphs now on `art`
let checkpoints = [];                              // art after each stage

function drawGlyph(c, g) {
  c.fillStyle = g.bg; c.fillRect(g.x, g.y, g.g.w, g.g.h);
  c.fillStyle = g.fg; c.fillText(g.ch, g.x + g.g.w / 2, g.y + g.g.h / 2);
}
function clearArt() {
  actx.fillStyle = '#100b06'; actx.fillRect(0, 0, W, ART_H);
  shown = 0;
}
// Bring the cached picture to exactly n glyphs (forward or backward).
function paintTo(n) {
  if (n === shown) return;
  if (n < shown) {
    clearArt();
    for (let i = STAGES.length - 1; i >= 0; i--) {
      const end = STAGES[i].first + STAGES[i].glyphs.length;
      if (checkpoints[i] && end <= n) { actx.drawImage(checkpoints[i], 0, 0); shown = end; break; }
    }
  }
  actx.textAlign = 'center'; actx.textBaseline = 'middle';
  let font = 0;
  STAGES.forEach((s, i) => {
    const end = s.first + s.glyphs.length;
    if (shown >= end || n <= shown) return;
    const stop = Math.min(n, end);
    for (let k = shown; k < stop; k++) {
      const g = s.glyphs[k - s.first];
      if (g.g.font !== font) { font = g.g.font; actx.font = `800 ${font}px ${MONO}`; }
      drawGlyph(actx, g);
    }
    shown = stop;
    if (stop === end && !checkpoints[i]) {
      const [copy, cc] = makeCanvas(W, ART_H);
      cc.drawImage(art, 0, 0); checkpoints[i] = copy;
    }
  });
  bA.clearRect(0, 0, bloomA.width, bloomA.height);   // refresh bloom
  bA.drawImage(art, 0, 0, bloomA.width, bloomA.height);
  bB.clearRect(0, 0, bloomB.width, bloomB.height);
  bB.drawImage(bloomA, 0, 0, bloomB.width, bloomB.height);
}
function glyphCountAt(t) {
  let n = 0;
  for (const s of STAGES) {
    // each stage finishes drawing at 88% of its slot, then rests
    const p = Math.max(0, Math.min(1, (t - s.start) / (s.secs * 0.88)));
    n += Math.round(s.glyphs.length * (p * 0.7 + p * p * (3 - 2 * p) * 0.3));
  }
  return n;
}

/* ═══ 12. LIVE EFFECTS (pure functions of time) ═══════════════════ */
const [spark, sk] = makeCanvas(64, 64);
const glowFill = sk.createRadialGradient(32, 32, 0, 32, 32, 32);
glowFill.addColorStop(0, 'rgba(255,240,190,1)');
glowFill.addColorStop(0.18, 'rgba(255,204,90,.55)');
glowFill.addColorStop(1, 'rgba(255,180,40,0)');
sk.fillStyle = glowFill; sk.fillRect(0, 0, 64, 64);

const toArt = ([x, y]) => [(x - OX) * SCALE, (y - OY) * SCALE];
const auraPath = new Path2D();
SHAPE.aura.forEach((p, i) => auraPath[i ? 'lineTo' : 'moveTo'](...toArt(p)));

const dustRandom = rng(SEED + 9);
const DUST = Array.from({ length: 110 }, () => ({
  x: dustRandom() * W, y: dustRandom() * ART_H, v: 8 + dustRandom() * 22,
  p: dustRandom() * 6.283, r: 5 + dustRandom() ** 3 * 18,
}));
const STARS = Array.from({ length: 46 }, () => {
  let x, y;
  do { x = 105 + dustRandom() * 520; y = 12 + dustRandom() * 450; }
  while (inside(SHAPE.aura, x, y) || inside(SHAPE.meadow, x, y));
  return { at: toArt([x, y]), p: dustRandom() * 6.283, s: 0.7 + dustRandom() * 1.6 };
});

function lightSweep(t, strength) {
  const x = ((t * 0.19) % 1) * (W + 900) - 450;
  ctx.save();
  ctx.clip(auraPath);
  ctx.globalCompositeOperation = 'lighter';
  for (const [half, alpha] of [[130, 0.07], [75, 0.09], [28, 0.12]]) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - half + 260, 0); ctx.lineTo(x + half + 260, 0);
    ctx.lineTo(x + half - 260, ART_H); ctx.lineTo(x - half - 260, ART_H);
    ctx.clip();
    ctx.globalAlpha = alpha * strength;
    ctx.drawImage(art, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
function effects(t, n) {
  const at = i => Math.max(0, Math.min(1, (t - STAGES[i].start) / 2));
  const breathe = 0.5 + 0.5 * Math.sin(t * 1.7);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.08 + at(6) * breathe * 0.05;        // bloom
  ctx.drawImage(bloomA, 0, 0, W, ART_H);
  ctx.globalAlpha = 0.07;
  ctx.drawImage(bloomB, 0, 0, W, ART_H);
  if (at(2) > 0) {                                        // aura halo
    ctx.strokeStyle = 'rgb(255,190,60)';
    for (const [width, a] of [[34, 0.025], [18, 0.04], [7, 0.07]]) {
      ctx.lineWidth = width;
      ctx.globalAlpha = a * at(2) * (1 + at(6) * breathe);
      ctx.stroke(auraPath);
    }
  }
  const current = STAGES.find(s => n > s.first && n < s.first + s.glyphs.length);
  if (current) {                                          // the "pen tip"
    ctx.globalAlpha = 0.75;
    for (let k = Math.max(current.first, n - 40); k < n; k += 4) {
      const g = current.glyphs[k - current.first];
      ctx.drawImage(spark, g.x - 11, g.y - 10, 28, 28);
    }
  }
  for (const s of STARS) {                                // twinkling stars
    const a = Math.max(0, Math.sin(t * s.s + s.p)) ** 4 * at(0);
    if (a < 0.02) continue;
    ctx.globalAlpha = a;
    ctx.drawImage(spark, s.at[0] - 17, s.at[1] - 17, 34, 34);
    ctx.fillStyle = '#fff2c4'; ctx.font = `14px ${MONO}`; ctx.textAlign = 'center';
    ctx.fillText('+', s.at[0], s.at[1] + 5);
  }
  for (const d of DUST) {                                 // drifting dust
    const y = ((d.y - t * d.v) % ART_H + ART_H) % ART_H;
    const x = d.x + Math.sin(t * 0.5 + d.p) * 22;
    ctx.globalAlpha = (0.18 + 0.2 * Math.sin(t * 1.3 + d.p)) * (0.25 + at(6) * 0.75) * at(0);
    ctx.drawImage(spark, x - d.r, y - d.r, d.r * 2, d.r * 2);
  }
  if (at(6) > 0) {                                        // breeze in meadow
    ctx.font = `800 11px ${MONO}`;
    for (let i = 0; i < BLOSSOMS.length; i++) {
      const [bx, by] = toArt(BLOSSOMS[i]), sway = Math.sin(t * 1.4 + bx / 90) * 3;
      ctx.globalAlpha = 0.5 * at(6);
      ctx.fillStyle = '#ffd878';
      ctx.fillText('*', bx + sway, by - 3);
    }
  }
  ctx.restore();
  if (at(4) > 0) lightSweep(t, at(4));
}

/* ═══ 13. CINEMATIC FRAME ════════════════════════════════════════ */
function render(t) {
  const n = glyphCountAt(t);
  paintTo(n);
  ctx.save();
  ctx.drawImage(art, 0, 0);
  ctx.textBaseline = 'alphabetic';
  effects(t, n);
  // Soft dark margins extend the square artwork without stretching it.
  const vignette = ctx.createLinearGradient(0, 0, 0, H);
  vignette.addColorStop(0, 'rgba(9,7,5,.88)');
  vignette.addColorStop(.16, 'rgba(9,7,5,0)');
  vignette.addColorStop(.76, 'rgba(9,7,5,0)');
  vignette.addColorStop(.87, 'rgba(9,7,5,.92)');
  vignette.addColorStop(1, 'rgba(9,7,5,.98)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/* ═══ 14. AUTOPLAY, MUSIC AND VIDEO EXPORT ═══════════════════════ */
const button = document.getElementById('download');
const status = document.getElementById('status');
const LENGTH = DURATION + 1.5;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const soundtrackInput = document.getElementById('soundtrack');
let startedAt = null, time = 0, recorder = null, recording = false, ready = false;
let audioContext, gain, audioDestination, source, audioBuffer, decoding, soundtrackFile;
let enabling = false, soundStarted = false;

function initAudio() {
  if (decoding) return decoding;
  if (!soundtrackFile) throw new Error('No soundtrack selected.');
  if (!AudioContextClass) throw new Error('Web Audio is not available.');
  if (!audioContext) {
    audioContext = new AudioContextClass();
    gain = audioContext.createGain();
    gain.connect(audioContext.destination);
    audioDestination = audioContext.createMediaStreamDestination();
    gain.connect(audioDestination);
  }
  decoding = soundtrackFile.arrayBuffer()
    .then(bytes => audioContext.decodeAudioData(bytes))
    .then(buffer => audioBuffer = buffer)
    .catch(error => { decoding = undefined; throw error; });
  return decoding;
}

function stopMusic() {
  if (!source) return;
  const old = source; source = null;
  try { old.stop(); } catch {}
  old.disconnect();
}
function startMusic() {
  if (!audioBuffer || audioContext.state !== 'running') throw new Error('Sound was blocked. Click the artwork and try again.');
  stopMusic();
  const node = audioContext.createBufferSource();
  node.buffer = audioBuffer;
  node.connect(gain);
  const start = audioContext.currentTime + .05;
  const end = Math.min(LENGTH, audioBuffer.duration);
  gain.gain.cancelScheduledValues(audioContext.currentTime);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(.90, start + .15);
  gain.gain.setValueAtTime(.90, start + Math.max(.15, end - 2));
  gain.gain.linearRampToValueAtTime(0, start + end);
  node.start(start, 0, end);
  source = node;
  soundStarted = true;
  node.onended = () => {
    if (source === node) source = null;
    node.disconnect();
  };
  startedAt = performance.now() + 50;
  time = 0;
  status.textContent = '';
}

async function enableMusic() {
  if (recording || enabling || soundStarted) return;
  enabling = true;
  try {
    const decoded = initAudio();
    // Call resume synchronously within the actual click/keyboard event,
    // BEFORE awaiting the asynchronous MP3 decoder.
    const resumed = audioContext.resume();
    await Promise.all([decoded, resumed]);
    render(0);
    startMusic();
  } catch (err) {
    status.textContent = 'Sound could not start: ' + err.message;
  } finally { enabling = false; }
}

function tick(now) {
  if (startedAt === null) startedAt = now;
  time = Math.max(0, (now - startedAt) / 1000);
  render(reducedMotion && !recording ? Math.max(DURATION, time) : time);
  if (recorder && recorder.state === 'recording' && time >= LENGTH) recorder.stop();
  requestAnimationFrame(tick);
}

// The music file remains in the visitor's browser and is never uploaded.
screen.addEventListener('click', () => {
  if (!recording && !enabling) {
    if (!soundtrackFile) soundtrackInput.click();
    else enableMusic();
  }
});
screen.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); screen.click(); }
});
soundtrackInput.addEventListener('change', () => {
  if (recording || enabling || !soundtrackInput.files[0]) return;
  soundtrackFile = soundtrackInput.files[0];
  decoding = undefined; audioBuffer = undefined; soundStarted = false;
  stopMusic();
  enableMusic();
});

function saveBlob(blob, ext) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'the_kiss.' + ext;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function chooseMime() {
  return [
    'video/mp4;codecs=avc1.640033,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ].find(type => MediaRecorder.isTypeSupported(type));
}
button.addEventListener('click', async () => {
  if (recording || !ready) return;
  if (!screen.captureStream || !window.MediaRecorder) {
    status.textContent = 'Video export is unavailable here. Try Chrome or Edge.';
    return;
  }
  recording = true;
  button.disabled = true;
  button.textContent = 'Preparing video…';
  status.textContent = '';
  let stream;
  try {
    if (soundtrackFile) {
      const decoded = initAudio();
      const resumed = audioContext.resume();
      await Promise.all([decoded, resumed]);
      if (audioContext.state !== 'running') throw new Error('Chrome blocked audio. Click the artwork first.');
    }
    stopMusic();
    stream = screen.captureStream(60);
    if (soundtrackFile) {
      const tracks = audioDestination.stream.getAudioTracks();
      if (!tracks.length) throw new Error('Audio track could not be created.');
      tracks.forEach(track => stream.addTrack(track.clone()));
    }
    const mimeType = chooseMime();
    const active = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 16e6, audioBitsPerSecond: 192000 });
    recorder = active;
    const chunks = [];
    let failed = false;
    active.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    active.onstop = () => {
      const type = active.mimeType || mimeType || 'video/webm';
      const blob = new Blob(chunks, { type });
      stream.getTracks().forEach(track => track.stop());
      stopMusic();
      recorder = null; recording = false;
      button.disabled = false; button.textContent = '↓  Download Video';
      if (blob.size && !failed) saveBlob(blob, type.includes('mp4') ? 'mp4' : 'webm');
      else status.textContent = 'Export failed. Please try again.';
    };
    active.onerror = () => {
      failed = true;
      if (active.state === 'recording') active.stop();
    };
    render(0);
    active.start(1000);
    if (soundtrackFile) startMusic();
    else { startedAt = performance.now(); time = 0; }
    button.textContent = 'Working…';
  } catch (error) {
    if (recorder?.state === 'recording') {
      recorder.onstop = null;
      recorder.stop();
    }
    stopMusic();
    stream?.getTracks().forEach(track => track.stop());
    recorder = null; recording = false;
    button.disabled = false; button.textContent = '↓  Download Video';
    status.textContent = 'Could not export: ' + error.message;
  }
});

button.disabled = true;
clearArt();
render(0);
ready = true;
button.disabled = false;
requestAnimationFrame(tick);
// The artwork plays immediately; a soundtrack is optional.
status.textContent = 'Optional: click the artwork to choose a local soundtrack.';
