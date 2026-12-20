import './style.css';
import { PROJECTS, type Project } from './projects';
import { BLOCKS, LAYERS, type BlockId, type LayerId } from './blocks';
import { autoSpin, matches, nodeAngles, ringRadius, ringYears, stackGroups, type Status } from './orbit';

/* ---------- theme colours from CSS tokens ---------- */
const css = getComputedStyle(document.documentElement);
// a canvas normalises any CSS colour to #rrggbb; an unset token gives '' so the caller can retry
const probe = document.createElement('canvas').getContext('2d')!;
const rgb = (n: string) => {
  const v = css.getPropertyValue(n).trim();
  if (!v) return '';
  probe.fillStyle = '#000'; probe.fillStyle = v;
  const h = String(probe.fillStyle).replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
};
const C = { amber: '', cyan: '', fg: '', ink: '', dim: '' };
// in dev the stylesheet can arrive after this script runs (e.g. on a phone over the network), so retry each frame until the tokens resolve
const readColours = () => { (Object.keys(C) as (keyof typeof C)[]).forEach(k => { C[k] = rgb('--' + k); }); return Object.values(C).every(Boolean); };
let coloursOk = readColours();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;

/* ---------- seeded random so the star field looks the same on every visit ---------- */
function mulberry32(a: number) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const R = mulberry32(20261025);
const STARS = Array.from({ length: 80 }, () => ({ x: R(), y: R(), a: R() * .25, ph: R() * TAU }));

/* ---------- orbits: one ring per year, each project a node on its year's ring ---------- */
const YEARS = ringYears(PROJECTS), BASE = nodeAngles(PROJECTS, YEARS);
const RING = PROJECTS.map(p => YEARS.indexOf(p.year));
const filled = new Set(RING);
const speed = (k: number) => .11 * .65 ** k;               // rad/s; outer rings drift slower
const phase = YEARS.map(() => 0), ang = BASE.slice();      // per-ring drift, and each node's current angle

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const BCOL = Object.fromEntries(BLOCKS.map(b => [b.id, b.col])) as Record<BlockId, string>;
const usedBlocks = (p: Project) => BLOCKS.filter(b => p.blocks.includes(b.id));
// app icons, loaded once for the canvas
const ICONS = PROJECTS.map(p => { if (!p.icon) return null; const im = new Image(); im.src = p.icon; return im; });

/* ---------- state ---------- */
const cv = $<HTMLCanvasElement>('c'), g = cv.getContext('2d')!, panel = $('panel'), hud = document.querySelector<HTMLElement>('.ck-hud')!;
let W = 0, H = 0, dpr = 1, wide = true;
// on phones the DAEWON core is large next to the tiny map, so the rings start further out to clear it
const rad = (k: number) => ringRadius(k, wide ? .78 : 1.5);
let TILT = .5; // camera looks down on the rings; steeper on phones to use the tall screen
let rotY = .7, rotX = TILT, velY = 0, velX = 0, targetY: number | null = null, zoom = 1, sel = -1, hover = -1;
let layerSel: LayerId | null = null, blockSel: BlockId | null = null, statusSel: Status | null = null; // list filters; they dim the map too
const view = { cx: 0, cy: 0, scale: 100, ready: false }, target = { cx: 0, cy: 0, scale: 100 };
const n = PROJECTS.length, NX = new Float32Array(n), NY = new Float32Array(n), NZ = new Float32Array(n), NF = new Float32Array(n);
const ripples: { x: number; y: number; t0: number }[] = [];
const AUTO = reduceMotion ? 0 : .0012, CAM = 7;

