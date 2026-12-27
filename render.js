// 편물과 모눈 도안을 캔버스에 그린다.
const Draw = (() => {
  const { mod, clamp } = Core;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (h, t, k) => { const a = rgb(h), b = rgb(t); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`; };
  const distance = (a, b) => { const p = rgb(a), q = rgb(b); return p.reduce((s, v, i) => s + (v - q[i]) ** 2, 0); };
  const isLight = h => { const [r, g, b] = rgb(h); return r * .3 + g * .59 + b * .11 > 133; };

  // 코 하나를 미리 그려 두고 도장처럼 찍는다. 같은 색이어도 네 가지 결을 번갈아 쓴다.
  // craft: 0 대바늘(겉뜨기), 1 코바늘(짧은뜨기)
  const cache = new Map();
  function sprite(color, w, h, v, craft) {
    const key = `${craft},${color},${w.toFixed(2)},${h.toFixed(2)},${v}`;
    if (cache.has(key)) return cache.get(key);
    if (cache.size > 1200) cache.clear();
    const cv = document.createElement("canvas"), pad = w * .3;
    cv.width = Math.ceil(w + pad * 2); cv.height = Math.ceil(h * 1.75 + pad * 2);
    const g = cv.getContext("2d");
    let seed = v * 7919 + 13;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.translate(pad + w / 2, pad);
    const H = h * 1.62;
    if (craft) crochet(g, color, w, h, rnd);
    else for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1);
      const p = new Path2D();
      p.moveTo(w * .30, 0);
      p.bezierCurveTo(w * .56, -h * .02, w * .54, h * .55, w * .36, h * .92);
      p.bezierCurveTo(w * .24, h * 1.2, w * .12, H * .93, w * .02, H);
      p.bezierCurveTo(-w * .04, H * .8, 0, h * .85, w * .08, h * .55);
      p.bezierCurveTo(w * .13, h * .3, w * .16, h * .04, w * .30, 0);
      g.save(); g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = w * .1; g.shadowOffsetY = w * .03;
      g.fillStyle = color; g.fill(p); g.restore();
      g.clip(p);
      const gr = g.createLinearGradient(0, h * .5, w * .52, h * .75);
      gr.addColorStop(0, mix(color, "#000000", .36)); gr.addColorStop(.42, mix(color, "#ffffff", .1));
      gr.addColorStop(.68, color); gr.addColorStop(1, mix(color, "#000000", .3));
      g.fillStyle = gr; g.fillRect(-w, -h, w * 2, h * 4);
      g.lineWidth = Math.max(.5, w * .035);
      for (let i = 0; i < 11; i++) { // 꼬임 결
        const y = -h * .2 + i * H / 9 + rnd() * h * .06;
        g.strokeStyle = i % 2 ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.2)";
        g.beginPath(); g.moveTo(-w * .05, y + h * .3); g.quadraticCurveTo(w * .25, y + h * .22, w * .55, y - h * .06); g.stroke();
      }
      g.restore();
    }
    g.lineWidth = Math.max(.4, w * .018); // 잔털
    for (let i = 0; i < 9; i++) {
      const x = (rnd() - .5) * w * 1.05, y = rnd() * H * .8, a = rnd() * 6.3, l = w * (.12 + rnd() * .2);
      g.strokeStyle = mix(color, "#ffffff", .35); g.globalAlpha = .4;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 1) * l * 1.4, y + Math.sin(a + 1) * l * 1.4); g.stroke();
    }
    const r = { cv, pad };
    cache.set(key, r);
    return r;
  }

  // 짧은뜨기 하나. 칸은 y가 .3h~1.3h인 곳이다. 위쪽에 가로로 누운 사슬코, 아래로 모이는 통통한 두 가닥.
  function crochet(g, color, w, h, rnd) {
    const strand = (t, a, b, c, d) => { // 두께 t인 실 가닥(3차 곡선)
      const p = new Path2D(); p.moveTo(...a); p.bezierCurveTo(...b, ...c, ...d);
      g.lineCap = "round";
      g.save(); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = w * .09; g.shadowOffsetY = w * .03;
      g.strokeStyle = mix(color, "#000000", .42); g.lineWidth = t; g.stroke(p); g.restore();
      g.strokeStyle = mix(color, "#000000", .14); g.lineWidth = t * .84; g.stroke(p);
      g.strokeStyle = color; g.lineWidth = t * .6; g.stroke(p);
      g.save(); g.translate(-t * .08, -t * .1); g.strokeStyle = mix(color, "#ffffff", .16); g.lineWidth = t * .26; g.stroke(p); g.restore();
      const at = (k, u) => a[k] * (1 - u) ** 3 + 3 * b[k] * u * (1 - u) ** 2 + 3 * c[k] * u * u * (1 - u) + d[k] * u ** 3;
      g.lineCap = "butt"; g.lineWidth = Math.max(.5, w * .032);
      const len = Math.hypot(d[0] - a[0], d[1] - a[1]), n = Math.max(3, Math.round(len / (t * .3)));
      for (let i = 0; i <= n; i++) { // 꼬임 결: 가닥을 비스듬히 가로지르는 짧은 선
        const u = clamp((i + (rnd() - .5) * .3) / n, 0, 1), x = at(0, u), y = at(1, u), e = .02, dx = at(0, Math.min(1, u + e)) - at(0, Math.max(0, u - e)), dy = at(1, Math.min(1, u + e)) - at(1, Math.max(0, u - e)), l = Math.hypot(dx, dy) || 1, r = t * .4, X = dx / l * r, Y = dy / l * r;
        g.strokeStyle = i % 2 ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.24)";
        g.beginPath(); g.moveTo(x - Y - X * .6, y + X - Y * .6); g.lineTo(x + Y + X * .6, y - X + Y * .6); g.stroke();
      }
    };
    // 짧은뜨기는 촘촘해서 틈으로 뒤쪽 실이 비친다
    g.fillStyle = mix(color, "#000000", .42); g.fillRect(-w * .5, h * .42, w, h * .9);
    const t = Math.min(w * .39, h * .5);
    strand(t * .72, [-w * .46, h * .46], [-w * .2, h * .3], [w * .2, h * .3], [w * .46, h * .46]);
    strand(t, [w * .27, h * .66], [w * .29, h * .85], [w * .17, h * 1.02], [w * .1, h * 1.2]);
    strand(t, [-w * .28, h * .66], [-w * .29, h * .85], [-w * .2, h * 1.02], [-w * .13, h * 1.2]);
  }

  // 캔버스 크기를 정한다. 아주 큰 도안은 브라우저 한계를 넘지 않게 해상도를 낮춘다.
  function setup(cv, W, H, want = Math.min(2, Math.max(1, window.devicePixelRatio || 1))) {
    const d = Math.min(want, 8000 / Math.max(W, H), Math.sqrt(24e6 / (W * H)));
    cv.style.width = W + "px"; cv.style.height = H + "px";
    const pw = Math.max(1, Math.round(W * d)), ph = Math.max(1, Math.round(H * d));
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    return d;
  }

  // ny가 있으면 세로로 정확히 ny번만 그린다. 위아래로 삐져나오는 코 모양만큼 여유를 둔다.
  const TOP = .3, BOTTOM = .35;
  const blockHeight = (st, ratio, rows) => st * ratio * (rows + TOP + BOTTOM);

  // 무늬를 반복해 캔버스를 채운다. across: 가로 코 수(소수면 마지막 코가 잘린다)
  // only: 바뀐 칸 [x0,y0,x1,y1]. 반복마다 그 둘레만 다시 그린다. 같은 크기로 이미 그려 둔 캔버스에만 쓴다.
  function fabric(cv, p, pal, { across, ratio, ny = 0, only }) {
    const cols = Math.ceil(across), g = cv.getContext("2d"), W = cv.width, H = cv.height, w = W / across, h = w * ratio, rows = ny ? p.h * ny : Math.ceil(H / h) + 2, base = ny ? H - BOTTOM * h : H;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (w < 3) { // 코가 너무 작으면 결을 그리지 않고 색만 칠한다
      const t = document.createElement("canvas"); t.width = p.w; t.height = p.h; // 무늬 하나를 만들어 이어 붙인다
      const tg = t.getContext("2d"), im = tg.createImageData(p.w, p.h), rgbs = pal.map(q => rgb(q.hex));
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
        const c = rgbs[p.c[y * p.w + x]], i = ((p.h - 1 - y) * p.w + x) * 4;
        im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255;
      }
      tg.putImageData(im, 0, 0);
      g.clearRect(0, 0, W, H);
      const tw = p.w * w, th = p.h * h, my = ny || Math.ceil(H / th);
      for (let j = 0; j < my; j++) for (let i = 0; i * p.w < cols; i++) g.drawImage(t, i * tw, base - (j + 1) * th, tw + .5, th + .5);
      return;
    }
    const part = (xa, xb, ra, rb) => {
      g.clearRect(0, 0, W, H);
      g.fillStyle = "#1a1a1a"; const e = Math.round(w * .1), t = Math.round(base - rows * h); ny ? g.fillRect(e, t, W - e * 2, Math.round(base - h * .1) - t) : g.fillRect(0, 0, W, H);
      for (let r = ra; r < rb; r++) {
        const y = mod(r, p.h) * p.w;
        for (let x = xa; x < xb; x++) {
          const s = sprite(pal[p.c[y + x % p.w]].hex, w, h, (x * 5 + r * 3 + 99) % 4, p.craft ? 1 : 0);
          g.drawImage(s.cv, x * w - s.pad, base - (r + 1) * h - h * .3 - s.pad);
        }
      }
    };
    const pad = w * .3, near = Math.ceil((h * 1.75 + pad * 2) / h) + 1; // 코 그림이 옆 칸까지 걸치는 단 수
    if (only && ny && (only[2] - only[0] + 7) * (only[3] - only[1] + 1 + near * 2) < p.w * p.h) {
      const [x0, y0, x1, y1] = only;
      for (let j = 0; j < rows; j += p.h) for (let i = 0; i < cols; i += p.w) {
        const L = Math.floor((i + x0) * w - pad) - 3, T = Math.floor(base - (j + y1 + 1.3) * h - pad) - 3;
        g.save(); g.beginPath(); g.rect(L, T, Math.ceil((i + x1 + 1) * w + pad) + 3 - L, Math.ceil(base - (j + y0 - .45) * h + pad) + 3 - T); g.clip();
        part(Math.max(0, i + x0 - 3), Math.min(cols, i + x1 + 4), Math.max(0, j + y0 - near), Math.min(rows, j + y1 + 1 + near)); g.restore();
      }
    } else part(0, cols, ny ? 0 : -1, rows);
  }

  // 코 번호를 적을 자리. 칸이 좁으면 세워서 적는다.
  const NUMS = 28;

  // 모눈 도안. 단위는 CSS 픽셀, d는 해상도 배율.
  // lo~hi: 그릴 단(전체 단 기준), only: 다시 그릴 칸 [x0,y0,x1,y1]
  function chart(cv, p, pal, { d, cw, ch, right = 28, bottom = 0, lo = 0, hi = p.h, total = p.h, row = null, only }) {
    const g = cv.getContext("2d"), W = p.w * cw, H = (hi - lo) * ch;
    g.setTransform(d, 0, 0, d, 0, 0);
    const top = y => H - (y - lo + 1) * ch;
    let [x0, y0, x1, y1] = only || [0, lo, p.w - 1, hi - 1];
    g.save();
    if (only) { // 픽셀 경계에 맞춰 잘라야 가장자리에 자국이 남지 않는다
      const L = Math.floor(x0 * cw * d) - 1, T = Math.floor(top(y1) * d) - 1, R = Math.ceil((x1 + 1) * cw * d) + 2, B = Math.ceil((top(y0) + ch) * d) + 2;
      g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(L, T, R - L, B - T); g.clip(); g.clearRect(L, T, Math.min(R, Math.ceil(W * d)) - L, Math.min(B, Math.ceil(H * d)) - T); g.setTransform(d, 0, 0, d, 0, 0);
      x0 = Math.max(0, x0 - 1); x1 = Math.min(p.w - 1, x1 + 1); y0 = Math.max(lo, y0 - 1); y1 = Math.min(hi - 1, y1 + 1);
    } else g.clearRect(0, 0, W + right, H + bottom);
    for (let y = y0; y <= y1; y++) {
      if (y < 0 || y >= total) continue;
      const b = mod(y, p.h) * p.w;
      for (let x = x0; x <= x1; x++) { g.fillStyle = pal[p.c[b + x]].hex; g.fillRect(x * cw, top(y), Math.min(cw + .5, W - x * cw), Math.min(ch + .5, H - top(y))); }
      if (row !== null && y !== row) { g.fillStyle = "rgba(251,251,250,.62)"; g.fillRect(0, top(y), W, ch + .5); }
    }
    const thin = cw < 7 ? "rgba(70,80,92,.16)" : "rgba(70,80,92,.34)", bold = "rgba(30,40,52,.85)";
    const a = Math.max(lo, 0), z = Math.min(hi, total); // 실제로 있는 단까지만 줄을 긋는다
    for (let x = x0; x <= x1 + 1; x++) { g.fillStyle = (p.w - x) % 5 ? thin : bold; g.fillRect(Math.min(x * cw, W - 1), top(z - 1), 1, (z - a) * ch); }
    for (let y = Math.max(a, y0); y <= Math.min(z, y1 + 1); y++) { g.fillStyle = y % 5 ? thin : bold; g.fillRect(0, Math.min(top(y) + ch, H - 1), W, 1); }
    if (!only) {
      const font = n => `${n}px Pretendard,"Malgun Gothic",sans-serif`;
      g.textBaseline = "middle"; g.textAlign = "left"; g.font = font(clamp(ch, 8, 11));
      if (right) for (let y = a; y < z; y++) if (ch >= 8 || y === row || (y + 1) % 5 === 0 || y === 0) { g.fillStyle = y === row ? "#a83428" : "#55606c"; g.fillText(y + 1, W + 5, top(y) + ch / 2); }
      if (bottom) {
        const flat = cw >= String(p.w).length * 6 + 3; g.fillStyle = "#55606c"; g.font = font(flat ? 11 : clamp(cw - 1, 8, 11));
        for (let x = 0; x < p.w; x++) {
          const n = p.w - x; if (cw < 9 && n % 5 && n !== 1) continue;
          g.save(); g.translate((x + .5) * cw, H + (flat ? 11 : 5));
          if (flat) g.textAlign = "center"; else { g.rotate(-Math.PI / 2); g.textAlign = "right"; }
          g.fillText(n, 0, 0); g.restore();
        }
      }
    }
    if (row !== null) { g.strokeStyle = "#a83428"; g.lineWidth = 2.5; g.strokeRect(1.2, top(row), W - 2.4, ch); }
    g.restore();
  }
  // 고른 영역과 키보드 위치. 도안 위에 겹친 캔버스에 따로 그려, 움직일 때 도안을 다시 그리지 않는다.
  function marks(cv, p, { cw, ch, right, bottom, cursor, sel }) {
    const H = p.h * ch, d = setup(cv, p.w * cw + right, H + bottom), g = cv.getContext("2d"), top = y => H - (y + 1) * ch;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(d, 0, 0, d, 0, 0);
    if (sel) {
      const q = [sel.x * cw, top(sel.y + sel.h - 1), sel.w * cw, sel.h * ch];
      g.lineWidth = 3; g.strokeStyle = "#fff"; g.strokeRect(...q); g.lineWidth = 2; g.strokeStyle = "#0b62b8"; g.setLineDash([6, 4]); g.strokeRect(...q); g.setLineDash([]);
    }
    if (cursor) { g.lineWidth = 3; g.strokeStyle = "#fff"; g.strokeRect(cursor[0] * cw + 1, top(cursor[1]) + 1, cw - 2, ch - 2); g.lineWidth = 1.5; g.strokeStyle = "#0b62b8"; g.strokeRect(cursor[0] * cw + 1, top(cursor[1]) + 1, cw - 2, ch - 2); }
  }

  return { setup, blockHeight, BOTTOM, NUMS, fabric, chart, marks, isLight, distance };
})();
