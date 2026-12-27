// 화면과 저장. 계산은 core.js, 그리기는 render.js에 있다.
(() => {
  const $ = id => document.getElementById(id), { clamp, MAX } = Core;
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const cm = n => n.toFixed(1).replace(/\.0$/, "");
  const dot = hex => `<i class="dot" style="background:${hex}"></i>`;
  const ICON = {
    pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', pick: '<path d="M14 6l4 4M12 8l4 4-8 8H4v-4zM15 5l2-2 4 4-2 2"/>', hand: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
    select: '<path d="M4 8V4h4M11 4h3M17 4h3v4M20 11v3M20 17v3h-4M13 20h-3M7 20H4v-4M4 13v-2"/>',
    mirror: '<path d="M12 3v18M9 7L3 17h6zM15 7l6 10h-6z"/>', in: '<circle cx="10" cy="10" r="6"/><path d="M15 15l5 5M7 10h6M10 7v6"/>', out: '<circle cx="10" cy="10" r="6"/><path d="M15 15l5 5M7 10h6"/>',
    left: '<path d="M19 12H5M11 6l-6 6 6 6"/>', right: '<path d="M5 12h14M13 6l6 6-6 6"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
    undo: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 010 10H9"/>', redo: '<path d="M16 5l4 4-4 4M20 9H10a5 5 0 000 10h5"/>', back: '<path d="M15 5l-7 7 7 7"/>',
    grid: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>', knit: '<path d="M4 5l4 6 4-6 4 6 4-6M4 13l4 6 4-6 4 6 4-6"/>', size: '<path d="M4 8V4h4M20 16v4h-4M4 4l16 16M16 4h4v4M8 20H4v-4"/>', row: '<path d="M4 6h16M4 12h16M4 18h9"/>'
  };
  const svg = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
  const COMBOS = [["겨울밤", "#efe7d6 생성색,#24405f 감청,#b0382c 빨강,#d6a03a 겨자"], ["숲", "#e9e4d3 생성색,#2f5145 짙은 초록,#c2703d 벽돌,#dcc06a 보리"], ["장미", "#f3e3df 연분홍,#7a2f49 자주,#c9566b 장미,#8fa38a 세이지"], ["먹", "#dedfdd 연회색,#34383d 먹색,#7f8a93 회색,#c4473a 다홍"]]
    .map(([name, s]) => ({ name, pal: s.split(",").map(q => ({ hex: q.slice(0, 7), name: q.slice(8) })) }));
  const YARNS = "#ffffff 흰색,#efe7d6 생성색,#d9c4a0 베이지,#c9ccca 연회색,#7f8a93 회색,#34383d 먹색,#111111 검정,#f2cf4a 노랑,#d6a03a 겨자,#e07b39 주황,#c2703d 벽돌,#b0382c 빨강,#e0483e 다홍,#f0a3b1 분홍,#c9566b 장미,#7a2f49 자주,#7d5a9b 보라,#b9a5d3 연보라,#8fbfe0 하늘,#2f6fb5 파랑,#24405f 감청,#2b8a8a 청록,#a5d8c4 민트,#a9c25d 연두,#3e8a4e 초록,#2f5145 짙은 초록,#6f7038 올리브,#5c3b2a 밤색"
    .split(",").map(q => ({ hex: q.slice(0, 7), name: q.slice(8) }));
  const FIELDS = { w: ["코수 (가로)", "코", 1, MAX], h: ["단수 (세로)", "단", 1, MAX], gs: ["10cm 안의 코", "코", 5, 80], gr: ["10cm 안의 단", "단", 5, 120], rx: ["가로 반복", "번", 1, 99], ry: ["세로 반복", "번", 1, 99], colors: ["색 수", "색", 2, Core.MAX_COLORS] };

  const SEGS = { flat: ["뜨는 방법", ["원통뜨기", "평면뜨기"]], craft: ["편물 종류", ["대바늘", "코바늘"]] };

  let toastT;
  function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3200); }

  // 숫자 칸 묶음. get()이 돌려준 객체를 읽고, 바뀌면 set(키, 값)을 부른다.
  function fields(box, keys, get, set) {
    for (const k of keys) {
      if (SEGS[k]) {
        const s = document.createElement("div"); s.className = "seg"; s.setAttribute("role", "group"); s.setAttribute("aria-label", SEGS[k][0]);
        s.innerHTML = SEGS[k][1].map((n, v) => `<button type="button" data-s="${k}" data-v="${v}">${n}</button>`).join("");
        s.onclick = e => { const v = e.target.dataset.v; if (v !== undefined) { set(k, +v); sync(); } };
        box.append(s); continue;
      }
      const [label, unit, lo, hi] = FIELDS[k], f = document.createElement("div");
      f.className = "field";
      f.innerHTML = `<label>${label}</label><span><button type="button" aria-label="${label} 줄이기">−</button><input type="number" inputmode="numeric" min="${lo}" max="${hi}" data-k="${k}"><em>${unit}</em><button type="button" aria-label="${label} 늘리기">+</button></span>`;
      const i = f.querySelector("input"), [a, b] = f.querySelectorAll("button");
      i.id = box.id + "-" + k; f.querySelector("label").htmlFor = i.id;
      const go = v => { set(k, clamp(Math.round(v) || lo, lo, hi)); sync(); };
      a.onclick = () => go(get()[k] - 1); b.onclick = () => go(get()[k] + 1);
      i.onchange = () => go(i.value === "" ? get()[k] : +i.value);
      i.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); i.blur(); } };
      box.append(f);
    }
    function sync() {
      const o = get(); if (!o) return;
      box.querySelectorAll("input[data-k]").forEach(i => { if (i !== document.activeElement || +i.value !== o[i.dataset.k]) i.value = o[i.dataset.k]; });
      box.querySelectorAll("[data-v]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.v === o[b.dataset.s]));
    }
    return sync;
  }

  // ---------- 저장: 도안마다 따로 저장해 다른 탭의 도안을 덮어쓰지 않는다 ----------
  const KEY = "yarncraft:d:";
  const store = {
    all() {
      const r = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(KEY)) { const d = this.get(k.slice(KEY.length)); if (d) r.push(d); } }
      return r.sort((a, b) => b.updated - a.updated);
    },
    get(id) { try { return Core.fromJSON(JSON.parse(localStorage.getItem(KEY + id))); } catch { return null; } },
    put(d) { try { localStorage.setItem(KEY + d.id, JSON.stringify(Core.toJSON(d))); return true; } catch { return false; } },
    del(id) { localStorage.removeItem(KEY + id); }
  };
  // 색 조합. 한 번이라도 고치면 목록 전체를 저장한다. 기본 조합도 지울 수 있다.
  const COMBO_KEY = "yarncraft:combos", sameCombo = (a, b) => a.name === b.name && a.pal.map(q => q.hex).join() === b.pal.map(q => q.hex).join();
  function cleanCombos(list) { // 저장된 값과 백업 파일은 모두 검사한다
    if (!Array.isArray(list)) return null;
    return list.filter(c => c && Array.isArray(c.pal) && c.pal.length && c.pal.length <= Core.MAX_COLORS && c.pal.every(q => q && /^#[0-9a-f]{6}$/i.test(q.hex)))
      .map(c => ({ name: String(c.name ?? "").slice(0, 20) || "내 조합", pal: c.pal.map(q => ({ hex: q.hex.toLowerCase(), name: String(q.name ?? "").slice(0, 30) || "이름 없는 색" })) }));
  }
  function getCombos() { try { return cleanCombos(JSON.parse(localStorage.getItem(COMBO_KEY))) || COMBOS; } catch { return COMBOS; } }
  function putCombos(list) { try { localStorage.setItem(COMBO_KEY, JSON.stringify(list)); return true; } catch { toast(FULL); return false; } }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const FULL = "저장하지 못했습니다. 브라우저 저장 공간이 찼거나 막혀 있습니다. 백업 파일을 만들어 두세요.";
  const blank = o => ({ id: newId(), name: "이름 없는 도안", flat: 0, craft: 0, gs: 22, gr: 28, rx: 1, ry: 1, done: 0, updated: Date.now(), pal: COMBOS[0].pal.map(q => ({ ...q })), ...o });
  function create(o) { const d = blank(o); if (store.put(d)) location.hash = "#/d/" + d.id; else toast(FULL); }

  let D = null, dirty = false, saveT;
  function changed() { dirty = true; $("saved").textContent = "저장 중"; clearTimeout(saveT); saveT = setTimeout(save, 400); }
  function save() {
    clearTimeout(saveT);
    if (!D || !dirty) return true;
    D.updated = Date.now();
    if (!store.put(D)) { $("saved").textContent = "저장 안 됨"; toast(FULL); return false; }
    dirty = false; $("saved").textContent = "저장됨"; return true;
  }
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  addEventListener("beforeunload", e => { if (!save()) e.preventDefault(); });

  function ask(title, text, ok) {
    $("askT").textContent = title; $("askP").textContent = text; $("askOk").textContent = ok;
    const d = $("askDlg"); d.returnValue = ""; d.showModal();
    return new Promise(r => { d.onclose = () => { if (!d.open) r(d.returnValue === "ok"); }; /* 앞서 닫은 창의 늦은 신호는 거른다 */ });
  }
  function download(blob, name) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_"); a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  // ---------- 화면 이동 ----------
  function route() {
    endColor(false); save();
    document.querySelectorAll("dialog[open]").forEach(d => d.close());
    const h = location.hash, m = h.match(/^#\/d\/([\w-]+)$/);
    D = m ? store.get(m[1]) : null;
    if (m && !D) { toast("도안을 찾을 수 없습니다."); location.replace("#/"); return; }
    const v = D ? "design" : h === "#/new" ? "new" : h === "#/photo" ? "photo" : "home";
    for (const id of ["home", "new", "photo", "design"]) $(id).hidden = id !== v;
    document.title = D ? `${D.name} - YarnCraft` : "YarnCraft";
    if (v === "home") home(); else if (v === "new") openNew(); else if (v === "photo") photo(); else openDesign();
    scrollTo(0, 0);
  }
  addEventListener("hashchange", route);

  // ---------- 내 도안 ----------
  function home() {
    const all = store.all(); $("empty").hidden = all.length > 0; $("backup").disabled = !all.length;
    $("list").innerHTML = all.map(d => `<article class="card" data-id="${d.id}"><a href="#/d/${d.id}"><canvas aria-hidden="true"></canvas><b>${esc(d.name)}</b><small>${d.w}코 × ${d.h}단${d.done ? `, ${d.h * d.ry}단 중 ${Math.min(d.done, d.h * d.ry)}단 뜸` : ""}</small></a><div><button data-act="copy">복제</button><button data-act="del">삭제</button></div></article>`).join("");
    document.querySelectorAll(".card").forEach((c, i) => {
      const d = all[i], cv = c.querySelector("canvas"), across = d.w > 60 ? d.w : Math.max(d.w, 20);
      Draw.setup(cv, 240, 200, 1.5); cv.style.height = "auto";
      Draw.fabric(cv, d, d.pal, { across, ratio: d.gs / d.gr });
    });
    if (!all.length) { const cv = $("emptyArt"); Draw.setup(cv, Math.min(560, innerWidth - 32), 380); Draw.fabric(cv, Core.example(), COMBOS[0].pal, { across: 40, ratio: .79 }); }
  }
  $("list").onclick = async e => {
    const act = e.target.dataset.act; if (!act) return;
    const d = store.get(e.target.closest(".card").dataset.id); if (!d) return home();
    if (act === "copy") { if (!store.put({ ...d, id: newId(), name: (d.name + " 사본").slice(0, 60), done: 0, updated: Date.now() })) toast(FULL); }
    else if (await ask("도안을 삭제할까요?", `“${d.name}”을 지우면 되살릴 수 없습니다.`, "삭제")) store.del(d.id);
    home();
  };
  $("example").onclick = () => create({ name: "별과 하트 목도리", ...Core.example(), rx: 2, ry: 1 });
  $("backup").onclick = () => {
    const t = new Date(), day = [t.getFullYear(), t.getMonth() + 1, t.getDate()].map(n => String(n).padStart(2, "0")).join("-");
    download(new Blob([JSON.stringify({ app: "YarnCraft", version: 1, designs: store.all().map(Core.toJSON), combos: getCombos() })], { type: "application/json" }), `YarnCraft 백업 ${day}.json`);
  };
  $("restore").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    let list, extra = []; try { const j = JSON.parse(await f.text()); if (j.app === "YarnCraft" && Array.isArray(j.designs)) { list = j.designs; extra = cleanCombos(j.combos) || []; } } catch { /* 아래에서 안내 */ }
    if (!list) return toast("YarnCraft 백업 파일이 아닙니다.");
    let add = 0, keep = 0, bad = 0, full = 0; // 같은 도안은 더 최근 것을 남긴다
    for (const o of list) { const d = Core.fromJSON(o); if (!d) { bad++; continue; } const old = store.get(d.id); if (old && old.updated >= d.updated) { keep++; continue; } store.put(d) ? add++ : full++; }
    const have = getCombos(); extra = extra.filter(c => ![...have, ...COMBOS].some(o => sameCombo(o, c))); if (extra.length && !putCombos([...have, ...extra])) extra = [];
    home(); toast(`${add}개를 불러왔습니다.${extra.length ? ` 색 조합 ${extra.length}개도 더했습니다.` : ""}${keep ? ` 이미 있는 ${keep}개는 그대로 두었습니다.` : ""}${bad ? ` 읽을 수 없는 ${bad}개는 건너뛰었습니다.` : ""}${full ? ` ${full}개는 저장 공간이 모자라 넣지 못했습니다.` : ""}`);
  };

  // ---------- 새 도안 ----------
  let N = { w: 24, h: 24, gs: 22, gr: 28, flat: 0, craft: 0 };
  const sizeText = o => `무늬 하나가 약 ${cm(o.w / o.gs * 10)} × ${cm(o.h / o.gr * 10)}cm로 떠집니다.`;
  const syncNew = fields($("newFields"), ["craft", "flat", "w", "h", "gs", "gr"], () => N, (k, v) => { N[k] = v; $("newSize").textContent = sizeText(N); });
  function openNew() { $("newName").value = ""; syncNew(); $("newSize").textContent = sizeText(N); }
  $("newForm").onsubmit = e => { e.preventDefault(); create({ ...N, name: $("newName").value.trim() || "이름 없는 도안", ...Core.make(N.w, N.h) }); };

  // ---------- 사진 ----------
  let P = { w: 50, colors: 6, gs: 22, gr: 28, img: null, name: "" }, photoRes = null, photoT;
  const syncPhoto = fields($("photoFields"), ["w", "colors", "gs", "gr"], () => P, (k, v) => { P[k] = v; clearTimeout(photoT); photoT = setTimeout(photo, 60); });
  async function loadPhoto(f) {
    if (!f) return;
    try { const b = await createImageBitmap(f); P.img?.close?.(); P.img = b; P.name = f.name.replace(/\.[^.]+$/, ""); photo(); } catch { toast("열 수 없는 사진입니다. JPG나 PNG 파일을 골라 주세요."); }
  }
  function photo() {
    syncPhoto();
    const on = !!P.img;
    for (const id of ["photoSrc", "photoFields", "photoGo", "photoFabric"]) $(id).hidden = !on;
    $("photoOut").classList.toggle("on", on); $("photoOut").querySelector("p").hidden = on;
    if (!on || $("photo").hidden) return;
    const { img } = P, ratio = P.gs / P.gr, s = Core.photoSize(img.width, img.height, P.w, ratio);
    const src = $("photoSrc"), k = Math.min(320 / img.width, 240 / img.height); src.width = Math.max(1, img.width * k * 2); src.height = Math.max(1, img.height * k * 2); src.style.width = img.width * k + "px"; src.getContext("2d").drawImage(img, 0, 0, src.width, src.height);
    const t = document.createElement("canvas"); t.width = s.w; t.height = s.h;
    const g = t.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, s.w, s.h); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, s.w, s.h);
    const a = g.getImageData(0, 0, s.w, s.h).data, px = []; for (let i = 0; i < a.length; i += 4) px.push([a[i], a[i + 1], a[i + 2]]);
    const q = Core.quantize(px, P.colors);
    photoRes = { ...Core.make(s.w, s.h, (x, y) => q.lab[(s.h - 1 - y) * s.w + x]), pal: q.pal.map((hex, i) => ({ hex, name: `색 ${i + 1}` })) };
    const W = $("photoOut").clientWidth, H = innerHeight - 160, w = Math.max(120, Math.min(W, 900, H * img.width / img.height)), cv = $("photoFabric");
    Draw.setup(cv, w, Draw.blockHeight(w / s.w, ratio, s.h)); Draw.fabric(cv, photoRes, photoRes.pal, { across: s.w, ratio, ny: 1 });
    $("photoGo").textContent = `${s.w}코 × ${s.h}단 도안으로 시작`;
  }
  $("photoFile").onchange = e => { loadPhoto(e.target.files[0]); e.target.value = ""; };
  $("photoGo").onclick = () => create({ ...photoRes, gs: P.gs, gr: P.gr, flat: 1, name: (P.name || "사진 도안").slice(0, 60) });
  for (const t of ["dragover", "dragleave", "drop"]) addEventListener(t, e => { if ($("photo").hidden) return; e.preventDefault(); $("photoOut").classList.toggle("drop", t === "dragover"); if (t === "drop") loadPhoto(e.dataTransfer.files[0]); });

  // ---------- 도안 편집 ----------
  let cur = 1, tool = "pen", mirror = false, zoom = 1, cursor = null, geo = null, undo = [], redo = [];
  const wide = matchMedia("(min-width:1000px)"), tab = () => $("design").dataset.tab;
  const snap = () => ({ w: D.w, h: D.h, c: D.c.slice(), pal: D.pal.map(q => ({ ...q })) });
  function remember(s = snap()) { undo.push(s); if (undo.length > 100) undo.shift(); redo = []; sizeBase = null; float = null; }
  function travel(from, to) { if (!from.length || stroke || drag) return; to.push(snap()); sizeBase = null; Object.assign(D, from.pop()); fixUp(); changed(); draw(); }
  function fixUp() { cur = Math.min(cur, D.pal.length - 1); cursor = null; hover = null; sel = null; float = null; }

  function openDesign() {
    cur = Math.min(1, D.pal.length - 1); zoom = 1; undo = []; redo = []; cursor = null; hover = null; stroke = null; sel = null; float = null; drag = null; if (tool === "select") tool = "pen";
    showCombos(); $("name").value = D.name; $("saved").textContent = "저장됨"; setTab("draw");
    requestAnimationFrame(() => { const b = $("chartBox"); b.scrollTop = b.scrollHeight; b.scrollLeft = b.scrollWidth; });
  }
  function setTab(t) {
    $("design").dataset.tab = t; stroke = null; drag = null;
    $("knitToggle").textContent = t === "knit" ? "도안으로 돌아가기" : "뜨기";
    document.querySelectorAll("#tabs button").forEach(b => b.dataset.tab === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    draw();
  }
  $("tabs").innerHTML = [["draw", "grid", "그리기"], ["fabric", "knit", "편물"], ["size", "size", "크기"], ["knit", "row", "뜨기"]].map(([t, i, n]) => `<button data-tab="${t}">${svg(i)}${n}</button>`).join("");
  $("tabs").onclick = e => { const b = e.target.closest("button"); if (b) setTab(b.dataset.tab); };
  $("knitToggle").onclick = () => setTab(tab() === "knit" ? "draw" : "knit");
  $("name").onchange = () => { D.name = $("name").value.trim() || "이름 없는 도안"; $("name").value = D.name; document.title = `${D.name} - YarnCraft`; changed(); };
  $("undo").onclick = () => travel(undo, redo); $("redo").onclick = () => travel(redo, undo);

  const TOOLS = [["pen", "연필", "B"], ["pick", "색 집기", "I"], ["select", "영역", "S"], ["hand", "화면 이동", "H"], ["mirror", "좌우 대칭", "M"], ["in", "크게", "+"], ["out", "작게", "-"], ["left", "왼쪽 밀기"], ["right", "오른쪽 밀기"], ["up", "위로 밀기"], ["down", "아래 밀기"]];
  $("tools").innerHTML = TOOLS.map(([k, n, key]) => `<button data-tool="${k}" title="${n}${key ? ` (${key})` : ""}">${svg(k)}${n}</button>`).join("");
  $("tools").onclick = e => { const b = e.target.closest("button"); if (b) useTool(b.dataset.tool); };
  function useTool(k) {
    const move = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] }[k];
    if (move) { remember(); D.c = Core.shift(D, ...move).c; changed(); }
    else if (k === "mirror") mirror = !mirror;
    else if (k === "in" || k === "out") zoom = clamp(zoom * (k === "in" ? 1.3 : 1 / 1.3), .4, 6);
    else { tool = k; sel = null; float = null; if (k === "select") toast("끌어서 영역을 고르세요. 고른 영역을 다시 끌면 옮겨집니다."); }
    draw();
  }

  // 칠하기. 한 번 누르고 뗄 때까지가 되돌리기 한 번이다.
  let stroke = null;
  const cells = x => { const m = D.w - 1 - x; return mirror && m !== x ? [x, m] : [x]; };
  function paint(x, y) {
    if (x < 0 || y < 0 || x >= D.w || y >= D.h) return;
    for (const q of cells(x)) if (D.c[y * D.w + q] !== cur) {
      D.c[y * D.w + q] = cur; stroke.hit = true;
      patchCells([q, y, q, y]);
    }
  }
  function pickAt(x, y) { // 색 집기
    if (x < 0 || y < 0 || x >= D.w || y >= D.h) return;
    cur = D.c[y * D.w + x]; tool = "pen"; draw();
  }

  // ---------- 영역: 옮기기, 복사, 붙이기, 채우기 ----------
  // sel: 고른 영역. float: 방금 붙였거나 들어 올린 조각. 다른 것을 고치기 전까지 끌어서 옮길 수 있다.
  // clip에는 색도 함께 담아 다른 도안에도 붙일 수 있다.
  let sel = null, float = null, clip = null, drag = null;
  const inside = (r, [x, y]) => r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
  const clampCell = ([x, y]) => [clamp(x, 0, D.w - 1), clamp(y, 0, D.h - 1)];
  function copySel() { if (!sel) return; clip = { ...Core.crop(D, visible(sel)), pal: D.pal.map(q => ({ ...q })), from: { ...visible(sel) } }; toast(`${clip.w}코 × ${clip.h}단을 복사했습니다.`); draw(); }
  // 붙인 조각이 도안 밖으로 걸쳐 있으면 안쪽만 다룬다
  function visible(r) { const x = Math.max(0, r.x), y = Math.max(0, r.y); return { x, y, w: Math.min(D.w, r.x + r.w) - x, h: Math.min(D.h, r.y + r.h) - y }; }
  function paintSel(color, done, same) {
    const r = visible(sel), old = D.c, next = Core.stamp(D, Core.make(r.w, r.h, () => color), r.x, r.y).c;
    if (next.every((v, i) => v === old[i])) return toast(same);
    remember(); D.c = next; changed(); repaint(old); toast(done);
  }
  // 채우기 단추는 팔레트에서 고른 색, Delete 키는 둘레의 배경색을 쓴다
  function fillSel() { if (sel) paintSel(cur, `고른 색(${D.pal[cur].name})으로 채웠습니다.`, "고른 곳은 이미 이 색입니다."); }
  function eraseSel() { if (!sel) return; const bg = Core.background(D, visible(sel)); paintSel(bg, `둘레의 배경색(${D.pal[bg].name})으로 지웠습니다.`, "고른 곳은 이미 배경색입니다."); }
  function pasteClip() {
    if (!clip || drag || stroke) return;
    remember();
    const to = clip.pal.map(() => 0); // 이 도안에 없는 색은 더하고, 자리가 없으면 가장 가까운 색을 쓴다
    for (const v of new Set(clip.c)) {
      const q = clip.pal[v]; let i = D.pal[v]?.hex === q.hex ? v : D.pal.findIndex(p => p.hex === q.hex);
      if (i < 0) { if (D.pal.length < Core.MAX_COLORS) i = D.pal.push({ ...q }) - 1; else { const d = D.pal.map(p => Draw.distance(p.hex, q.hex)); i = d.indexOf(Math.min(...d)); } }
      to[v] = i;
    }
    // 고른 자리의 왼쪽 위에 맞춘다. 복사한 자리 그대로면 겹쳐 보이지 않으니 옆이나 위아래로 비켜 놓는다.
    const { w, h, from } = clip, s = sel ? visible(sel) : { ...from }, same = !sel || (s.x === from.x && s.y === from.y && s.w === w && s.h === h);
    let x = s.x, y = s.y + s.h - h;
    if (same) { if (x + 2 * w <= D.w) x += w; else if (x >= w) x -= w; else if (y >= h) y -= h; else if (y + 2 * h <= D.h) y += h; else { x += 1; y -= 1; } }
    float = { base: { w: D.w, h: D.h, c: D.c }, piece: Core.make(w, h, (a, b) => to[clip.c[b * w + a]]) };
    if (tool !== "select") tool = "select";
    moveFloat(x, y); toast("붙인 조각을 끌어서 옮길 수 있습니다.");
  }
  // 고른 영역을 옮길 수 있게 들어 올린다. 떠난 자리는 Delete로 지울 때와 같은 배경색이 된다.
  function lift() {
    const r = visible(sel), bg = Core.background(D, r), piece = Core.crop(D, r);
    remember(); sel = r;
    float = { base: Core.stamp(D, Core.make(r.w, r.h, () => bg), r.x, r.y), piece };
  }
  function moveFloat(x, y) {
    const { base, piece } = float; // 적어도 한 칸은 도안 안에 남긴다
    x = clamp(x, 1 - piece.w, D.w - 1); y = clamp(y, 1 - piece.h, D.h - 1);
    if (sel && D.c !== base.c && sel.x === x && sel.y === y) return;
    const old = D.c; D.c = Core.stamp(base, piece, x, y).c; sel = { x, y, w: piece.w, h: piece.h }; changed(); repaint(old);
  }
  function dragTo(p) {
    if (drag.move) {
      const x = p[0] - drag.move[0], y = p[1] - drag.move[1];
      if (!float) { if (x === sel.x && y === sel.y) return; lift(); }
      return moveFloat(x, y);
    }
    const [a, b] = clampCell(p), [c, d] = drag.start;
    if (!drag.moved && a === c && b === d) return;
    drag.moved = true; sel = { x: Math.min(a, c), y: Math.min(b, d), w: Math.abs(a - c) + 1, h: Math.abs(b - d) + 1 }; lite();
  }
  $("selCopy").onclick = copySel; $("selPaste").onclick = pasteClip; $("selFill").onclick = fillSel;

  const at = e => { const r = $("chart").getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / geo.cw), D.h - 1 - Math.floor((e.clientY - r.top) / geo.ch)]; };
  function endStroke() { if (drag) { if (drag.move && !float) sel = null; drag = null; return lite(); } if (!stroke) return; const s = stroke; stroke = null; if (s.hit) { remember(s.before); changed(); } lite(); }
  const chart = $("chart");
  chart.onpointerdown = e => {
    if (e.button || tool === "hand" || stroke || drag) return;
    const p = at(e); cursor = null;
    if (tool === "select") { // 고른 영역 안을 끌면 옮기고, 그 밖을 끌면 새로 고른다. 그냥 누르면 선택을 푼다.
      chart.setPointerCapture(e.pointerId);
      if (inside(sel, p)) drag = { id: e.pointerId, move: [p[0] - sel.x, p[1] - sel.y] };
      else { drag = { id: e.pointerId, start: clampCell(p), moved: false }; sel = null; float = null; lite(); }
      return;
    }
    if (tool === "pick") return pickAt(...p);
    chart.setPointerCapture(e.pointerId);
    stroke = { id: e.pointerId, before: snap(), last: p, hit: false }; paint(...p); lite();
  };
  chart.onpointermove = e => {
    if (!drag && (e.pointerType === "mouse" || stroke)) { setHover(at(e)); chart.classList.toggle("move", tool === "select" && !!inside(sel, at(e))); }
    if (drag && drag.id === e.pointerId) return dragTo(at(e));
    if (!stroke || stroke.id !== e.pointerId) return;
    for (const v of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const p = at(v), [a, b] = stroke.last, n = Math.max(Math.abs(p[0] - a), Math.abs(p[1] - b));
      for (let i = 1; i <= n; i++) paint(Math.round(a + (p[0] - a) * i / n), Math.round(b + (p[1] - b) * i / n));
      stroke.last = p;
    }
    if (stroke.hit) lite();
  };
  chart.onpointerup = chart.onpointercancel = chart.onlostpointercapture = e => { if (e.pointerType !== "mouse") setHover(null); endStroke(); };
  chart.onpointerleave = () => { if (!stroke) setHover(null); };
  // 좁은 화면에서는 위쪽 편물이 지금 칠하는 단을 따라온다
  function follow() {
    if (wide.matches || tab() !== "draw" || !geo) return;
    const b = $("chartBox"), f = $("fabricBox"), mid = (b.scrollTop + b.clientHeight / 2 - 8) / (D.h * geo.ch);
    if (fab) f.scrollTop = fab.base - (1 - mid) * fab.st * ratio() * D.h - f.clientHeight / 2;
  }
  $("chartBox").addEventListener("scroll", () => { if (D) follow(); }, { passive: true });
  let pan = null; // 마우스로 화면 이동 (터치는 브라우저 스크롤을 쓴다)
  $("chartBox").onpointerdown = e => { if (tool === "hand" && e.pointerType === "mouse") { const b = $("chartBox"); pan = [e.clientX + b.scrollLeft, e.clientY + b.scrollTop]; } };
  addEventListener("pointermove", e => { if (pan) { const b = $("chartBox"); b.scrollLeft = pan[0] - e.clientX; b.scrollTop = pan[1] - e.clientY; } });
  addEventListener("pointerup", () => { pan = null; });
  chart.onkeydown = e => {
    if (sel) return; // 고른 영역은 아래에서 화살표로 옮긴다
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (m && !e.ctrlKey && !e.metaKey) { e.preventDefault(); cursor = cursor ? [clamp(cursor[0] + m[0], 0, D.w - 1), clamp(cursor[1] + m[1], 0, D.h - 1)] : [0, 0]; lite(); }
    else if (e.key === " " && cursor && tool !== "select") { e.preventDefault(); if (tool === "pick") pickAt(...cursor); else { stroke = { before: snap(), hit: false }; paint(...cursor); endStroke(); } }
  };
  addEventListener("keydown", e => {
    if (!D || document.querySelector("dialog[open]") || /^(text|number)$/.test(e.target.type)) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) { if (k === "z") { e.preventDefault(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); } else if (k === "y") { e.preventDefault(); travel(redo, undo); }
      else if (tab() === "knit" || drag || stroke) return;
      else if (k === "c" && sel) { e.preventDefault(); copySel(); } else if (k === "v" && clip) { e.preventDefault(); pasteClip(); }
      else if (k === "a") { e.preventDefault(); tool = "select"; float = null; sel = { x: 0, y: 0, w: D.w, h: D.h }; lite(); }
      return; }
    if (e.altKey) return;
    if (tab() === "knit") { if ((k === " " && e.target.tagName !== "BUTTON") || k === "arrowup") { e.preventDefault(); step(1); } else if (k === "arrowdown") { e.preventDefault(); step(-1); } return; }
    const mv = sel && !drag && { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k];
    if (mv) { e.preventDefault(); if (!float) lift(); return moveFloat(sel.x + mv[0], sel.y + mv[1]); }
    if ((k === "delete" || k === "backspace") && sel) { e.preventDefault(); return eraseSel(); }
    if (k === "escape" && sel) { sel = null; float = null; drag = null; return lite(); }
    if (k === "f" && sel) return fillSel();
    const t = { s: "select", b: "pen", i: "pick", h: "hand", m: "mirror", "+": "in", "=": "in", "-": "out" }[k];
    if (t) useTool(t); else if (/^[1-9]$/.test(k) && +k <= D.pal.length) { cur = +k - 1; lite(); }
  });

  // 실 색
  $("palette").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.c) { cur = +b.dataset.c; lite(); if (e.detail === 2) openColor(false); }
    else if (b.id === "dropColor") dropCur(); else openColor(b.className === "add");
  };
  // 색 창. 추가는 확인을 눌러야 들어가고, 바꾸기는 고르는 동안 도안과 편물에 바로 비친다.
  // pick: { add, before(바꾸기 전 도안), hex, named(이름을 직접 적었는지) }
  let pick = null;
  const nearest = hex => { const d = YARNS.map(q => Draw.distance(q.hex, hex)); return YARNS[d.indexOf(Math.min(...d))]; };
  // 같은 이름이 있으면 번호를 붙여, 뜨는 순서를 읽을 때 헷갈리지 않게 한다
  function numbered(name, used) { let n = 1, s = name; while (used.includes(s)) s = `${name} ${++n}`; return s; }
  function freeName(name) { const used = D.pal.filter((_, i) => pick.add || i !== cur).map(q => q.name); return numbered(name, used); }
  const autoNamed = s => { const t = s.replace(/ \d+$/, ""); return ["색", "새 색", "이름 없는 색"].includes(t) || [...YARNS, ...COMBOS.flatMap(c => c.pal), ...combos.flatMap(c => c.pal)].some(q => q.name === t); };
  // 지금 있는 색들과 가장 다른 견본 색
  function farYarn(pal) { const far = q => Math.min(...pal.map(p => Draw.distance(p.hex, q.hex))); return YARNS.reduce((a, b) => (far(b) > far(a) ? b : a)); }
  function openColor(add) {
    save();
    pick = { add, before: snap(), hex: "", named: !add && !autoNamed(D.pal[cur].name) };
    $("colorT").textContent = add ? "색 추가" : "색 바꾸기"; $("colorOk").textContent = add ? "추가" : "바꾸기";
    setPick(add ? farYarn(D.pal).hex : D.pal[cur].hex);
    if (!add) $("cname").value = D.pal[cur].name;
    const d = $("colorDlg"); d.returnValue = ""; d.showModal();
  }
  function setPick(hex, typing) {
    const first = !pick.hex; pick.hex = hex; $("hex").value = hex; if (!typing) $("hexText").value = hex;
    if (!pick.named) $("cname").value = freeName(nearest(hex).name);
    document.querySelectorAll("#swatches button").forEach(b => b.setAttribute("aria-pressed", b.dataset.hex === hex));
    if (!pick.add && !first) { D.pal[cur].hex = hex; draw(); }
  }
  function endColor(ok) {
    if (!pick) return;
    const { add, before, hex } = pick, name = $("cname").value.trim() || freeName(nearest(hex).name); pick = null;
    if (!add) {
      const old = before.pal[cur];
      if (!ok) D.pal[cur] = { ...old }; else if (old.hex !== hex || old.name !== name) { remember(before); D.pal[cur] = { hex, name }; changed(); }
    } else if (ok) {
      const i = D.pal.findIndex(q => q.hex === hex);
      if (i >= 0) { cur = i; toast(`이미 있는 색이라 그 색(${D.pal[i].name})을 골랐습니다.`); }
      else { remember(before); cur = D.pal.push({ hex, name }) - 1; changed(); }
    }
    add ? lite() : draw();
  }
  $("swatches").innerHTML = YARNS.map(q => `<button type="button" data-hex="${q.hex}" style="background:${q.hex}" aria-label="${q.name}" title="${q.name}"></button>`).join("");
  $("swatches").onclick = e => { const h = e.target.dataset.hex; if (h) setPick(h); };
  $("hex").oninput = () => setPick($("hex").value);
  $("hexText").oninput = () => { const m = $("hexText").value.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i); if (m) setPick("#" + (m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1]).toLowerCase(), true); };
  $("cname").oninput = () => { pick.named = $("cname").value.trim() !== ""; };
  $("colorNo").onclick = () => $("colorDlg").close();
  $("colorDlg").onclose = () => endColor($("colorDlg").returnValue === "ok");
  // 색을 지우면 그 칸은 같은 색이 또 있으면 그 색, 없으면 첫 번째 색이 된다
  function dropCur() {
    if (D.pal.length < 2) return;
    remember();
    const q = D.pal[cur], used = D.c.includes(cur), twin = D.pal.findIndex((p, i) => i !== cur && p.hex === q.hex);
    if (twin >= 0) D.c = D.c.map(v => (v === cur ? twin : v));
    D.c = Core.dropColor(D, cur).c; D.pal.splice(cur, 1); cur = Math.min(cur, D.pal.length - 1); changed(); draw();
    toast(`${q.name} 색을 지웠습니다.${used && twin < 0 ? ` 칠한 칸은 첫 번째 색(${D.pal[0].name})이 되었습니다.` : ""}`);
  }
  // 색 조합: 누르면 도안의 색을 앞에서부터 바꾸고, 도안에 색이 모자라면 더한다
  let combos = COMBOS, draft = [];
  function showCombos() {
    combos = getCombos();
    $("combos").innerHTML = combos.map((c, i) => `<div class="combo"><button data-n="${i}" title="${esc(c.name)}"><i>${c.pal.map(q => `<u style="background:${q.hex}"></u>`).join("")}</i><span>${esc(c.name)}</span></button><button class="x" data-x="${i}" aria-label="${esc(c.name)} 조합 삭제" title="삭제">×</button></div>`).join("") + '<button class="plus" id="comboAdd">+ 추가</button>';
  }
  $("combos").onclick = async e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "comboAdd") return openCombo();
    const c = combos[b.dataset.n ?? b.dataset.x];
    if (b.dataset.x) {
      if (!await ask("색 조합을 삭제할까요?", `“${c.name}” 조합이 목록에서 사라집니다. 도안의 색은 그대로입니다.`, "삭제")) return;
      const list = getCombos(), i = list.findIndex(o => sameCombo(o, c)); // 다른 탭에서 바꿨을 수 있어 다시 읽는다
      if (i >= 0) putCombos(list.filter((_, k) => k !== i));
      showCombos(); if (D) lite(); return;
    }
    if (c.pal.every((q, i) => D.pal[i]?.hex === q.hex && D.pal[i].name === q.name)) return;
    remember(); c.pal.forEach((q, i) => { D.pal[i] = { ...q }; }); changed(); draw();
  };
  function openCombo() {
    draft = D.pal.map(q => ({ ...q })); showChips();
    $("comboName").value = numbered("내 조합", combos.map(c => c.name));
    $("comboReset").hidden = COMBOS.every(c => combos.some(o => sameCombo(o, c)));
    const d = $("comboDlg"); d.returnValue = ""; d.showModal();
  }
  function showChips() {
    $("chips").innerHTML = draft.map((q, i) => `<div class="chip"><input type="color" data-i="${i}" value="${q.hex}" aria-label="${i + 1}번째 색"><button type="button" data-i="${i}" aria-label="${i + 1}번째 색 빼기"${draft.length < 2 ? " disabled" : ""}>빼기</button></div>`).join("") + (draft.length < Core.MAX_COLORS ? '<button type="button" class="plus" aria-label="색 더하기" title="색 더하기">+</button>' : "");
  }
  $("chips").oninput = e => { const q = draft[e.target.dataset.i]; q.hex = e.target.value; q.name = ""; };
  $("chips").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.className === "plus") draft.push({ hex: farYarn(draft).hex, name: "" }); else draft.splice(b.dataset.i, 1);
    showChips();
  };
  $("comboNo").onclick = () => $("comboDlg").close();
  $("comboReset").onclick = () => { const list = getCombos(); if (putCombos([...COMBOS.filter(c => !list.some(o => sameCombo(o, c))), ...list])) toast("기본 조합을 되살렸습니다."); $("comboDlg").close(); showCombos(); lite(); };
  $("comboDlg").onclose = () => {
    if ($("comboDlg").returnValue !== "ok" || !D) return;
    const list = getCombos(), pal = [];
    for (const q of draft) pal.push({ hex: q.hex, name: q.name || numbered(nearest(q.hex).name, [...pal, ...draft].map(p => p.name)) });
    const name = numbered($("comboName").value.trim() || "내 조합", list.map(c => c.name));
    if (!putCombos([...list, { name, pal }])) return;
    showCombos(); lite(); $("comboAdd").scrollIntoView({ block: "nearest" }); toast(`“${name}” 조합을 저장했습니다.`);
  };

  // 크기. 이어서 바꾸는 동안은 처음 그림에서 잘라 내므로, 줄였다가 다시 늘리면 그림이 돌아온다.
  // 되돌리기도 한 번이면 된다. 다른 것을 고치면 그때의 그림이 새 기준이 된다.
  let sizeBase = null;
  function setSize(k, v) {
    if (k !== "w" && k !== "h") return setD(k, v);
    if (v === D[k]) return;
    const base = sizeBase || { w: D.w, h: D.h, c: D.c.slice() };
    if (!sizeBase) remember();
    Object.assign(D, Core.resize(base, k === "w" ? v : D.w, k === "h" ? v : D.h)); sizeBase = base;
    fixUp(); changed(); draw();
  }
  const setD = (k, v) => { D[k] = v; changed(); draw(); };
  const syncSize = fields($("sizeFields"), ["w", "h", "gs", "gr", "flat"], () => D, setSize), syncRep = fields($("repFields"), ["craft", "rx", "ry"], () => D, setD);

  // 뜨기
  function step(n) { const v = clamp(Math.min(D.done, D.h * D.ry) + n, 0, D.h * D.ry); if (v !== D.done) { D.done = v; changed(); draw(); } }
  $("prevRow").onclick = () => step(-1);
  $("nextRow").onclick = async () => {
    if (D.done < D.h * D.ry) return step(1);
    if (await ask("처음부터 다시 뜰까요?", "뜬 단 기록이 1단으로 돌아갑니다. 도안은 그대로입니다.", "다시 뜨기")) step(-D.done);
  };

  // ---------- 도안과 편물의 너비 ----------
  // split: 도안이 차지하는 비율(0~1). 없으면 처음 크기. 모든 도안에서 함께 쓴다.
  const SPLIT_KEY = "yarncraft:split", SIDE = 300, MIN_L = 300, MIN_R = 230;
  let split = parseFloat(localStorage.getItem(SPLIT_KEY)) || null;
  function applySplit() {
    const s = $("design").style, room = innerWidth - SIDE;
    if (split === null) { s.removeProperty("--left"); s.removeProperty("--right"); }
    else { const v = clamp(split, MIN_L / room, 1 - MIN_R / room); s.setProperty("--left", v * 100 + "fr"); s.setProperty("--right", (1 - v) * 100 + "fr"); }
    $("split").setAttribute("aria-valuenow", Math.round((split ?? 1.15 / 2.15) * 100));
  }
  // 창을 줄여 좁게 보여 주더라도 정해 둔 비율은 남긴다
  function setSplit(v) {
    const room = innerWidth - SIDE; split = v === null ? null : clamp(v, MIN_L / room, 1 - MIN_R / room); applySplit();
    if (spent < 40) draw(); // 그리는 데 오래 걸리는 도안은 멈췄을 때 ResizeObserver가 다시 그린다
  }
  function keepSplit() { try { split === null ? localStorage.removeItem(SPLIT_KEY) : localStorage.setItem(SPLIT_KEY, split); } catch { /* 저장하지 못해도 지금 화면에는 적용된다 */ } }
  let grab = null; // 누른 곳과 경계의 거리
  const bar = $("split"), edge = () => bar.parentElement.getBoundingClientRect().left;
  bar.onpointerdown = e => { if (e.button) return; bar.setPointerCapture(e.pointerId); grab = { id: e.pointerId, off: e.clientX - edge(), x: e.clientX, moved: false }; bar.classList.add("on"); };
  bar.onpointermove = e => {
    if (!grab || grab.id !== e.pointerId || (!grab.moved && Math.abs(e.clientX - grab.x) < 3)) return;
    grab.moved = true; setSplit((e.clientX - grab.off) / (innerWidth - SIDE));
  };
  bar.onpointerup = bar.onpointercancel = bar.onlostpointercapture = () => { if (!grab) return; if (grab.moved) { keepSplit(); draw(); } grab = null; bar.classList.remove("on"); };
  bar.ondblclick = () => { setSplit(null); keepSplit(); draw(); };
  bar.onkeydown = e => {
    const n = { ArrowLeft: -.02, ArrowRight: .02 }[e.key]; if (!n) return;
    e.preventDefault(); e.stopPropagation(); setSplit(edge() / (innerWidth - SIDE) + n); keepSplit();
  };
  addEventListener("resize", applySplit);

  // ---------- 화면 갱신 ----------
  // draw: 모두 다시 그린다. lite: 바뀐 칸과 버튼, 표시만 고친다. 둘 다 한 프레임에 한 번이다.
  let raf = 0, full = false, area = null; // area: 편물에서 아직 고치지 않은 칸 범위
  const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!D) return; if (full) return render(); if (area && seen("fabricBox")) drawFabric(area); area = null; ui(); marks(); }); };
  const draw = () => { full = true; later(); }, lite = later;
  function patchCells(r) {
    if (geo) Draw.chart(chart, D, D.pal, { ...geo, only: r });
    area = area ? [Math.min(area[0], r[0]), Math.min(area[1], r[1]), Math.max(area[2], r[2]), Math.max(area[3], r[3])] : r;
  }
  // 도안 크기가 그대로일 때, old와 달라진 칸이 든 네모만 다시 그린다
  function repaint(old) {
    let x0 = D.w, y0 = D.h, x1 = -1, y1 = -1;
    for (let i = 0; i < old.length; i++) if (old[i] !== D.c[i]) { const x = i % D.w, y = (i - x) / D.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; }
    if (x1 >= 0) patchCells([x0, y0, x1, y1]);
    lite();
  }
  function marks() { if (geo && seen("chartBox")) Draw.marks($("chartHi"), D, { ...geo, cursor, sel }); drawHover(); }
  const ratio = () => D.gs / D.gr, seen = id => $(id).offsetParent !== null;

  // 칸 크기는 스크롤바와 상관없는 바깥 크기로만 정한다. 안쪽 크기로 정하면
  // 스크롤바가 생겼다 없어졌다 하면서 화면이 계속 흔들린다.
  const BAR = 16;
  const outer = id => { const r = $(id).getBoundingClientRect(); return [Math.floor(r.width), Math.floor(r.height)]; };
  let fab = null;
  function drawFabric(only) {
    const box = $("fabricBox"), [bw, bh] = outer("fabricBox"), r = ratio();
    if (!bw || !bh) return;
    // 무늬를 가로 rx번, 세로 ry번만 그려 칸 가운데에 놓는다. st: 코 하나의 너비
    // 휴대폰 폭의 그리기 화면에서는 칠하는 곳이 잘 보이게 두 개까지만 크게 보여 준다.
    const strip = !wide.matches && tab() === "draw", nx = strip ? Math.min(D.rx, 2) : D.rx, ny = strip ? 1 : D.ry;
    const cols = D.w * nx, rows = D.h * ny, unit = Draw.blockHeight(1, r, rows);
    let st = Math.min(bw / cols, 60), scroll = false;
    if (!strip) st = Math.min(st, bh / unit); // 고른 만큼 한눈에 들어오게
    if (!strip && nx * ny === 1 && st < 4) st = Math.min(4, (bw - BAR) / cols); // 아주 긴 도안은 스크롤해서 본다
    const W = Math.max(1, Math.floor(st * cols)); st = W / cols;
    const H = clamp(Math.floor(st * unit), 1, 12000);
    scroll = H > bh;
    box.style.overflowY = scroll ? "scroll" : "hidden";
    if (only && !(fab && fab.W === W && fab.H === H && fab.cols === cols)) only = null;
    Draw.setup($("fabric"), W, H);
    Draw.fabric($("fabric"), D, D.pal, { across: cols, ratio: r, ny, only });
    fab = { W, H, st, cols, base: H - Draw.BOTTOM * st * r };
    follow();
  }
  // 도안에서 가리킨 칸을 편물에도 표시한다
  let hover = null;
  function drawHover() {
    const cv = $("fabricHi"), p = hover || cursor;
    if (!fab) return;
    const { W, H, st } = fab, h = st * ratio(), d = Draw.setup(cv, W, H, 1), area = sel && visible(sel), g = cv.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    if (!p && !area) return;
    g.setTransform(d, 0, 0, d, 0, 0);
    const pw = Math.max(st, 6), ph = Math.max(h, 6), one = D.w * st < 24; // 무늬가 아주 작으면 첫 무늬에만 표시
    const boxes = area ? [area] : (tool === "select" ? [p[0]] : cells(p[0])).map(x => ({ x, y: p[1], w: 1, h: 1 }));
    for (const b of boxes) for (let x = b.x * st; x < W; x += one ? W : D.w * st) for (let y = fab.base - (b.y + b.h) * h; y > -b.h * h; y -= one ? H + h : D.h * h)
      for (const [c, l] of [["#fff", 3.5], ["#0b62b8", 1.5]]) { g.strokeStyle = c; g.lineWidth = l; const bw = Math.max(b.w * st, pw), bh = Math.max(b.h * h, ph); g.strokeRect(x + (b.w * st - bw) / 2, y + (b.h * h - bh) / 2, bw, bh); }
  }
  function setHover(p) {
    if (p && (p[0] < 0 || p[1] < 0 || p[0] >= D.w || p[1] >= D.h)) p = null;
    if (String(p) !== String(hover)) { hover = p; drawHover(); }
  }
  function drawChart() {
    const right = 28, bottom = Draw.NUMS;
    const [bw, bh] = outer("chartBox");
    let cw = (bw - BAR - 20 - right) / D.w;
    if (wide.matches) cw = Math.min(cw, (bh - BAR - 24 - bottom) / D.h / ratio());
    cw = clamp(clamp(cw, 11, 40) * zoom, 3, 80);
    const ch = cw * ratio(), d = Draw.setup(chart, D.w * cw + right, D.h * ch + bottom);
    geo = { d, cw, ch, right, bottom };
    Draw.chart(chart, D, D.pal, geo);
  }
  let spent = 0; // 마지막으로 모두 그리는 데 걸린 시간(ms)
  function render() {
    const t0 = performance.now(); full = false; area = null;
    if (seen("chartBox")) drawChart();
    if (seen("fabricBox")) drawFabric();
    ui(); marks(); spent = performance.now() - t0;
  }
  function ui() {
    const t = tab(); chart.classList.toggle("pan", tool === "hand"); if (!sel) chart.classList.remove("move");
    $("undo").disabled = !undo.length; $("redo").disabled = !redo.length;
    document.querySelectorAll("#tools button").forEach(b => { const k = b.dataset.tool; if (k === "mirror") b.setAttribute("aria-pressed", mirror); else if (TOOLS.findIndex(x => x[0] === k) < 4) b.setAttribute("aria-pressed", tool === k); });
    $("palette").innerHTML = D.pal.map((q, i) => `<button data-c="${i}" style="background:${q.hex}" aria-pressed="${i === cur}" aria-label="${esc(q.name)}" title="${esc(q.name)}"></button>`).join("") + (D.pal.length < Core.MAX_COLORS ? '<button class="add" aria-label="색 추가" title="색 추가">+</button>' : "") + `<button class="mod" aria-label="고른 색 바꾸기" title="고른 색 바꾸기 (색을 두 번 눌러도 됩니다)">${svg("pen")}</button><button class="mod" id="dropColor" aria-label="고른 색 지우기" title="고른 색 지우기"${D.pal.length < 2 ? " disabled" : ""}>${svg("trash")}</button>`;
    $("curName").textContent = D.pal[cur].name;
    syncRep();
    $("selBar").hidden = tool !== "select"; $("colorEdit").hidden = tool === "select"; $("selCopy").disabled = $("selFill").disabled = !sel; $("selPaste").disabled = !clip;
    document.querySelectorAll("#combos [data-n]").forEach(b => b.setAttribute("aria-pressed", combos[b.dataset.n].pal.every((q, i) => D.pal[i]?.hex === q.hex)));
    if (t === "knit") drawKnit(); else { syncSize(); $("flatNote").textContent = D.flat ? "평면뜨기: 앞뒤로 뒤집으며 뜹니다. 홀수 단은 오른쪽부터, 짝수 단은 왼쪽부터 읽습니다. 뜨기 화면과 인쇄에 적용됩니다." : "원통뜨기: 겉면만 보며 돌려 뜹니다. 모든 단을 오른쪽부터 읽습니다. 뜨기 화면과 인쇄에 적용됩니다."; const s = Core.size(D); $("oneSize").textContent = sizeText(D) + (D.rx * D.ry > 1 ? ` 반복한 전체는 ${s.st}코 × ${s.rows}단, 약 ${cm(s.cmW)} × ${cm(s.cmH)}cm입니다.` : ""); }
  }
  const times = n => (n > 1 ? ` 아래 순서를 ${n}번 반복하세요.` : "");
  function drawKnit() {
    const total = D.h * D.ry, end = D.done >= total, r = Math.min(D.done, total - 1), back = Core.isBack(D.flat, r), y = r % D.h;
    $("rowno").textContent = end ? "다 떴습니다" : `${r + 1}단`;
    $("rowof").textContent = end ? `전체 ${total}단` : `전체 ${total}단${D.ry > 1 ? `, ${Math.floor(r / D.h) + 1}번째 무늬의 ${y + 1}단` : ""}`;
    $("prog").style.width = Math.min(1, D.done / total) * 100 + "%";
    // 화면에 맞춰 칸 크기와 보여 줄 단 수를 정한다. 되도록 11단은 보이게 칸을 줄인다. 코가 너무 많아 칸이 10픽셀보다 작아질 때만 옆으로 스크롤한다.
    const box = $("rowBox"), [bw, bh] = outer("rowBox"), right = String(total).length * 8 + 12, bottom = Draw.NUMS;
    if (bw > 0 && bh > 0) {
      const fit = (bw - right) / D.w, wideRow = fit < 10, room = bh - bottom - (wideRow ? BAR : 0);
      const cw = Math.max(10, Math.min(wideRow ? 18 : fit, 34, Math.max(18, room / 11 / ratio()), room / 5 / ratio())), ch = Math.max(9, cw * ratio());
      const n = clamp(Math.floor(room / ch), 1, total), lo = clamp(r - Math.floor(n * .35), 0, total - n);
      const scroll = D.w * cw + right > bw;
      box.style.overflowX = scroll ? "scroll" : "hidden";
      const d = Draw.setup($("rowChart"), Math.floor(D.w * cw + right), Math.floor(n * ch + bottom));
      Draw.chart($("rowChart"), D, D.pal, { d, cw, ch, right, bottom, lo, hi: lo + n, total, row: end ? null : r });
      if (scroll) box.scrollLeft = back ? 0 : box.scrollWidth;
    }
    $("dir").textContent = end ? "수고하셨습니다." : (back ? "안면: 도안을 왼쪽에서 오른쪽으로 읽습니다." : "겉면: 도안을 오른쪽에서 왼쪽으로 읽습니다.") + times(D.rx);
    $("runs").innerHTML = end ? "" : Core.runs(D, y, back).map(x => { const q = D.pal[x.c]; return `<span style="background:${q.hex};color:${Draw.isLight(q.hex) ? "#1d2733" : "#fff"}">${esc(q.name)} ${x.n}코</span>`; }).join("");
    $("prevRow").disabled = D.done === 0; $("nextRow").textContent = end ? "처음부터 다시 뜨기" : "이 단 다 떴어요";
  }

  // ---------- 내보내기 ----------
  $("export").onclick = () => $("outDlg").showModal();
  function chartImage() {
    const cw = Math.min(32, 6000 / D.w, 6000 / D.h / ratio()), ch = cw * ratio(), cv = document.createElement("canvas");
    const d = Draw.setup(cv, D.w * cw + 32, D.h * ch + Draw.NUMS, 2);
    const g = cv.getContext("2d"); Draw.chart(cv, D, D.pal, { d, cw, ch, right: 32, bottom: Draw.NUMS });
    g.globalCompositeOperation = "destination-over"; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
    return cv;
  }
  function savePng(cv, name) { cv.toBlob(b => b ? (download(b, name), toast("그림을 저장했습니다.")) : toast("그림을 만들지 못했습니다."), "image/png"); }
  $("outChart").onclick = () => savePng(chartImage(), `${D.name} 도안.png`);
  $("outFabric").onclick = () => { // 화면에서 고른 반복 수 그대로
    const cv = document.createElement("canvas"), cols = D.w * D.rx, unit = Draw.blockHeight(1, ratio(), D.h * D.ry), st = Math.min(1600 / cols, 8000 / unit);
    Draw.setup(cv, st * cols, st * unit, 1); Draw.fabric(cv, D, D.pal, { across: cols, ratio: ratio(), ny: D.ry }); savePng(cv, `${D.name} 편물.png`);
  };
  function fillPrint() {
    const s = Core.size(D), total = D.flat && D.h % 2 && D.ry > 1; // 홀수 단 무늬를 평면으로 반복하면 겉면과 안면이 바뀐다
    const li = Array.from({ length: total ? D.h * 2 : D.h }, (_, r) => { const b = Core.isBack(D.flat, r); return `<li><b>${r + 1}단</b> ${D.flat ? (b ? "(안면) " : "(겉면) ") : ""}${Core.runs(D, r % D.h, b).map(x => `${esc(D.pal[x.c].name)} ${x.n}코`).join(", ")}</li>`; }).join("");
    $("print").innerHTML = `<div class="mark" aria-hidden="true">꿀컴퍼니</div><h1>${esc(D.name)}</h1><p>${D.w}코 × ${D.h}단 무늬, ${D.craft ? "코바늘 짧은뜨기" : "대바늘"}, ${D.flat ? "평면뜨기" : "원통뜨기"}. 게이지 10cm에 ${D.gs}코 ${D.gr}단.<br>가로 ${D.rx}번, 세로 ${D.ry}번 반복: ${s.st}코 ${s.rows}단, 약 ${cm(s.cmW)} × ${cm(s.cmH)}cm</p><img alt="도안"><div class="lg">${D.pal.map(q => `<span>${dot(q.hex)}${esc(q.name)}</span>`).join("")}</div>${$("outRows").checked ? `<h2>단마다 뜨는 순서</h2><p>${D.flat ? "겉면은 도안의 오른쪽부터, 안면은 왼쪽부터 읽은 순서입니다." : "도안의 오른쪽부터 읽은 순서입니다."}${D.rx > 1 ? ` 한 단에서 ${D.rx}번 반복합니다.` : ""}</p><ol>${li}</ol>` : ""}`;
    const img = $("print").querySelector("img"); img.src = chartImage().toDataURL();
    return img.decode();
  }
  $("outPrint").onclick = async () => { const t = document.title; await fillPrint(); document.title = D.name; print(); document.title = t; };

  // ---------- 시작 ----------
  document.querySelectorAll("[data-i]").forEach(e => { e.innerHTML = svg(e.dataset.i); });
  let rz; const ro = new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if (D) draw(); }, 80); });
  addEventListener("resize", () => { if (!D && !$("photo").hidden) { clearTimeout(photoT); photoT = setTimeout(photo, 80); } });
  for (const id of ["chartBox", "fabricBox", "rowBox"]) ro.observe($(id));
  applySplit(); route();
})();