function layout() {
  const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2);
  // resizing a canvas wipes it; the panel's open/close animation re-runs layout every frame, so only resize on a real change
  if (w !== W || h !== H || d !== dpr) { W = w; H = h; dpr = d; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); }
  wide = W >= 760;
  const t0 = TILT; TILT = wide ? .5 : .8; rotX += TILT - t0;
  // fit the outermost ring into the free area: below the header, beside (or above) the panel.
  // Near side of the ring is enlarged by perspective, and labels stick out to the right.
  const R_OUT = rad(YEARS.length - 1), top = hud.getBoundingClientRect().bottom + 8, span = R_OUT * 2 * 1.12, depth = R_OUT * 2 * Math.sin(TILT) * 1.2 + .6;
  if (wide) {
    const aw = W - panel.offsetWidth - 28, avail = H - top - 44;
    Object.assign(target, { cx: aw / 2, cy: top + avail / 2, scale: Math.max(50, Math.min(aw * .92 / span, avail / depth)) });
  } else {
    const avail = H - panel.offsetHeight - top - 10;
    Object.assign(target, { cx: W / 2, cy: top + avail * .45, scale: Math.max(32, Math.min(W * .92 / span, avail / depth)) });
  }
  if (!view.ready) { Object.assign(view, target); view.ready = true; }
}
addEventListener('resize', layout);
const ro = new ResizeObserver(layout); ro.observe(panel); ro.observe(hud);
document.fonts?.ready.then(layout);

/* ---------- panel UI: a list view and a detail view, never both ---------- */
const el = (tag: string, cls: string, text?: string) => {
  const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e;
};
const SVGNS = 'http://www.w3.org/2000/svg';
/** Segmented ring as SVG: one arc per block in fixed order, small gaps between them; white centre unless `centre` is false. */
function ringSvg(blocks: { col: string }[], size: number, live: boolean, centre = true) {
  const svg = document.createElementNS(SVGNS, 'svg'), c = size / 2, r = size * .36, w = size * .14;
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  const seg = TAU / Math.max(1, blocks.length), gap = blocks.length > 1 ? .16 : 0;
  const pt = (a: number) => `${c + r * Math.cos(a)} ${c + r * Math.sin(a)}`;
  if (!blocks.length) blocks = [{ col: 'color-mix(in srgb,var(--fg) 35%,transparent)' }];
  blocks.forEach((b, k) => {
    const a0 = -Math.PI / 2 + k * seg + gap / 2, a1 = a0 + seg - gap - (blocks.length === 1 ? .0001 : 0);
    const path = document.createElementNS(SVGNS, 'path');
    path.setAttribute('d', `M${pt(a0)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(a1)}`);
    Object.entries({ 'stroke-width': w, fill: 'none', opacity: live ? 1 : .7 }).forEach(([k2, v]) => path.setAttribute(k2, String(v)));
    path.style.stroke = b.col; // a style, not an attribute, so CSS tokens work
    svg.appendChild(path);
  });
  if (centre) {
    const ci = document.createElementNS(SVGNS, 'circle');
    Object.entries({ cx: c, cy: c, r: r * .45, 'fill-opacity': live ? 1 : .75 }).forEach(([k2, v]) => ci.setAttribute(k2, String(v)));
    ci.style.fill = 'var(--fg)';
    svg.appendChild(ci);
  }
  return svg;
}
/** The project's node as a small picture: app icon, library box, or a lab's block ring. */
function thumb(p: Project, big = false): Element {
  const cls = 'ck-node' + (big ? ' ck-big' : '');
  if (p.kind === 'app' && p.icon) { const im = el('img', cls) as HTMLImageElement; im.src = p.icon; im.alt = ''; return im; }
  if (p.kind === 'library') return el('span', cls + ' ck-lib', '{ }');
  const s = ringSvg(usedBlocks(p), big ? 76 : 44, p.status === 'live'); s.setAttribute('class', cls); return s;
}
const KIND_LABEL = { lab: 'System design lab', app: 'Mobile app', library: 'Open-source library' } as const;
const subline = (p: Project) => p.kind === 'lab' ? usedBlocks(p).map(b => b.name).join(' · ') : KIND_LABEL[p.kind] + (p.stats ? ' · ' + p.stats[0] : '');
const PILL = { live: 'LIVE', archived: 'ARCHIVED', draft: 'DRAFT' } as const;
const pill = (p: Project) => { const e = el('span', 'ck-pill ck-' + p.status, PILL[p.status]); if (p.status === 'archived') e.title = 'Still available, no longer maintained'; return e; };

