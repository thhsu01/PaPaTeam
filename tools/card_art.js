// 首頁圖片的畫法（墨線手札風格）。由 tools/build_card_art.js 載入瀏覽器執行。
// 每個場景是 SCENES 裡的一個函式，加一張新卡片就加一個。
// 畫的是依一般認知的示意圖，沒有對照實景照片校正。
//
// 卡片一律以 1600×900 作畫。首頁三種卡片會裁掉上下或左右，主體放在
// 中央（左右各留 8%、上下各留 12%）。

/* ---------- 亂數與幾何 ---------- */
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a, b) => a + rnd() * (b - a);
const reseed = (s) => { seed = s; for (let i = 0; i < 5; i++) rnd(); };

// 通過控制點的平滑曲線
function spline(p, n = 12) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t +
        (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  out.push(p[p.length - 1]);
  return out;
}
const yAt = (line, px) => { let y = line[0][1]; for (const p of line) if (p[0] <= px) y = p[1]; return y; };
const under = (line, bottom) => line.concat([[line[line.length - 1][0], bottom], [line[0][0], bottom]]);
function blob(cx, cy, r, n = 9, sq = 1) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, rr = r * R(0.75, 1.15);
    p.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sq]);
  }
  return p;
}
// 把直線段切碎並抖動，岩石邊緣才有稜角
function rough(p, amp, parts = 3) {
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    out.push(a);
    for (let j = 1; j < parts; j++)
      out.push([a[0] + ((b[0] - a[0]) * j) / parts + R(-amp, amp), a[1] + ((b[1] - a[1]) * j) / parts + R(-amp, amp)]);
  }
  return out;
}
function bbox(p) {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/* ---------- 筆觸 ---------- */
let g; // 目前的 2D context
// 一般版是米色紙深綠墨；反白版（主圖，上面壓白字）是深綠底米色線。
const LIGHT = { paper: '#f3ead5', rock: '#f7f0de', ink: '#1f3d33', rgb: '31,61,51', accent: '#c2542f' };
const DARK = { paper: '#12362c', rock: '#1a4337', ink: '#d9ceae', rgb: '217,206,174', accent: '#e08a55' };
let C = LIGHT;
const soft = (a = 0.55) => `rgba(${C.rgb},${a})`;

function path(p, close = true) {
  g.beginPath();
  g.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]);
  if (close) g.closePath();
}
const jit = (p, a) => p.map((q) => [q[0] + R(-a, a), q[1] + R(-a, a)]);
function stroke(p, w, col = C.ink, j = 1, close = false) {
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
  path(jit(p, j), close); g.stroke();
}
function fill(p, col = C.paper) { g.fillStyle = col; path(p); g.fill(); }
function clip(p, fn) { g.save(); path(p); g.clip(); fn(); g.restore(); }
function hatch(p, ang, gap, len, w, col = soft(), prob = 1) {
  const [a, b, c, d] = bbox(p);
  const cx = (a + c) / 2, cy = (b + d) / 2, r = Math.hypot(c - a, d - b) / 2 + 5;
  const ux = Math.cos(ang), uy = Math.sin(ang);
  clip(p, () => {
    g.strokeStyle = col; g.lineCap = 'round';
    for (let s = -r; s < r; s += gap) {
      let t = -r + R(0, len);
      while (t < r) {
        const l = len * R(0.6, 1.4);
        if (rnd() < prob) {
          g.lineWidth = w * R(0.7, 1.25);
          const px = cx - uy * s, py = cy + ux * s;
          g.beginPath();
          g.moveTo(px + ux * t + R(-1, 1), py + uy * t + R(-1, 1));
          g.lineTo(px + ux * (t + l) + R(-1, 1), py + uy * (t + l) + R(-1, 1));
          g.stroke();
        }
        t += l + R(4, 12);
      }
    }
  });
}
function stipple(p, n, r = 1.8) {
  const [a, b, c, d] = bbox(p);
  clip(p, () => {
    g.fillStyle = soft();
    for (let i = 0; i < n; i++) { g.beginPath(); g.arc(R(a, c), R(b, d), R(0.6, r), 0, 7); g.fill(); }
  });
}

