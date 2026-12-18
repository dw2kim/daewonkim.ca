import './style.css';
import { PROJECTS } from './projects';
import { nodeAngles, ringRadius, ringYears, sharedPairs } from './orbit';

/* ---------- theme colours from CSS tokens ---------- */
const css = getComputedStyle(document.documentElement);
const rgb = (n: string) => {
  const h = css.getPropertyValue(n).trim().replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
};
const C = { amber: rgb('--amber'), cyan: rgb('--cyan'), fg: rgb('--fg'), ink: rgb('--ink'), dim: rgb('--dim') };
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
const YEARS = ringYears(PROJECTS), BASE = nodeAngles(PROJECTS, YEARS), PAIRS = sharedPairs(PROJECTS);
const RING = PROJECTS.map(p => YEARS.indexOf(p.year));
const filled = new Set(RING);
const speed = (k: number) => .11 * .65 ** k;               // rad/s; outer rings drift slower
const phase = YEARS.map(() => 0), ang = BASE.slice();      // per-ring drift, and each node's current angle
const R_OUT = ringRadius(YEARS.length - 1);

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
$('meta').textContent = YEARS.length + ' orbits · ' + PROJECTS.length + (PROJECTS.length === 1 ? ' project' : ' projects');
const TAGS: Record<string, number[]> = {};
PROJECTS.forEach((p, i) => p.tags.forEach(t => (TAGS[t] = TAGS[t] || []).push(i)));

/* ---------- state ---------- */
const cv = $<HTMLCanvasElement>('c'), g = cv.getContext('2d')!, panel = $('panel'), hud = document.querySelector<HTMLElement>('.ck-hud')!;
let W = 0, H = 0, dpr = 1, wide = true;
let TILT = .5; // camera looks down on the rings; steeper on phones to use the tall screen
let rotY = .7, rotX = TILT, velY = 0, velX = 0, targetY: number | null = null, zoom = 1, sel = -1, hover = -1, tagSel: string | null = null;
const view = { cx: 0, cy: 0, scale: 100, ready: false }, target = { cx: 0, cy: 0, scale: 100 };
const n = PROJECTS.length, NX = new Float32Array(n), NY = new Float32Array(n), NZ = new Float32Array(n), NF = new Float32Array(n);
const ripples: { x: number; y: number; t0: number }[] = [];
const AUTO = reduceMotion ? 0 : .0012, CAM = 7;

function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  wide = W >= 760;
  const t0 = TILT; TILT = wide ? .5 : .8; rotX += TILT - t0;
  // fit the outermost ring into the free area: below the header, beside (or above) the panel.
  // Near side of the ring is enlarged by perspective, and labels stick out to the right.
  const top = hud.getBoundingClientRect().bottom + 8, span = R_OUT * 2 * 1.12, depth = R_OUT * 2 * Math.sin(TILT) * 1.2 + .6;
  if (wide) {
    const aw = W - panel.offsetWidth - 28, avail = H - top - 44;
    Object.assign(target, { cx: aw / 2, cy: top + avail / 2, scale: Math.max(50, Math.min(aw * .92 / span, avail / depth)) });
  } else {
    const avail = H - panel.offsetHeight - top - 10;
    Object.assign(target, { cx: W / 2, cy: top + avail / 2, scale: Math.max(40, Math.min(W * .92 / span, avail / depth)) });
  }
  if (!view.ready) { Object.assign(view, target); view.ready = true; }
}
addEventListener('resize', layout);
const ro = new ResizeObserver(layout); ro.observe(panel); ro.observe(hud);
document.fonts?.ready.then(layout);