$('mark').append(...ringSvg(BLOCKS.slice(), 60, true, false).childNodes);
$('mark').insertAdjacentHTML('beforeend', `<circle cx="30" cy="30" r="13" style="fill:var(--amber)"/><text x="30" y="34.5" text-anchor="middle" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="12" style="fill:var(--ink)">DK</text>`);

const listEl = $('list'), vList = $('vList'), vDetail = $('vDetail');
$('cnt').textContent = String(PROJECTS.length);
// phones: the sheet starts collapsed (title + a row of icons); tap it to expand, tap outside to collapse
const lTog = $<HTMLButtonElement>('lTog');
function expand(on: boolean) {
  if (panel.classList.contains('ck-exp') === on) return;
  panel.classList.toggle('ck-exp', on); lTog.setAttribute('aria-expanded', String(on));
  lTog.setAttribute('aria-label', on ? 'Collapse project list' : 'Show all projects and filters');
  if (!on) panel.scrollTop = 0;
}
lTog.onclick = e => { e.stopPropagation(); expand(!panel.classList.contains('ck-exp')); };
vList.addEventListener('click', () => { if (!wide) expand(true); });
addEventListener('pointerdown', e => { if (!wide && !panel.contains(e.target as Node)) expand(false); });
// newest first in the list, grouped by year
const ORDER = PROJECTS.map((_, i) => i).sort((a, b) => PROJECTS[b].year - PROJECTS[a].year || a - b);
// layer chips toggle: Mobile, Frontend or Backend, or none for everything
const layerBtns = LAYERS.map(ly => {
  const b = el('button', '') as HTMLButtonElement;
  b.append(ly.name, el('em', '', String(PROJECTS.filter(p => p.layers.includes(ly.id)).length)));
  b.onclick = () => { layerSel = layerSel === ly.id ? null : ly.id; renderList(); };
  $('layers').appendChild(b); return b;
});
// status chips toggle: Live or Archived, or neither for everything
const STATUSES = (['live', 'archived', 'draft'] as const).filter(st => PROJECTS.some(p => p.status === st));
const statusBtns = STATUSES.map(st => {
  const b = el('button', 'ck-st-' + st) as HTMLButtonElement;
  b.append(el('i', ''), PILL[st][0] + PILL[st].slice(1).toLowerCase(), el('em', '', String(PROJECTS.filter(p => p.status === st).length)));
  if (st === 'archived') b.title = 'Still available, no longer maintained';
  b.onclick = () => { statusSel = statusSel === st ? null : st; renderList(); };
  $('status').appendChild(b); return b;
});
// only blocks some project uses get a filter chip
const FBLOCKS = BLOCKS.filter(bk => PROJECTS.some(p => p.blocks.includes(bk.id)));
const blockBtns = FBLOCKS.map(bk => {
  const b = el('button', '') as HTMLButtonElement, dot = el('i', '');
  dot.style.background = bk.col; b.title = bk.eg;
  b.append(dot, bk.name, el('em', '', String(PROJECTS.filter(p => p.blocks.includes(bk.id)).length)));
  b.onclick = () => { blockSel = blockSel === bk.id ? null : bk.id; renderList(); };
  $('filt').appendChild(b); return b;
});
const shown = (i: number) => matches(PROJECTS[i], layerSel, blockSel, statusSel);
function renderList() {
  layerBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(LAYERS[k].id === layerSel)));
  $('layers').classList.toggle('ck-any', layerSel !== null);
  blockBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(FBLOCKS[k].id === blockSel)));
  statusBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(STATUSES[k] === statusSel)));
  $('filt').classList.toggle('ck-any', blockSel !== null);
  $('status').classList.toggle('ck-any', statusSel !== null);
  listEl.innerHTML = '';
  const vis = ORDER.filter(shown);
  if (!vis.length) { listEl.appendChild(el('p', 'ck-empty', 'No projects match. Clear a filter to see more.')); return; }
  [...new Set(vis.map(i => PROJECTS[i].year))].forEach(y => {
    const here = vis.filter(i => PROJECTS[i].year === y);
    listEl.appendChild(el('div', 'ck-yr', y + ' · ' + here.length));
    here.forEach(i => {
      const p = PROJECTS[i], row = el('button', 'ck-row') as HTMLButtonElement, txt = el('span', '');
      txt.append(el('span', 'ck-name', p.name), el('span', 'ck-sub2', subline(p)));
      row.append(thumb(p), txt, pill(p));
      row.onclick = () => select(i);
      row.onmouseenter = () => { hover = i; }; row.onmouseleave = () => { hover = -1; };
      listEl.appendChild(row);
    });
  });
}
function link(cls: string, text: string, href: string) {
  const a = el('a', cls, text) as HTMLAnchorElement; a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a;
}
function renderDetail(i: number) {
  const p = PROJECTS[i], body = $('dBody'), pos = ORDER.indexOf(i);
  $('dPos').textContent = (pos + 1) + ' / ' + ORDER.length;
  body.innerHTML = '';
  const head = el('div', 'ck-dh'), ht = el('div', ''), meta = el('div', 'ck-dmeta');
  meta.append(pill(p), KIND_LABEL[p.kind] + ' · ' + p.year + (p.status === 'archived' ? ' · still available, no longer maintained' : ''));
  ht.append(el('h3', '', p.name), meta); head.append(thumb(p, true), ht); body.appendChild(head);
  const sec = (label?: string) => { const s2 = el('div', 'ck-ds'); if (label) s2.appendChild(el('div', 'ck-lbl', label)); body.appendChild(s2); return s2; };
  sec().appendChild(el('p', '', p.desc));
  if (p.stats?.length) { const ul = el('ul', 'ck-stats'); p.stats.forEach(t => ul.appendChild(el('li', '', t))); sec().appendChild(ul); }
  const groups = stackGroups(p.stack);
  if (groups.length) {
    const s2 = sec("How it's built");
    groups.forEach(gr => {
      const row = el('div', 'ck-blk'), bn = el('div', 'ck-bn'), tools = el('div', '');
      const b = gr.block ? BLOCKS.find(x => x.id === gr.block)! : null;
      if (b) { const d = el('i', ''); d.style.background = b.col; bn.append(d, b.name); }
      else bn.append(groups.length === 1 ? 'Stack' : 'Also');
      gr.items.forEach(t => { const tl = el('div', 'ck-tool'); tl.append(el('b', '', t.name), el('span', '', t.role)); tools.appendChild(tl); });
      row.append(bn, tools); s2.appendChild(row);
    });
  }
  if (p.tags.length) { const tr = el('div', 'ck-tagrow'); p.tags.forEach(t => tr.appendChild(el('span', 'ck-tag', '#' + t))); sec('Ideas').appendChild(tr); }
  const acts = el('div', 'ck-acts'); let first = true;
  const add = (text: string, href?: string) => { if (!href) return; acts.appendChild(link(first ? 'ck-cta' : 'ck-sec2', text, href)); first = false; };
  add('Open live app ↗', p.url); add('App Store ↗', p.ios); add('Google Play ↗', p.android); add('NuGet ↗', p.nuget); add('Source ↗', p.repo);
  if (acts.childNodes.length) body.appendChild(acts);
}
// each project has a shareable link: daewonkim.ca/#chatgpt-lab
const slug = (p: Project) => p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function select(i: number) {
  sel = i;
  history.replaceState(null, '', i >= 0 ? '#' + slug(PROJECTS[i]) : location.pathname + location.search);
  vList.hidden = i >= 0; vDetail.hidden = i < 0;
  if (i < 0) { panel.classList.remove('ck-open'); panel.scrollTop = 0; return; }
  renderDetail(i); panel.classList.add('ck-open'); panel.scrollTop = 0;
  targetY = ang[i] - Math.PI / 2; velY = velX = 0; // turn the node to the front of its ring
}
const step = (d: number) => select(ORDER[(ORDER.indexOf(sel) + d + ORDER.length) % ORDER.length]);
$('dBack').onclick = () => { const was = sel; select(-1); expand(true); document.querySelectorAll<HTMLElement>('.ck-row')[ORDER.filter(shown).indexOf(was)]?.focus(); };
$('dPrev').onclick = () => step(-1); $('dNext').onclick = () => step(1);
renderList();
ORDER.forEach(i => {
  const p = PROJECTS[i], b = el('button', 'ck-pk') as HTMLButtonElement;
  b.setAttribute('aria-label', p.name); b.title = p.name; b.append(thumb(p));
  b.onclick = e => { e.stopPropagation(); select(i); };
  $('peek').appendChild(b);
});
const fromHash = () => { const i = PROJECTS.findIndex(p => '#' + slug(p) === location.hash); if (i >= 0 && i !== sel) select(i); };
addEventListener('hashchange', fromHash);