/* ---------- 景物 ---------- */
function paper(W, H) { fill([[0, 0], [W, 0], [W, H], [0, H]]); }
function grain(W, H) {
  for (let i = 0; i < (W * H) / 60; i++) {
    g.fillStyle = `rgba(110,85,40,${rnd() * 0.1})`;
    const s = R(1, 3);
    g.fillRect(R(0, W), R(0, H), s, s);
  }
}
function cloud(cx, cy, w) {
  stroke(spline([[cx - w / 2, cy], [cx - w / 4, cy - w * 0.12], [cx, cy - w * 0.05],
    [cx + w / 6, cy - w * 0.17], [cx + w / 2, cy - 2]]), 1.8, soft(), 0.8);
  stroke([[cx - w / 3, cy + 14], [cx + w / 3, cy + 13]], 1.3, soft(), 1);
}
function birds(list, s = 1) {
  for (const [x, y] of list)
    stroke([[x - 17 * s, y], [x - 6 * s, y - 9 * s], [x, y], [x + 7 * s, y - 9 * s], [x + 18 * s, y - 1]], 2.2, C.ink, 0.8);
}
// 遠山：稜線加斜線陰影
function mountain(line, bottom, { gap = 15, ang = -1.05, density = 0.75, w = 3 } = {}) {
  const poly = under(line, bottom);
  fill(poly);
  hatch(poly, ang, gap, 32, 1.2, soft(0.42), density);
  stroke(line, w, C.ink, 1.2);
  stroke(line, 1.2, soft(), 3.4);
}
// 樹冠：扇貝邊加下半部排線
function crown(x, y, r, dense = false) {
  const p = blob(x, y, r, 11, 0.75);
  fill(p);
  const q = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    q.push(a, [mx + (mx - x) * 0.22, my + (my - y) * 0.22]);
  }
  stroke(q, 1.7, C.ink, 0.6, true);
  hatch([[x - r, y], [x + r, y - r * 0.3], [x + r * 0.8, y + r * 0.7], [x - r * 0.6, y + r * 0.7]],
    -1, dense ? 4.8 : 7.4, r * 0.6, 1.2, soft(), 0.85);
}
function forest(n, x0, x1, top, bottom, r0, r1) {
  const t = [];
  for (let i = 0; i < n; i++) {
    const x = R(x0, x1), a = typeof top === 'function' ? top(x) : top;
    t.push([x, R(a + 5, bottom), R(r0, r1)]);
  }
  t.sort((a, b) => a[1] - b[1]);
  t.forEach(([x, y, r]) => crown(x, y, r));
}
function tuft(x, y, h, n = 9) { // 芒草
  for (let i = 0; i < n; i++) {
    const dx = R(-h * 0.55, h * 0.55), hh = h * R(0.6, 1);
    stroke(spline([[x + R(-5, 5), y], [x + dx * 0.35, y - hh * 0.7], [x + dx, y - hh]], 6), 1.6, C.ink, 0.5);
    if (rnd() < 0.45)
      for (let k = 0; k < 5; k++) stroke([[x + dx, y - hh], [x + dx + R(8, 24), y - hh + R(-2, 18)]], 1, soft(0.7), 0.6);
  }
}
// 岩體：淺底、背光面排線、層理與裂縫
function rock(poly, { shade, strata = [], cracks = [], dots = 1200 } = {}) {
  fill(poly, C.rock);
  if (shade) {
    hatch(shade, 1.15, 8, 34, 1.3, soft(0.6), 0.85);
    hatch(shade, -0.5, 14, 22, 1, soft(), 0.5);
  }
  stipple(poly, dots);
  for (const s of strata) {
    stroke(s, 2, C.ink, 1.2);
    for (let i = 2; i < s.length; i += 3) stroke([s[i], [s[i][0] - R(3, 10), s[i][1] + R(8, 22)]], 1.2, soft(), 0.6);
  }
  for (const s of cracks) { stroke(s, 3, C.ink, 1.2); stroke(s, 1, C.ink, 3.6); }
  stroke(poly, 3.8, C.ink, 1, true);
  stroke(poly, 1.3, soft(), 3, true);
}
// 小房子群（市區）
function town(n, x0, x1, y0, y1, scale = 1) {
  const t = [];
  for (let i = 0; i < n; i++) t.push([R(x0, x1), R(y0, y1)]);
  t.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of t) {
    const k = scale * (0.6 + (y - y0) / Math.max(1, y1 - y0));
    const w = R(11, 24) * k, h = R(9, 24) * k;
    const box = [[x, y], [x, y - h], [x + w, y - h], [x + w, y]];
    fill(box);
    stroke(box.concat([box[0]]), 1.2, soft(0.7), 0.6);
    if (rnd() < 0.35) stroke([[x - 2, y - h], [x + w / 2, y - h - 9 * k], [x + w + 2, y - h]], 1.4, C.ink, 0.5);
    else if (rnd() < 0.5) hatch([box[0], box[1], [x + w * 0.5, y - h], [x + w * 0.5, y]], 1.2, 4.5, 12, 1, soft());
  }
}
// 台北 101：八節斗狀加尖頂
function tower101(x, y, h) {
  const seg = h * 0.072, w = h * 0.085;
  const base = [[x - w * 0.95, y], [x - w * 0.7, y - h * 0.2], [x + w * 0.7, y - h * 0.2], [x + w * 0.95, y]];
  fill(base); stroke(base.concat([base[0]]), 2, C.ink, 0.3);
  for (let i = 0; i < 8; i++) {
    const by = y - h * 0.2 - i * seg;
    const p = [[x - w * 0.56, by], [x - w * 0.8, by - seg], [x + w * 0.8, by - seg], [x + w * 0.56, by]];
    fill(p); stroke(p.concat([p[0]]), 1.6, C.ink, 0.3);
  }
  const top = y - h * 0.2 - 8 * seg;
  stroke([[x - w * 0.3, top], [x - w * 0.2, top - seg], [x + w * 0.2, top - seg], [x + w * 0.3, top]], 1.8, C.ink, 0.3);
  stroke([[x, top - seg], [x, y - h]], 2.4, C.ink, 0.2);
}
// 正面／背面的小人。s=1 約 50px 高
function hiker(x, y, s = 1, { pole = true, shirt = C.accent, pack = C.paper, back = false } = {}) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = C.ink; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(-7, 0); g.lineTo(-3, -17); g.moveTo(9, 0); g.lineTo(4, -17); g.stroke();
  g.fillStyle = shirt;
  g.beginPath(); g.moveTo(-7, -16); g.lineTo(-8, -37); g.quadraticCurveTo(0, -42, 8, -37); g.lineTo(7, -16); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = pack;
  g.beginPath();
  if (back) g.roundRect(-8, -36, 16, 19, 6); else g.ellipse(-9, -28, 6, 10, 0, 0, 7);
  g.fill(); g.stroke();
  g.fillStyle = C.rock; g.beginPath(); g.arc(0, -46, 7.5, 0, 7); g.fill(); g.stroke();
  g.fillStyle = C.paper;
  g.beginPath(); g.ellipse(0, -51, 12, 4, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.arc(0, -52, 7, 3.14, 6.28); g.fill(); g.stroke();
  if (pole) { g.beginPath(); g.moveTo(7, -32); g.lineTo(18, -22); g.lineTo(21, 2); g.stroke(); }
  g.restore();
}
function stonePath(line, w0, w1) { // 石階步道，寬度由遠到近
  for (let i = 0; i < line.length - 1; i += 2) {
    const t = i / line.length, w = w0 + (w1 - w0) * t, [x, y] = line[i];
    const s = [[x - w / 2 + R(-2, 2), y], [x + w / 2 + R(-2, 2), y + R(-2, 2)]];
    fill([s[0], s[1], [s[1][0] + 2, s[1][1] + w * 0.16], [s[0][0] - 2, s[0][1] + w * 0.16]], C.rock);
    stroke(s, 2, C.ink, 0.8);
    stroke([[s[0][0], s[0][1] + w * 0.16], [s[1][0], s[1][1] + w * 0.16]], 1.2, soft(), 0.8);
  }
}