/* ---------- panel UI ---------- */
const el = (tag: string, cls: string, text?: string) => {
  const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e;
};
const listEl = $('list'), tagsEl = $('tags'), detail = $('detail'), rows: HTMLElement[] = [];
$('cnt').textContent = String(PROJECTS.length);
PROJECTS.forEach((p, i) => {
  const row = el('div', 'ck-row' + (p.status === 'draft' ? ' ck-draft' : ''));
  const pick = el('button', 'ck-pick') as HTMLButtonElement;
  pick.id = 'proj-' + i;
  pick.append(el('span', 'ck-name', p.name), el('span', 'ck-cat', p.cat));
  pick.onclick = () => select(i === sel ? -1 : i);
  row.onmouseenter = () => { hover = i; }; row.onmouseleave = () => { hover = -1; };
  row.appendChild(pick);
  if (p.status === 'live' && p.url) {
    const live = el('a', 'ck-st', 'LIVE ↗') as HTMLAnchorElement;
    live.href = p.url; live.target = '_blank'; live.rel = 'noopener';
    live.setAttribute('aria-label', 'Open ' + p.name + ' (live app, new tab)');
    row.appendChild(live);
  } else row.appendChild(el('span', 'ck-st', 'DRAFT'));
  listEl.appendChild(row); rows.push(row);
});
function renderTags() {
  tagsEl.innerHTML = '';
  const shared = Object.keys(TAGS).filter(t => TAGS[t].length > 1)
    .sort((a, b) => TAGS[b].length - TAGS[a].length || a.localeCompare(b));
  $('tagsSec').hidden = shared.length === 0;
  shared.forEach(t => {
    const b = el('button', 'ck-tag' + (t === tagSel ? ' ck-on' : ''), '#' + t);
    b.appendChild(el('em', '', String(TAGS[t].length)));
    b.onclick = () => pickTag(t); tagsEl.appendChild(b);
  });
}
function pickTag(t: string) { tagSel = tagSel === t ? null : t; renderTags(); if (sel >= 0) renderDetail(sel); }
function renderDetail(i: number) {
  const p = PROJECTS[i], live = p.status === 'live';
  $('dK').textContent = 'N' + String(i + 1).padStart(2, '0') + ' · ' + p.cat.toUpperCase() + ' · ' + (live ? 'LIVE' : 'DRAFT');
  $('dN').textContent = p.name; $('dD').textContent = p.desc;
  const chips = $('dS'), tip = $('dTip'); chips.innerHTML = '';
  const idle = () => { tip.textContent = 'Hover or tap a tool to see what it does here.'; };
  const show = (k: number) => {
    const s = p.stack[k]; tip.textContent = '';
    tip.append(el('b', '', s.name), ' · ' + s.role);
  };
  let pinned = -1;
  const chipEls = p.stack.map((s, k) => {
    const b = el('button', 'ck-chip', s.name) as HTMLButtonElement;
    b.onmouseenter = b.onfocus = () => show(k);
    b.onmouseleave = b.onblur = () => (pinned >= 0 ? show(pinned) : idle());
    b.onclick = () => {
      pinned = pinned === k ? -1 : k;
      chipEls.forEach((c, j) => c.classList.toggle('ck-on', j === pinned));
      pinned >= 0 ? show(pinned) : idle();
    };
    chips.appendChild(b); return b;
  });
  idle();
  const tr = $('dT'); tr.innerHTML = '';
  p.tags.forEach(t => {
    const b = el('button', 'ck-tag' + (t === tagSel ? ' ck-on' : ''), '#' + t);
    // a tag only one project uses has nothing to connect
    if (TAGS[t].length > 1) b.onclick = () => pickTag(t); else b.classList.add('ck-solo');
    tr.appendChild(b);
  });
  const go = $<HTMLAnchorElement>('dG');
  if (live) { go.href = p.url; go.textContent = 'Open project →'; go.removeAttribute('aria-disabled'); $('dU').textContent = p.url.replace(/^https?:\/\//, ''); }
  else { go.removeAttribute('href'); go.textContent = 'In progress'; go.setAttribute('aria-disabled', 'true'); $('dU').textContent = 'Not published yet'; }
  const src = $<HTMLAnchorElement>('dR');
  src.hidden = !p.repo; if (p.repo) src.href = p.repo;
}
function select(i: number) {
  sel = i; rows.forEach((r, k) => r.classList.toggle('ck-on', k === i));
  if (i < 0) { detail.hidden = true; panel.classList.remove('ck-open'); return; }
  renderDetail(i); detail.hidden = false; panel.classList.add('ck-open'); panel.scrollTop = 0;
  targetY = ang[i] - Math.PI / 2; velY = velX = 0; // turn the node to the front of its ring
}
$('dX').onclick = () => select(-1);
renderTags();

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
      if (h >= 0) select(h); else ripples.push({ x: e.clientX, y: e.clientY, t0: performance.now() });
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
addEventListener('keydown', e => { if (e.key === 'Escape') { if (tagSel) pickTag(tagSel); else select(-1); } });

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
  const t = now / 1000, dt = Math.min(.1, (now - last) / 1000); last = now;
  for (const k of ['cx', 'cy', 'scale'] as const) view[k] += (target[k] - view[k]) * .12;
  if (targetY !== null) {
    const d = Math.atan2(Math.sin(targetY - rotY), Math.cos(targetY - rotY));
    rotY += d * .08; rotX += (TILT - rotX) * .06; if (Math.abs(d) < .002) targetY = null;
  } else if (!ptrs.size) {
    rotY += velY; rotX = clampX(rotX + velX); velY *= .94; velX *= .88;
    if (Math.abs(velY) < .0005) rotY += AUTO * (hover >= 0 || sel >= 0 ? .3 : 1);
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
    const r = ringRadius(RING[i]), q = proj(Math.cos(ang[i]) * r, bob(i), Math.sin(ang[i]) * r);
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
    const r = ringRadius(k), has = filled.has(k);
    g.beginPath();
    for (let a = 0; a <= 96; a++) { const q = proj(Math.cos(a / 96 * TAU) * r, 0, Math.sin(a / 96 * TAU) * r); a ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }
    g.strokeStyle = `rgba(${C.fg},${has ? .16 : .07})`; g.lineWidth = 1; g.setLineDash(has ? [] : [3, 6]); g.stroke(); g.setLineDash([]);
    const q = proj(Math.cos(Math.PI / 2 + rotY) * r, 0, Math.sin(Math.PI / 2 + rotY) * r); // front-centre of the ring, whatever the rotation
    g.font = '500 12px "IBM Plex Mono",ui-monospace,monospace';
    g.fillStyle = `rgba(${C.fg},${has ? .55 : .3})`; g.textAlign = 'center'; g.fillText(y + (k === YEARS.length - 1 ? ' · next' : ''), q.x, q.y + 16); g.textAlign = 'left';
  });

  /* shared-idea arcs between projects, with a pulse travelling each one */
  const focus = sel >= 0 ? sel : hover;
  PAIRS.forEach(([a, b, tags], idx) => {
    const on = focus === a || focus === b || (tagSel !== null && tags.includes(tagSel));
    if (tagSel && !on) return;
    const ra = ringRadius(RING[a]), rb = ringRadius(RING[b]);
    const A = [Math.cos(ang[a]) * ra, bob(a), Math.sin(ang[a]) * ra], B = [Math.cos(ang[b]) * rb, bob(b), Math.sin(ang[b]) * rb];
    const pts: { x: number; y: number }[] = [];
    g.beginPath();
    for (let u = 0; u <= 20; u++) {
      const w = u / 20, q = proj(A[0] + (B[0] - A[0]) * w, A[1] + (B[1] - A[1]) * w + Math.sin(w * Math.PI) * .35, A[2] + (B[2] - A[2]) * w);
      pts.push(q); u ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y);
    }
    g.strokeStyle = `rgba(${C.cyan},${on ? .55 : .1})`; g.lineWidth = on ? 1.4 : 1; g.stroke();
    if (reduceMotion) return;
    const p = pts[Math.floor(((t * .25 + idx * .37) % 1) * 20)];
    g.fillStyle = `rgba(${C.cyan},${on ? .95 : .45})`; g.beginPath(); g.arc(p.x, p.y, on ? 2.4 : 1.6, 0, TAU); g.fill();
  });

  /* nodes behind the core, then the core, then nodes in front */
  const core = proj(0, 0, 0), cr = S * .13 * (reduceMotion ? 1 : 1 + Math.sin(t * 2) * .08);
  const order = PROJECTS.map((_, i) => i).sort((a, b) => NZ[a] - NZ[b]);
  labelBox.fill(null);
  coreBox = { x: core.x - cr, y: core.y - cr, w: cr * 2, h: cr * 2 };
  const names: { i: number; x: number; y: number; on: boolean }[] = [];
  const drawNode = (i: number) => {
    const p = PROJECTS[i], col = p.status === 'live' ? C.amber : C.cyan, front = NZ[i] > -.2;
    const inTag = !tagSel || p.tags.includes(tagSel), on = i === sel || i === hover;
    const hidden = NZ[i] < 0 && Math.hypot(NX[i] - core.x, NY[i] - core.y) < cr * 1.2;
    g.globalAlpha = (hidden ? .3 : 1) * (inTag ? 1 : .22);
    const x = NX[i], y = NY[i], Rr = (on ? 13 : 9) * NF[i] * ns;
    const gr = g.createRadialGradient(x, y, 0, x, y, Rr * 3.2);
    gr.addColorStop(0, `rgba(${col},.9)`); gr.addColorStop(.35, `rgba(${col},.25)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, Rr * 3.2, 0, TAU); g.fill();
    g.fillStyle = `rgb(${C.fg})`; g.beginPath(); g.arc(x, y, Rr * .45, 0, TAU); g.fill();
    const ph = reduceMotion ? .4 : (t * .8 + i * .3) % 1;
    g.strokeStyle = `rgba(${col},${.6 * (1 - ph)})`; g.lineWidth = 1; g.beginPath(); g.arc(x, y, Rr * (1 + ph * 2.4), 0, TAU); g.stroke();
    if (on || (inTag && !hidden && (wide || front || n <= 4))) names.push({ i, x: x + Rr * 1.2, y: y - Rr * 1.2 - LH, on });
    g.globalAlpha = 1;
  };
  order.filter(i => NZ[i] < 0).forEach(drawNode);
  let gr = g.createRadialGradient(core.x, core.y, 0, core.x, core.y, cr * 3);
  gr.addColorStop(0, `rgba(${C.amber},.35)`); gr.addColorStop(1, `rgba(${C.amber},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(core.x, core.y, cr * 3, 0, TAU); g.fill();
  gr = g.createRadialGradient(core.x - cr * .3, core.y - cr * .3, 0, core.x, core.y, cr);
  gr.addColorStop(0, '#fff4d6'); gr.addColorStop(.5, `rgba(${C.amber},.9)`); gr.addColorStop(1, `rgba(${C.amber},.15)`);
  g.fillStyle = gr; g.beginPath(); g.arc(core.x, core.y, cr, 0, TAU); g.fill();
  g.font = `800 ${Math.max(11, cr * .55) | 0}px "Bricolage Grotesque",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = `rgba(${C.ink},.85)`; g.fillText('DK', core.x, core.y + 1); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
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

  /* keywords orbit the selected project */
  if (sel >= 0 && !tagSel && NZ[sel] > -.3) {
    const tg = PROJECTS[sel].tags;
    g.font = '400 13px "IBM Plex Mono",ui-monospace,monospace';
    tg.forEach((w, k) => {
      const a = k / tg.length * TAU + (reduceMotion ? 0 : t * .12), rr = (80 + (k % 2) * 30) * NF[sel] * Math.min(1, S / 120);
      const x = NX[sel] + Math.cos(a) * rr * 1.5, y = NY[sel] + Math.sin(a) * rr, shared = TAGS[w].length > 1;
      g.strokeStyle = `rgba(${C.cyan},.2)`; g.lineWidth = .7; g.beginPath(); g.moveTo(NX[sel], NY[sel]); g.lineTo(x, y); g.stroke();
      g.fillStyle = shared ? `rgb(${C.amber})` : `rgb(${C.dim})`; g.fillText('#' + w, x + 3, y);
    });
  }
  requestAnimationFrame(frame);
}
layout();
requestAnimationFrame(frame);