/* ---------- input: drag with inertia, pinch and wheel zoom, tap ---------- */
const ptrs = new Map<number, { x: number; y: number }>();
let moved = 0, pinch: { d: number; z: number } | null = null;
// clampX bounds the tilt: from almost edge-on to nearly top-down
const clampX = (v: number) => Math.max(.08, Math.min(1.25, v)), clampZ = (v: number) => Math.max(.6, Math.min(2.2, v));
const labelBox: ({ x: number; y: number; w: number; h: number } | null)[] = PROJECTS.map(() => null);
function hit(x: number, y: number) {
  for (let i = labelBox.length - 1; i >= 0; i--) {
    const b = labelBox[i];
    if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return i;
  }
  let best = -1, bd = 40;
  for (let i = 0; i < n; i++) { const d = Math.hypot(NX[i] - x, NY[i] - y) - NZ[i] * 4; if (d < bd) { bd = d; best = i; } } // nearer nodes win ties
  return best;
}
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) { moved = 0; velY = velX = 0; targetY = null; cv.classList.add('ck-grabbing'); }
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zoom }; moved = 99; }
});
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if (!p) { hover = hit(e.clientX, e.clientY); cv.classList.toggle('ck-hit', hover >= 0); return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size >= 2 && pinch) { const [a, b] = [...ptrs.values()]; zoom = clampZ(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d); return; }
  moved += Math.abs(dx) + Math.abs(dy);
  rotY += dx * .008; rotX = clampX(rotX + dy * .006); velY = dx * .008; velX = dy * .006;
});
function release(e: PointerEvent) {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (ptrs.size === 0) {
    cv.classList.remove('ck-grabbing');
    if (moved < 8 && e.type === 'pointerup') {
      const h = hit(e.clientX, e.clientY);
      // a node opens its project; empty map closes the open one, back to the compact list
      if (h >= 0) select(h); else { if (sel >= 0) select(-1); ripples.push({ x: e.clientX, y: e.clientY, t0: performance.now() }); }
      velY = velX = 0;
    }
  }
}
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
cv.addEventListener('pointerleave', () => { if (!ptrs.size) hover = -1; });
cv.addEventListener('wheel', e => { e.preventDefault(); zoom = clampZ(zoom * Math.exp(-e.deltaY * .0012)); }, { passive: false });
cv.addEventListener('keydown', e => {
  const k = e.key;
  if (k === 'ArrowLeft') { rotY -= .15; targetY = null; } else if (k === 'ArrowRight') { rotY += .15; targetY = null; }
  else if (k === 'ArrowUp') rotX = clampX(rotX - .1); else if (k === 'ArrowDown') rotX = clampX(rotX + .1);
  else if (k === '+' || k === '=') zoom = clampZ(zoom * 1.1); else if (k === '-') zoom = clampZ(zoom / 1.1);
  else return;
  e.preventDefault();
});
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (sel >= 0) select(-1); else if (!wide && panel.classList.contains('ck-exp')) expand(false); else if (layerSel || blockSel || statusSel) { layerSel = null; blockSel = null; statusSel = null; renderList(); }
});