/* ---------- 場景（1600×900） ---------- */
const SCENES = {
  // 軍艦岩：稜線上一大塊像船身的裸岩，遠方觀音山與關渡平原
  junjianyan() {
    for (const [x, y, w] of [[260, 170, 230], [720, 110, 190], [1090, 190, 260]]) cloud(x, y, w);
    birds([[1180, 250], [1225, 225], [1262, 260]]);
    mountain(spline([[0, 360], [120, 320], [215, 250], [272, 232], [310, 256], [350, 248], [400, 284], [460, 276], [560, 345], [700, 378], [860, 368], [1000, 334], [1140, 296], [1260, 316], [1380, 280], [1500, 296], [1600, 276]]), 420);
    fill([[0, 385], [1600, 372], [1600, 640], [0, 640]]);
    const river = spline([[0, 430], [180, 418], [350, 442], [480, 420], [650, 396], [860, 390]]).concat(spline([[860, 400], [720, 414], [620, 440], [480, 468], [320, 486], [170, 458], [0, 470]]));
    stroke(river, 2, C.ink, 0.8, true); hatch(river, 0, 9, 40, 1.1, soft(), 0.8);
    town(300, 0, 1600, 480, 610);
    const mid = spline([[0, 560], [150, 525], [280, 552], [440, 650], [640, 670], [830, 635], [1040, 660], [1230, 560], [1380, 500], [1500, 515], [1600, 480]]);
    fill(under(mid, 900)); stroke(mid, 2, C.ink, 1);
    forest(430, -20, 1620, (x) => yAt(mid, x), 800, 17, 34);
    const top = spline([[200, 745], [262, 668], [350, 635], [440, 560], [560, 522], [656, 532], [742, 472], [854, 448], [955, 468], [1027, 518], [1128, 518], [1222, 570], [1320, 590], [1415, 672], [1470, 742]]);
    const body = top.concat(spline([[1470, 742], [1300, 790], [1130, 808], [920, 835], [720, 815], [520, 828], [340, 800], [200, 745]]));
    const shade = spline([[742, 472], [722, 540], [742, 592], [710, 665], [732, 730], [720, 818]]).concat([[920, 835], [1130, 808], [1300, 790], [1470, 742], [1415, 672], [1320, 590], [1222, 570], [1128, 518], [1027, 518], [955, 468], [854, 448]]);
    rock(body, {
      shade,
      strata: [
        [[285, 692], [440, 652], [600, 642], [770, 618], [935, 608], [1110, 622], [1285, 660], [1410, 682]],
        [[335, 745], [520, 722], [690, 722], [865, 692], [1060, 698], [1200, 720], [1340, 715]],
        [[505, 574], [640, 584], [745, 548], [878, 522], [1015, 558]],
        [[400, 782], [575, 772], [730, 776], [915, 786], [1065, 765]],
      ].map((a) => spline(a, 8)),
      cracks: [[[742, 474], [720, 540], [742, 592], [710, 665], [732, 730], [718, 812]], [[1027, 520], [1003, 574], [1035, 632], [1012, 690]], [[560, 524], [532, 582], [548, 624]], [[1222, 572], [1198, 634], [1232, 690], [1218, 735]]].map((a) => spline(a, 6)),
    });
    for (let i = 0; i < 9; i++) stroke([[400 + i * 17 + (i % 2) * 4, 762 - i * 24], [446 + i * 17, 757 - i * 24]], 2.8, C.ink, 0.7);
    forest(80, 100, 1520, (x) => 815 - Math.abs(x - 830) * -0.05, 905, 28, 50);
    forest(20, -30, 210, 710, 900, 44, 80); forest(20, 1420, 1630, 700, 900, 44, 80);
    [[792, 460, 1.3], [852, 448, 1.5], [908, 456, 1.2], [604, 526, 1.1]].forEach(([x, y, s]) => hiker(x, y + 6, s));
  },

  // 剪刀石：金面山頂兩片交叉般張開的岩刃，遠方台北盆地與 101
  jinmianshan() {
    for (const [x, y, w] of [[300, 150, 260], [1280, 130, 230]]) cloud(x, y, w);
    birds([[360, 265], [408, 244], [450, 278]]);
    mountain(spline([[0, 395], [170, 355], [330, 382], [520, 340], [700, 385], [900, 372], [1100, 345], [1290, 378], [1440, 335], [1600, 352]]), 460, { w: 2.4 });
    fill([[0, 420], [1600, 420], [1600, 700], [0, 700]]);
    town(430, 0, 1600, 432, 640, 0.9);
    tower101(1235, 560, 290);
    // 松山機場跑道
    const rw = [[90, 520], [470, 492], [482, 508], [102, 540]];
    fill(rw, C.rock); stroke(rw.concat([rw[0]]), 1.8, C.ink, 0.5); stroke([[110, 529], [462, 501]], 1.4, soft(), 0.4);
    const hill = spline([[0, 640], [180, 600], [360, 668], [520, 700], [800, 720], [1060, 690], [1250, 640], [1450, 590], [1600, 612]]);
    fill(under(hill, 900)); stroke(hill, 2, C.ink, 1);
    forest(300, -20, 1620, (x) => yAt(hill, x), 860, 18, 34);
    // 山頂岩盤
    const base = spline([[330, 905], [420, 780], [540, 720], [660, 700], [800, 712], [940, 690], [1070, 730], [1170, 800], [1270, 905]]);
    rock(base, {
      shade: [[800, 712], [940, 690], [1070, 730], [1170, 800], [1270, 905], [820, 905]],
      strata: [[[455, 800], [640, 772], [800, 790], [950, 762], [1110, 790]], [[400, 858], [600, 838], [760, 862], [920, 836], [1200, 858]]].map((a) => spline(a, 8)),
      cracks: [spline([[800, 714], [780, 780], [812, 830], [790, 905]], 6)],
    });
    // 左刃：高而尖
    const left = [[560, 732], [548, 610], [566, 480], [610, 350], [668, 228], [694, 214], [702, 300], [722, 420], [760, 545], [792, 640], [806, 718], [690, 706]];
    rock(left, {
      shade: [[694, 214], [702, 300], [722, 420], [760, 545], [792, 640], [806, 718], [690, 706], [662, 560], [672, 390]],
      strata: [[[558, 610], [610, 590], [668, 604], [730, 575]], [[590, 440], [636, 450], [705, 425]]].map((a) => spline(a, 8)),
      cracks: [[[668, 232], [652, 350], [672, 420], [650, 520], [666, 620], [648, 706]], [[612, 360], [600, 420], [616, 470]]].map((a) => spline(a, 6)),
      dots: 500,
    });
    // 右刃：斜向外張
    const right = [[808, 716], [826, 610], [872, 510], [948, 395], [1032, 292], [1052, 296], [1048, 400], [1062, 512], [1040, 620], [1010, 706], [910, 694]];
    rock(right, {
      shade: [[1032, 292], [1052, 296], [1048, 400], [1062, 512], [1040, 620], [1010, 706], [940, 696], [958, 560], [1000, 420]],
      strata: [[[830, 608], [900, 626], [980, 590], [1046, 606]], [[905, 456], [970, 470], [1052, 440]]].map((a) => spline(a, 8)),
      cracks: [[[1030, 298], [990, 400], [1000, 470], [955, 565], [962, 640], [938, 698]]].map((a) => spline(a, 6)),
      dots: 500,
    });
    // 大岩壁上的繩子與攀爬的人
    const rope = spline([[700, 716], [640, 760], [560, 800], [520, 850], [470, 905]]);
    stroke(rope, 3, C.ink, 1.4);
    for (let i = 4; i < rope.length; i += 9) stroke(blob(rope[i][0], rope[i][1], 6, 6), 2.4, C.ink, 0.5, true);
    hiker(560, 806, 1.6, { pole: false, back: true });
    hiker(890, 697, 1.35); hiker(1105, 757, 1.45, { pole: false });
    for (const x of [130, 250, 1380, 1500]) tuft(x, R(850, 900), R(90, 130));
  },

  // 鶯歌石：山腰突出的鷹嘴狀巨石，下方鶯歌市街與鐵道
  shanying() {
    for (const [x, y, w] of [[980, 130, 270], [1320, 200, 210], [180, 110, 190]]) cloud(x, y, w);
    birds([[1130, 265], [1180, 240]]);
    mountain(spline([[0, 420], [220, 370], [420, 410], [640, 355], [880, 430], [1100, 385], [1300, 420], [1460, 370], [1600, 392]]), 500);
    fill([[0, 455], [1600, 455], [1600, 900], [0, 900]]);
    town(520, 620, 1620, 468, 820, 1.25);
    // 窯場煙囪
    for (const [x, y, h] of [[1060, 640, 170], [1420, 600, 130], [1505, 690, 150]]) {
      const c = [[x, y], [x + 5, y - h], [x + 25, y - h], [x + 30, y]];
      fill(c, C.rock); stroke(c.concat([c[0]]), 2.4, C.ink, 0.5);
      hatch([[x + 15, y], [x + 16, y - h], [x + 25, y - h], [x + 30, y]], 0, 9, 20, 1.2, soft(0.8));
      stroke(spline([[x + 15, y - h - 6], [x + 30, y - h - 38], [x + 62, y - h - 46], [x + 80, y - h - 80]]), 1.6, soft(), 2);
    }
    // 鐵道與區間車
    const rail = spline([[560, 900], [820, 800], [1140, 752], [1600, 735]]);
    for (const d of [0, 22]) stroke(rail.map(([x, y]) => [x, y + d]), 2.6, C.ink, 0.5);
    for (let i = 0; i < rail.length; i += 2) stroke([[rail[i][0], rail[i][1] - 4], [rail[i][0] + 5, rail[i][1] + 28]], 1.8, soft(), 0.5);
    for (let i = 0; i < 4; i++) {
      const x = 1090 + i * 118, y = 744 - i * 3;
      const car = [[x, y], [x, y - 44], [x + 108, y - 46], [x + 110, y - 2]];
      fill(car, C.rock); stroke(car.concat([car[0]]), 2.6, C.ink, 0.4);
      for (let k = 0; k < 4; k++) stroke([[x + 10 + k * 25, y - 34], [x + 28 + k * 25, y - 34], [x + 28 + k * 25, y - 18], [x + 10 + k * 25, y - 18], [x + 10 + k * 25, y - 34]], 1.6, C.ink, 0.4);
      stroke([[x, y - 11], [x + 109, y - 12]], 4, C.accent, 0.4);
    }
    const slope = spline([[0, 250], [130, 285], [260, 420], [420, 520], [560, 650], [690, 760], [820, 905]]);
    const hillP = slope.concat([[0, 905]]);
    fill(hillP); stroke(slope, 2.6, C.ink, 1);
    forest(230, -20, 760, (x) => yAt(slope, x), 900, 20, 38);
    // 鶯歌石本體：有稜角的大岩塊，右上一角向外突出
    const stone = rough([[232, 600], [214, 486], [244, 392], [236, 350], [322, 298], [372, 250], [468, 262], [520, 244], [606, 292], [706, 318], [790, 382], [712, 392], [648, 420], [674, 470], [608, 506], [590, 566], [488, 590], [420, 640], [300, 624]], 9, 4);
    rock(stone, {
      shade: [[244, 500], [360, 470], [470, 500], [560, 440], [648, 420], [674, 470], [608, 506], [590, 566], [488, 590], [420, 640], [300, 624], [232, 600]],
      strata: [[[232, 432], [330, 420], [440, 446], [540, 398], [636, 406]], [[252, 372], [360, 344], [450, 356], [560, 330], [700, 352]]].map((a) => spline(a, 8)),
      cracks: [[[524, 248], [500, 318], [526, 372], [498, 440], [512, 530]], [[374, 254], [356, 320], [382, 392], [350, 470], [362, 560]], [[616, 300], [590, 352], [640, 420]]].map((a) => spline(a, 6)),
      dots: 900,
    });
    forest(46, 190, 560, (x) => 585 - (x - 190) * 0.02, 660, 24, 44);
    hiker(392, 254, 1.3); hiker(456, 262, 1.15, { pole: false });
    for (const x of [640, 700, 770]) tuft(x, R(870, 900), R(70, 110));
  },

  // 龍船岩：狹長如龍舟的石英砂岩稜脊，一端高高翹起
  bishan() {
    for (const [x, y, w] of [[380, 140, 250], [830, 220, 180], [1250, 120, 230]]) cloud(x, y, w);
    birds([[640, 170], [690, 148], [725, 186]]);
    mountain(spline([[0, 400], [240, 330], [430, 385], [660, 355], [880, 430], [1080, 370], [1330, 415], [1600, 350]]), 520);
    fill([[0, 460], [1600, 455], [1600, 900], [0, 900]]);
    town(300, 0, 1600, 470, 610, 0.85);
    tower101(330, 540, 170);
    const mid = spline([[0, 600], [200, 560], [420, 640], [700, 700], [1000, 660], [1250, 610], [1600, 570]]);
    fill(under(mid, 900)); stroke(mid, 2, C.ink, 1);
    forest(330, -20, 1620, (x) => yAt(mid, x), 850, 18, 34);
    const deck = spline([[130, 690], [260, 668], [420, 622], [620, 590], [830, 570], [1020, 530], [1170, 488], [1290, 420], [1380, 330], [1436, 318]]);
    const hull = rough([[130, 690], [196, 660], [262, 676], [330, 632], [420, 628], [500, 590], [560, 612], [640, 576], [730, 596], [800, 548], [880, 576], [950, 540], [1030, 540], [1090, 486], [1170, 494], [1230, 430], [1290, 432], [1330, 352], [1408, 298], [1448, 330], [1418, 385], [1462, 452], [1380, 520], [1330, 626], [1220, 652], [1150, 748], [1010, 744], [880, 812], [720, 790], [620, 830], [470, 790], [380, 812], [300, 758], [210, 764]], 8, 3);
    rock(hull, {
      shade: spline([[150, 706], [420, 690], [700, 670], [980, 622], [1200, 545], [1380, 425], [1442, 420]], 8).concat([[1380, 520], [1290, 640], [1120, 750], [880, 808], [620, 826], [380, 806], [210, 760]]),
      strata: [[[190, 716], [420, 668], [650, 640], [880, 615], [1100, 560], [1270, 480], [1400, 372]], [[280, 752], [500, 722], [720, 718], [950, 680], [1150, 624], [1330, 520]], [[420, 790], [650, 778], [880, 752], [1080, 712], [1230, 660]]].map((a) => spline(a, 10)),
      cracks: [[[430, 624], [410, 690], [440, 740], [420, 800]], [[700, 582], [724, 650], [700, 720], [730, 818]], [[990, 538], [966, 610], [1000, 660], [975, 780]], [[1210, 468], [1232, 530], [1200, 600], [1228, 672]], [[1340, 376], [1362, 430]]].map((a) => spline(a, 6)),
      dots: 2200,
    });
    // 拉繩
    const posts = [];
    for (let x = 250; x <= 1180; x += 155) posts.push([x, yAt(deck, x)]);
    for (const [x, y] of posts) stroke([[x, y], [x + 2, y - 36]], 3, C.ink, 0.5);
    for (let i = 0; i < posts.length - 1; i++) {
      const [a, b] = [posts[i], posts[i + 1]];
      stroke(spline([[a[0], a[1] - 34], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 18], [b[0], b[1] - 34]]), 2, C.accent, 0.5);
    }
    for (const x of [500, 690, 850, 1090]) hiker(x, yAt(deck, x) + 3, 1.3);
    forest(70, 80, 1520, 830, 910, 28, 48);
    forest(16, -30, 130, 720, 900, 40, 72); forest(24, 1440, 1630, 620, 900, 44, 78);
  },

  // 七星山：主峰與東峰兩座圓頂、草坡石階，下方夢幻湖
  qixingshan() {
    for (const [x, y, w] of [[250, 150, 280], [1330, 180, 250], [900, 90, 170]]) cloud(x, y, w);
    birds([[1150, 260], [1196, 238], [1236, 270]]);
    mountain(spline([[0, 450], [180, 390], [380, 440], [560, 400], [1100, 430], [1300, 370], [1450, 420], [1600, 385]]), 560, { gap: 19, w: 2.2 });
    const ridge = spline([[0, 610], [170, 545], [330, 430], [470, 315], [560, 248], [622, 236], [690, 262], [770, 338], [852, 372], [930, 330], [1000, 292], [1060, 296], [1140, 352], [1260, 470], [1420, 545], [1600, 590]]);
    const mass = under(ridge, 900);
    fill(mass);
    hatch(under(spline([[622, 236], [690, 262], [770, 338], [852, 372], [820, 520], [720, 640], [660, 470]]), 640), 1.1, 11, 30, 1.3, soft(), 0.75);
    hatch(under(spline([[1060, 296], [1140, 352], [1260, 470], [1420, 545], [1600, 590]]), 700), 1.0, 12, 30, 1.3, soft(), 0.7);
    // 草坡的短筆
    clip(mass, () => {
      for (let i = 0; i < 1300; i++) {
        const x = R(0, 1600), y = R(yAt(ridge, x) + 8, 880);
        for (let k = -1; k <= 1; k++) stroke([[x + k * 4, y], [x + k * 8 + R(-2, 2), y - R(7, 15)]], 1.2, soft(0.6), 0.5);
      }
    });
    stroke(ridge, 3.6, C.ink, 1.2); stroke(ridge, 1.3, soft(), 3.6);
    for (const a of [[[622, 244], [590, 360], [500, 450], [430, 590]], [[622, 244], [700, 420], [740, 560]], [[1030, 296], [990, 400], [1040, 520]]]) stroke(spline(a), 1.6, soft(0.7), 2);
    stonePath(spline([[624, 250], [650, 320], [740, 380], [850, 395], [905, 450], [800, 540], [690, 610], [720, 700], [860, 770], [880, 905]], 9), 26, 110);
    // 山頂木牌
    const sign = [[590, 176], [640, 172], [642, 224], [592, 228]];
    stroke([[616, 226], [618, 244]], 6, C.ink, 0.4);
    fill(sign, C.rock); stroke(sign.concat([sign[0]]), 3, C.ink, 0.5);
    for (const y of [188, 200, 212]) stroke([[600, y], [632, y - 2]], 2, soft(0.8), 0.6);
    // 夢幻湖
    const lake = spline([[1040, 735], [1160, 700], [1300, 712], [1400, 750], [1320, 800], [1160, 806], [1060, 778], [1040, 735]]);
    fill(lake, C.rock); hatch(lake, 0, 9, 46, 1.3, soft(), 0.8); stroke(lake, 2.6, C.ink, 1, true);
    for (const [x, y] of [[1045, 735], [1070, 790], [1390, 755], [1360, 790], [1150, 700]]) tuft(x, y + 8, 46, 7);
    for (const [x, y] of [[980, 320], [1020, 300]]) hiker(x, y + 2, 0.7);
    hiker(562, 250, 1.0); hiker(668, 258, 1.05); hiker(806, 544, 1.35, { back: true }); hiker(742, 578, 1.45, { back: true });
    for (let i = 0; i < 34; i++) tuft(rnd() < 0.55 ? R(0, 520) : R(1420, 1600), R(760, 915), R(70, 160), 10);
  },

  // 抹茶山：圓潤的草稜、聖母山莊，遠方海面與龜山島
  mochashan() {
    for (const [x, y, w] of [[240, 120, 250], [740, 100, 200]]) cloud(x, y, w);
    birds([[880, 190], [926, 166]]);
    // 海平線與龜山島
    const sea = [[0, 330], [1600, 330], [1600, 620], [0, 620]];
    fill(sea); hatch(sea, 0, 12, 60, 1, soft(0.4), 0.55); stroke([[0, 330], [1600, 330]], 2.2, C.ink, 0.6);
    mountain(spline([[1090, 334], [1150, 322], [1200, 326], [1262, 282], [1310, 270], [1352, 312], [1420, 330]]), 336, { gap: 8, w: 2.4 });
    const grassHill = (line, lit) => {
      const poly = under(line, 900);
      fill(poly);
      clip(poly, () => { // 等高的弧線表現圓滑草坡
        for (let d = 24; d < 420; d += 30) {
          const l = line.map(([x, y]) => [x + R(-3, 3), y + d + Math.sin(x / 90) * 8]);
          for (let i = 0; i < l.length - 6; i += 8) if (rnd() < 0.6) stroke(l.slice(i, i + 6), 1.2, soft(0.4), 1);
        }
      });
      if (lit) hatch(under(lit, 900), 1.05, 11, 30, 1.2, soft(0.5), 0.75);
      stroke(line, 3.4, C.ink, 1); stroke(line, 1.2, soft(), 3);
    };
    grassHill(spline([[0, 440], [170, 392], [300, 420], [430, 505], [640, 560], [900, 640]]), spline([[170, 392], [300, 420], [430, 505], [640, 560]]));
    // 抹茶山主體
    const peak = spline([[240, 660], [400, 540], [520, 380], [610, 265], [668, 228], [726, 252], [820, 360], [930, 450], [1010, 465], [1090, 430], [1150, 436], [1240, 520], [1420, 600], [1600, 640]]);
    grassHill(peak, spline([[668, 228], [726, 252], [820, 360], [930, 450], [960, 560]]));
    const trail = spline([[668, 232], [690, 300], [660, 370], [730, 440], [830, 480], [940, 476], [1010, 530], [900, 610], [860, 680]], 14);
    stroke(trail, 10, C.rock, 0.8); for (const d of [-6, 6]) stroke(trail.map(([x, y]) => [x + d, y]), 1.7, C.ink, 0.8);
    [[668, 232, 0.85], [692, 320, 0.8], [760, 455, 0.95], [870, 482, 1.0]].forEach(([x, y, s]) => hiker(x, y + 2, s));
    // 聖母山莊平台
    const ground = spline([[0, 700], [220, 672], [460, 720], [700, 748], [960, 690], [1180, 660], [1400, 700], [1600, 730]]);
    fill(under(ground, 900)); stroke(ground, 3, C.ink, 1);
    for (let i = 0; i < 110; i++) { const x = R(0, 1600); tuft(x, R(yAt(ground, x) + 30, 910), R(10, 22), 3); }
    // 教堂
    const wall = [[1110, 690], [1110, 548], [1360, 548], [1360, 690]];
    fill(wall, C.rock); stroke(wall.concat([wall[0]]), 3.2, C.ink, 0.5);
    const gable = [[1092, 552], [1235, 448], [1378, 552]];
    fill(gable, C.rock); hatch(gable, 0.62, 10, 26, 1.3, soft(0.7), 0.9); stroke(gable.concat([gable[0]]), 3.4, C.ink, 0.6);
    stroke([[1235, 448], [1235, 384]], 6, C.ink, 0.3); stroke([[1215, 406], [1255, 406]], 6, C.ink, 0.3);
    const door = spline([[1212, 690], [1212, 626], [1235, 600], [1258, 626], [1258, 690]], 8);
    fill(door, C.rock); hatch(door, 1.57, 6, 40, 1.3, soft(0.8)); stroke(door, 2.6, C.ink, 0.4);
    for (const x of [1140, 1172, 1300, 1332]) {
      const win = spline([[x - 9, 652], [x - 9, 602], [x, 588], [x + 9, 602], [x + 9, 652], [x - 9, 652]], 6);
      stroke(win, 2.2, C.ink, 0.4); hatch(win, 1.57, 5, 30, 1, soft());
    }
    g.beginPath(); g.arc(1235, 556, 20, 0, 7); g.lineWidth = 2.6; g.strokeStyle = C.ink; g.stroke();
    stroke([[1235, 536], [1235, 576]], 1.6, C.ink, 0.3); stroke([[1215, 556], [1255, 556]], 1.6, C.ink, 0.3);
    hiker(1040, 712, 1.3); hiker(984, 728, 1.45, { back: true });
    for (let i = 0; i < 10; i++) tuft(rnd() < 0.6 ? R(0, 360) : R(1450, 1600), R(850, 915), R(50, 100), 7);
  },
};

