// 도안 데이터와 계산. 화면(DOM)을 쓰지 않으므로 앱에서도 그대로 쓸 수 있다.
// 도안: { w, h, c } — c는 Uint8Array, 0단이 맨 아래, 값은 실 색 번호.
const Core = (() => {
  const MAX = 200, MAX_COLORS = 20;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mod = (a, n) => ((a % n) + n) % n;

  function make(w, h, f = () => 0) {
    const c = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c[y * w + x] = f(x, y);
    return { w, h, c };
  }
  // 왼쪽 아래를 기준으로 크기를 바꾼다. 늘어난 자리는 첫 번째 색이다.
  const resize = (p, w, h) => make(w, h, (x, y) => (x < p.w && y < p.h ? p.c[y * p.w + x] : 0));
  // 무늬를 밀면 넘어간 부분은 반대쪽으로 돌아온다.
  const shift = (p, dx, dy) => make(p.w, p.h, (x, y) => p.c[mod(y - dy, p.h) * p.w + mod(x - dx, p.w)]);

  function fill(p, x, y, color) {
    const old = p.c[y * p.w + x];
    if (old === color) return false;
    const st = [[x, y]];
    while (st.length) {
      const [a, b] = st.pop();
      if (a < 0 || b < 0 || a >= p.w || b >= p.h || p.c[b * p.w + a] !== old) continue;
      p.c[b * p.w + a] = color;
      st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
    return true;
  }
  // 영역 {x, y, w, h}. y는 아래쪽 단이다.
  const crop = (p, r) => make(r.w, r.h, (x, y) => p.c[(r.y + y) * p.w + r.x + x]);
  // 조각을 왼쪽 아래가 (x, y)에 오게 얹는다. 도안 밖으로 나간 칸은 버린다.
  const stamp = (p, q, x, y) => make(p.w, p.h, (a, b) => { const i = a - x, j = b - y; return i >= 0 && j >= 0 && i < q.w && j < q.h ? q.c[j * q.w + i] : p.c[b * p.w + a]; });
  // 영역의 배경색: 바로 바깥을 둘러싼 칸에서 가장 많은 색. 같은 수면 도안에 더 많은 색이고, 도안 전체를 골랐으면 도안에서 가장 많은 색이다.
  function background(p, r) {
    const all = new Uint32Array(256), ring = new Uint32Array(256);
    for (const v of p.c) all[v]++;
    for (let y = Math.max(0, r.y - 1); y <= Math.min(p.h - 1, r.y + r.h); y++) for (let x = Math.max(0, r.x - 1); x <= Math.min(p.w - 1, r.x + r.w); x++)
      if (x < r.x || y < r.y || x >= r.x + r.w || y >= r.y + r.h) ring[p.c[y * p.w + x]]++;
    let best = 0;
    for (let i = 1; i < 256; i++) if (ring[i] > ring[best] || (ring[i] === ring[best] && all[i] > all[best])) best = i;
    return best;
  }
  // 색을 지우면 그 자리는 첫 번째로 남은 색이 되고, 뒤 번호는 하나씩 당겨진다.
  const dropColor = (p, i) => make(p.w, p.h, (x, y) => { const v = p.c[y * p.w + x]; return v === i ? 0 : v > i ? v - 1 : v; });

  // 겉면은 오른쪽에서 왼쪽으로, 안면은 왼쪽에서 오른쪽으로 읽는다.
  function runs(p, y, back = false) {
    const r = [...p.c.subarray(y * p.w, (y + 1) * p.w)];
    if (!back) r.reverse();
    const o = [];
    for (const c of r) if (o.length && o[o.length - 1].c === c) o[o.length - 1].n++; else o.push({ c, n: 1 });
    return o;
  }
  // 평면뜨기는 짝수 단(두 번째, 네 번째…)이 안면이다. row는 0부터 센 전체 단.
  const isBack = (flat, row) => !!flat && row % 2 === 1;

  function size(d) {
    const st = d.w * d.rx, rows = d.h * d.ry;
    return { st, rows, cmW: st / d.gs * 10, cmH: rows / d.gr * 10 };
  }

  // ---------- 저장 형식 ----------
  const enc = c => Array.from(c, v => v.toString(36)).join("");
  function toJSON(d) {
    const { id, name, w, h, pal, flat, craft, gs, gr, rx, ry, done, updated } = d;
    return { id, name, w, h, c: enc(d.c), pal: pal.map(q => ({ hex: q.hex, name: q.name })), flat, craft, gs, gr, rx, ry, done, updated };
  }
  const LIM = { gs: [5, 80, 22], gr: [5, 120, 28], rx: [1, 99, 1], ry: [1, 99, 1] };
  // 잘못된 자료는 null. 백업 파일은 밖에서 오므로 모두 검사한다.
  function fromJSON(o) {
    if (!o || typeof o !== "object") return null;
    const { w, h } = o, ok = n => Number.isInteger(n) && n >= 1 && n <= MAX;
    if (!ok(w) || !ok(h) || typeof o.c !== "string" || o.c.length !== w * h) return null;
    if (typeof o.id !== "string" || !/^[\w-]{1,64}$/.test(o.id)) return null;
    if (!Array.isArray(o.pal) || !o.pal.length || o.pal.length > MAX_COLORS) return null;
    if (!o.pal.every(q => q && /^#[0-9a-f]{6}$/i.test(q.hex))) return null;
    const c = Uint8Array.from(o.c, ch => { const v = parseInt(ch, 36); return Number.isNaN(v) ? 255 : v; });
    if (c.some(v => v >= o.pal.length)) return null;
    const d = { id: o.id, name: String(o.name ?? "").slice(0, 60) || "이름 없는 도안", w, h, c, flat: o.flat ? 1 : 0, craft: o.craft ? 1 : 0, updated: Number(o.updated) || 0 };
    d.pal = o.pal.map(q => ({ hex: q.hex.toLowerCase(), name: String(q.name ?? "").slice(0, 30) }));
    for (const k in LIM) d[k] = Number.isInteger(o[k]) ? clamp(o[k], LIM[k][0], LIM[k][1]) : LIM[k][2];
    d.done = Number.isInteger(o.done) ? clamp(o.done, 0, MAX * 99) : 0; // 반복 수를 줄여도 뜬 단은 남겨 둔다
    return d;
  }

  // ---------- 사진 색 줄이기 ----------
  // px: [r,g,b] 배열. 서로 먼 색부터 고르고 평균으로 다듬는다. 쓰이지 않은 색은 뺀다.
  function quantize(px, k) {
    const D = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
    const near = q => { let m = 1e9, j = 0; for (let i = 0; i < cen.length; i++) { const s = D(cen[i], q); if (s < m) { m = s; j = i; } } return j; };
    const cen = [px[0].slice()], best = px.map(q => D(q, cen[0]));
    while (cen.length < k) {
      let j = 0;
      for (let i = 1; i < px.length; i++) if (best[i] > best[j]) j = i;
      if (best[j] === 0) break;
      const c = px[j].slice(); cen.push(c);
      px.forEach((q, i) => { best[i] = Math.min(best[i], D(q, c)); });
    }
    let lab = px.map(near);
    for (let t = 0; t < 10; t++) {
      const sum = cen.map(() => [0, 0, 0, 0]);
      px.forEach((q, i) => { const s = sum[lab[i]]; s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; s[3]++; });
      sum.forEach((s, i) => { if (s[3]) cen[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
      lab = px.map(near);
    }
    const cnt = cen.map(() => 0); lab.forEach(v => cnt[v]++);
    const order = cen.map((_, i) => i).filter(i => cnt[i]).sort((a, b) => cnt[b] - cnt[a]);
    const to = []; order.forEach((v, i) => { to[v] = i; });
    return { lab: lab.map(v => to[v]), pal: order.map(i => "#" + cen[i].map(v => Math.round(v).toString(16).padStart(2, "0")).join("")) };
  }
  // 사진 비율과 게이지로 단수를 정한다. 200단을 넘으면 코수를 줄여 비율을 지킨다.
  function photoSize(iw, ih, w, ratio) {
    const h = w * ih / iw / ratio;
    return h > MAX ? { w: Math.max(1, Math.round(w * MAX / h)), h: MAX } : { w, h: Math.max(1, Math.round(h)) };
  }

  // ---------- 예시 무늬 ----------
  const HEART = [[0], [-1, 0, 1], [-2, -1, 0, 1, 2], [-3, -2, -1, 0, 1, 2, 3], [-3, -2, -1, 0, 1, 2, 3], [-2, -1, 1, 2]];
  function star(dx, dy) {
    const a = Math.max(Math.abs(dx), Math.abs(dy)), b = Math.min(Math.abs(dx), Math.abs(dy));
    if (a > 7) return false;
    if (a >= 6 && b >= 6) return true;
    return b >= 1 && b <= (a <= 5 ? a - 1 : a === 6 ? 3 : 2);
  }
  const example = () => make(16, 36, (x, y) => {
    if (y === 2) return x % 2 ? 2 : 0;
    if (y === 4 || y === 26) return x % 4 === 0 ? 1 : 0;
    if (y === 5 || y === 25) return x % 4 === 2 ? 0 : 1;
    if (y >= 6 && y <= 24) return x === 8 && y === 15 ? 3 : star(x - 8, y - 15) ? 0 : 1;
    if (y >= 28 && y <= 33) return HEART[y - 28].includes(x % 8 - 4) ? 2 : 0;
    if (y === 35) return x % 2 ? 3 : 0;
    return 0;
  });

  return { MAX, MAX_COLORS, clamp, mod, make, resize, shift, crop, stamp, background, fill, dropColor, runs, isBack, size, toJSON, fromJSON, quantize, photoSize, example };
})();
if (typeof module !== "undefined") module.exports = Core;