/* ---------- render loop ---------- */
const LH = 34; // label height
let coreBox: { x: number; y: number; w: number; h: number } | null = null; // labels keep clear of the core
function label(i: number, text: string, x: number, y: number, on: boolean) {
  g.font = '500 16px "IBM Plex Mono",ui-monospace,monospace';
  const w = g.measureText(text).width + 24, maxX = (wide ? W - panel.offsetWidth - 28 : W) - w - 8;
  const lx = Math.max(8, Math.min(x, maxX)), ly = Math.max(8, y);
  // skip a label that would cover one already placed; the node still shows, and hover names it
  if (!on && [...labelBox, coreBox].some(b => b && lx < b.x + b.w + 4 && lx + w + 4 > b.x && ly < b.y + b.h + 4 && ly + LH + 4 > b.y)) return;
  g.fillStyle = `rgba(${C.ink},.92)`; g.fillRect(lx, ly, w, LH);
  g.strokeStyle = on ? `rgb(${C.amber})` : `rgba(${C.fg},.3)`; g.lineWidth = 1; g.strokeRect(lx + .5, ly + .5, w - 1, LH - 1);
  g.fillStyle = `rgb(${C.fg})`; g.fillText(text, lx + 12, ly + 22);
  labelBox[i] = { x: lx, y: ly, w, h: LH };
}
let last = performance.now();
function frame(now: number) {
  if (!coloursOk) coloursOk = readColours();
  const t = now / 1000, dt = Math.min(.1, (now - last) / 1000); last = now;
  for (const k of ['cx', 'cy', 'scale'] as const) view[k] += (target[k] - view[k]) * .12;
  if (targetY !== null) {
    const d = Math.atan2(Math.sin(targetY - rotY), Math.cos(targetY - rotY));
    rotY += d * .08; rotX += (TILT - rotX) * .06; if (Math.abs(d) < .002) targetY = null;
  } else if (!ptrs.size) {
    rotY += velY; rotX = clampX(rotX + velX); velY *= .94; velX *= .88;
    if (Math.abs(velY) < .0005) rotY += autoSpin(AUTO, sel, hover);
  }
  // nodes drift along their rings; everything holds still while a project is open
  if (!reduceMotion && sel < 0) YEARS.forEach((_, k) => { phase[k] += speed(k) * dt; });
  PROJECTS.forEach((_, i) => { ang[i] = BASE[i] + phase[RING[i]]; });

  /* projection: rotate Y, rotate X (tilt), then perspective; larger z is nearer the viewer */
  const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX), S = view.scale * zoom;
  const proj = (px: number, py: number, pz: number) => {
    const x = px * cy + pz * sy, z = -px * sy + pz * cy, y2 = py * cx - z * sx, z2 = py * sx + z * cx, f = S * CAM / (CAM - z2);
    return { x: view.cx + x * f, y: view.cy - y2 * f, z: z2, f: f / S };
  };
  const bob = (i: number) => reduceMotion ? 0 : Math.sin(t * 1.2 + i) * .03;
  PROJECTS.forEach((_, i) => {
    const r = rad(RING[i]), q = proj(Math.cos(ang[i]) * r, bob(i), Math.sin(ang[i]) * r);
    NX[i] = q.x; NY[i] = q.y; NZ[i] = q.z; NF[i] = q.f;
  });
  const ns = Math.min(1.2, S / 140 + .15);

  g.clearRect(0, 0, W, H);

  /* faint star field in screen space */
  for (const s of STARS) {
    g.fillStyle = `rgba(${C.fg},${s.a * (reduceMotion ? 1 : .75 + .25 * Math.sin(t * .8 + s.ph))})`;
    g.fillRect(s.x * W, s.y * H, 1.3, 1.3);
  }

  /* rings, one per year; the last is the empty "next" ring */
  YEARS.forEach((y, k) => {
    const r = rad(k), has = filled.has(k);
    g.beginPath();
    for (let a = 0; a <= 96; a++) { const q = proj(Math.cos(a / 96 * TAU) * r, 0, Math.sin(a / 96 * TAU) * r); a ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }
    g.strokeStyle = `rgba(${C.fg},${has ? .16 : .07})`; g.lineWidth = 1; g.setLineDash(has ? [] : [3, 6]); g.stroke(); g.setLineDash([]);
    const q = proj(Math.cos(Math.PI / 2 + rotY) * r, 0, Math.sin(Math.PI / 2 + rotY) * r); // front-centre of the ring, whatever the rotation
    g.font = '500 12px "IBM Plex Mono",ui-monospace,monospace';
    g.fillStyle = `rgba(${C.fg},${has ? .55 : .3})`; g.textAlign = 'center'; g.fillText(y + (k === YEARS.length - 1 ? ' · next' : ''), q.x, q.y + 16); g.textAlign = 'left';
  });

  /* nodes behind the core, then the core, then nodes in front */
  const core = proj(0, 0, 0), cr = Math.max(28, S * .3) * (reduceMotion ? 1 : 1 + Math.sin(t * 2) * .05); // big enough to read the name
  const order = PROJECTS.map((_, i) => i).sort((a, b) => NZ[a] - NZ[b]);
  labelBox.fill(null);
  coreBox = { x: core.x - cr, y: core.y - cr, w: cr * 2, h: cr * 2 };
  const names: { i: number; x: number; y: number; on: boolean }[] = [];
  const drawNode = (i: number) => {
    const p = PROJECTS[i], live = p.status === 'live', front = NZ[i] > -.2;
    const inFilter = shown(i), on = i === sel || i === hover;
    const hidden = NZ[i] < 0 && Math.hypot(NX[i] - core.x, NY[i] - core.y) < cr * 1.2;
    const base = (hidden ? .3 : 1) * (inFilter ? 1 : .18) * (sel >= 0 && !on ? .45 : 1) * (p.status === 'archived' && !on ? .7 : 1); // archived recede a little
    const x = NX[i], y = NY[i], Rr = (on ? 19 : 15) * NF[i] * ns;
    g.globalAlpha = base;
    // soft glow, brighter for live projects
    const gl = g.createRadialGradient(x, y, 0, x, y, Rr * 3);
    gl.addColorStop(0, `rgba(${C.fg},${live ? .2 : .08})`); gl.addColorStop(1, `rgba(${C.fg},0)`);
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, Rr * 3, 0, TAU); g.fill();
    if (p.kind === 'lab') {
      const used = usedBlocks(p), seg = TAU / Math.max(1, used.length), gap = used.length > 1 ? .16 : 0;
      g.lineWidth = Rr * .42;
      used.forEach((b, k) => {
        const a0 = -Math.PI / 2 + k * seg + gap / 2;
        g.globalAlpha = base * (blockSel && b.id !== blockSel ? .25 : live ? 1 : .7);
        g.strokeStyle = BCOL[b.id]; g.beginPath(); g.arc(x, y, Rr, a0, a0 + seg - gap); g.stroke();
      });
      g.globalAlpha = base; g.fillStyle = `rgba(${C.fg},${live ? 1 : .75})`; g.beginPath(); g.arc(x, y, Rr * .45, 0, TAU); g.fill();
    } else {
      // apps and libraries are rounded squares, like an app icon
      const s2 = Rr * 2.1, r2 = s2 * .22, im = ICONS[i];
      g.save(); g.beginPath(); g.roundRect(x - s2 / 2, y - s2 / 2, s2, s2, r2);
      if (im?.complete && im.naturalWidth) { g.clip(); g.drawImage(im, x - s2 / 2, y - s2 / 2, s2, s2); }
      else {
        g.fillStyle = `rgb(${C.ink})`; g.fill(); g.strokeStyle = `rgb(${C.fg})`; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = `rgb(${C.fg})`; g.font = `500 ${Math.max(9, s2 * .38) | 0}px "IBM Plex Mono",monospace`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('{ }', x, y + 1); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      }
      g.restore();
      if (blockSel && p.blocks.includes(blockSel)) { // a matching app gets a ring in the block's colour
        g.strokeStyle = BCOL[blockSel]; g.lineWidth = 2; g.beginPath(); g.roundRect(x - s2 / 2 - 4, y - s2 / 2 - 4, s2 + 8, s2 + 8, r2 + 3); g.stroke();
      }
    }
    if (on) { // selection halo
      g.globalAlpha = base; g.strokeStyle = `rgba(${C.fg},.7)`; g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, Rr * 1.65, 0, TAU); g.stroke();
    }
    if (on || (inFilter && !hidden && sel < 0 && (wide || front || n <= 4))) names.push({ i, x: x + Rr * 1.3, y: y - Rr * 1.3 - LH, on });
    g.globalAlpha = 1;
  };
  order.filter(i => NZ[i] < 0).forEach(drawNode);
  let gr = g.createRadialGradient(core.x, core.y, 0, core.x, core.y, cr * 3);
  gr.addColorStop(0, `rgba(${C.amber},.35)`); gr.addColorStop(1, `rgba(${C.amber},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(core.x, core.y, cr * 3, 0, TAU); g.fill();
  gr = g.createRadialGradient(core.x - cr * .3, core.y - cr * .3, 0, core.x, core.y, cr);
  gr.addColorStop(0, '#fff4d6'); gr.addColorStop(.5, `rgba(${C.amber},.9)`); gr.addColorStop(1, `rgba(${C.amber},.15)`);
  g.fillStyle = gr; g.beginPath(); g.arc(core.x, core.y, cr, 0, TAU); g.fill();
  // the name in the core, sized to fit the circle
  g.font = `800 100px "Bricolage Grotesque",sans-serif`;
  const fs = Math.max(9, Math.min(cr * .5, 100 * cr * 1.62 / g.measureText('DAEWON').width));
  g.font = `800 ${fs.toFixed(1)}px "Bricolage Grotesque",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = `rgba(${C.ink},.88)`; g.fillText('DAEWON', core.x, core.y + 1); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  order.filter(i => NZ[i] >= 0).forEach(drawNode);
  // names on top of everything: the open or hovered project first, then live ones, then nearest first
  const live = (i: number) => PROJECTS[i].status === 'live';
  names.sort((a, b) => +b.on - +a.on || +live(b.i) - +live(a.i) || NZ[b.i] - NZ[a.i]).forEach(l => label(l.i, PROJECTS[l.i].name, l.x, l.y, l.on));

  /* tap ripples */
  for (let k = ripples.length - 1; k >= 0; k--) {
    const age = Math.max(0, (now - ripples[k].t0) / 1000);
    if (age > 1.6) { ripples.splice(k, 1); continue; }
    g.strokeStyle = `rgba(${C.amber},${.5 * (1 - age / 1.6)})`; g.lineWidth = 1.5;
    g.beginPath(); g.arc(ripples[k].x, ripples[k].y, age * 520, 0, TAU); g.stroke();
  }

  /* keywords orbit the selected project (wide screens only: on phones they crowd its label) */
  if (sel >= 0 && wide && NZ[sel] > -.3) {
    const tg = PROJECTS[sel].tags;
    g.font = '400 13px "IBM Plex Mono",ui-monospace,monospace';
    tg.forEach((w, k) => {
      const a = k / tg.length * TAU + (reduceMotion ? 0 : t * .12), rr = (80 + (k % 2) * 30) * NF[sel] * Math.min(1, S / 120);
      const x = NX[sel] + Math.cos(a) * rr * 1.5, y = NY[sel] + Math.sin(a) * rr;
      g.strokeStyle = `rgba(${C.cyan},.2)`; g.lineWidth = .7; g.beginPath(); g.moveTo(NX[sel], NY[sel]); g.lineTo(x, y); g.stroke();
      g.fillStyle = `rgb(${C.dim})`; g.fillText('#' + w, x + 3, y);
    });
  }
  requestAnimationFrame(frame);
}
layout();
fromHash();
requestAnimationFrame(frame);