/* ---------- 首頁主圖：小隊背影與群山長卷（反白） ---------- */
// 上面壓白字且桌機版只露出中間一條，所以寬版把小隊放在標題兩側，
// 直版（手機）放在標題下方。
function hero(W, H) {
  const tall = H > W * 0.8;
  const at = (f) => H * f;
  // 山稜：x 以 2400 寬的長卷為基準，直版取中段
  const k = tall ? H / 1000 : W / 2400;
  const off = tall ? (W - 2400 * k * 0.8) / 2 : 0;
  const sx = tall ? k * 0.8 : k;
  const ridge = (pts, dy) => spline(pts.map(([x, y]) => [x * sx + off, at(dy) + y * (H / 1000)]));
  for (const [x, y, w] of [[0.1, 0.16, 0.12], [0.34, 0.09, 0.09], [0.66, 0.13, 0.11], [0.9, 0.2, 0.1]])
    cloud(W * x, H * y, Math.max(120, W * w));
  mountain(ridge([[-200, 40], [180, -30], [330, -95], [420, -40], [620, 30], [850, -20], [1050, 40], [1350, 10], [1600, 45], [1820, -70], [1900, -105], [2010, -40], [2200, -60], [2600, 20]], 0.38), H, { gap: 17, density: 0.55, w: 2 });
  fill([[0, at(0.44)], [W, at(0.44)], [W, H], [0, H]]);
  // 盆地：河與市區
  const river = ridge([[-200, 60], [300, 20], [700, 70], [1100, 25], [1500, 75], [2000, 30], [2600, 70]], 0.47);
  stroke(river, 2, soft(0.7), 1); stroke(river.map(([x, y]) => [x, y + at(0.022)]), 1.6, soft(0.5), 1);
  town(Math.round(W / 4), 0, W, at(0.49), at(0.64), H / 1100);
  tower101(1660 * sx + off, at(0.63), at(0.27));
  const mid = ridge([[-200, -40], [150, -100], [420, -20], [700, 40], [1000, 0], [1200, 45], [1500, 20], [1800, 60], [2100, -30], [2320, -80], [2600, -10]], 0.66);
  mountain(mid, H, { gap: 13, density: 0.45, w: 2.2 });
  forest(Math.round(W / 6), -20, W + 20, (x) => yAt(mid, x), at(0.82), H * 0.012, H * 0.026);
  // 標題後方壓暗，白字才讀得清楚
  g.save(); g.translate(W / 2, H * 0.52); g.scale(tall ? 1 : 1.9, 1);
  const veil = g.createRadialGradient(0, 0, 0, 0, 0, H * 0.34);
  veil.addColorStop(0, 'rgba(18,54,44,0.9)'); veil.addColorStop(0.6, 'rgba(18,54,44,0.7)'); veil.addColorStop(1, 'rgba(18,54,44,0)');
  g.fillStyle = veil; g.fillRect(-W, -H, W * 2, H * 2); g.restore();
  // 前景稜線
  const front = tall
    ? spline([[0, at(0.87)], [W * 0.18, at(0.85)], [W * 0.38, at(0.89)], [W * 0.62, at(0.885)], [W * 0.82, at(0.85)], [W, at(0.87)]])
    : spline([[0, at(0.7)], [W * 0.16, at(0.66)], [W * 0.27, at(0.67)], [W * 0.38, at(0.73)], [W * 0.5, at(0.76)], [W * 0.62, at(0.73)], [W * 0.73, at(0.67)], [W * 0.86, at(0.66)], [W, at(0.71)]]);
  fill(under(front, H)); hatch(under(front, H), 1.0, 14, 30, 1.2, soft(0.3), 0.5);
  stroke(front, 3.4, C.ink, 1.2);
  g.globalAlpha = 0.45;
  for (let i = 0; i < Math.round(W / 20); i++) {
    const x = R(0, W);
    tuft(x, R(yAt(front, x) + 30, H + 10), R(H * 0.025, H * 0.065), 6);
  }
  g.globalAlpha = 1;
  // 小隊：五人背影
  const s = tall ? H / 620 : H / 420;
  const team = tall ? [0.24, 0.37, 0.52, 0.65, 0.77] : [0.245, 0.285, 0.325, 0.69, 0.735];
  const size = [1, 1.12, 0.78, 1.08, 0.96];
  const packs = [C.accent, C.ink, C.accent, C.accent, C.ink];
  team.forEach((f, i) => hiker(W * f, yAt(front, W * f) + 6, s * size[i], { back: true, pole: i !== 2, pack: packs[i] }));
}

/* ---------- 輸出 ---------- */
// 回傳 data URL
window.render = function (name, W, H, outW) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  g = canvas.getContext('2d');
  reseed([...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 100000 + 1);
  const isHero = name.startsWith('hero');
  C = isHero ? DARK : LIGHT;
  paper(W, H);
  if (isHero) hero(W, H); else SCENES[name]();
  if (!isHero) grain(W, H);
  const out = document.createElement('canvas');
  out.width = outW; out.height = Math.round((outW * H) / W);
  const o = out.getContext('2d');
  o.imageSmoothingQuality = 'high';
  o.drawImage(canvas, 0, 0, out.width, out.height);
  return out.toDataURL('image/webp', 0.82);
};
window.SCENE_NAMES = Object.keys(SCENES);
