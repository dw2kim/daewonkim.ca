import './style.css';
import { PROJECTS } from './projects';

/* ---------- theme colours from CSS tokens ---------- */
const css = getComputedStyle(document.documentElement);
const rgb = (n: string) => {
  const h = css.getPropertyValue(n).trim().replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
};
const C = { amber: rgb('--amber'), cyan: rgb('--cyan'), fg: rgb('--fg'), ink: rgb('--ink'), dim: rgb('--dim') };
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- seeded random so the brain looks the same on every visit ---------- */
function mulberry32(a: number) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const R = mulberry32(20261025), rnd = (a: number, b: number) => a + R() * (b - a), TAU = Math.PI * 2;

/* ---------- brain point cloud ---------- */
type Region = 'L' | 'R' | 'C' | 'S';
type Pt = { x: number; y: number; z: number; region: Region };
const P: Pt[] = [];
function fold(x: number, y: number, z: number) {
  return 1 + .065 * (Math.sin(8.5 * x + 2.5 * y + 1.7 * z) + Math.sin(7.2 * y + 6.1 * z - 1.9 * x) + Math.sin(9.4 * z - 5.3 * x + 3.6 * y)) / 1.6;
}
function blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, n: number, region: Region, flat: boolean) {
  for (let k = 0; k < n; k++) {
    const u = rnd(-1, 1), th = rnd(0, TAU), s = Math.sqrt(1 - u * u), r = R() < .82 ? 1 : rnd(.55, .95);
    const x = s * Math.cos(th) * r, z = s * Math.sin(th) * r;
    let y = u * r;
    if (flat && y < -.5) y = -.5 + (y + .5) * .3;
    const g = fold(x * rx + cx, y * ry + cy, z * rz + cz);
    P.push({ x: x * rx * g + cx, y: y * ry * g + cy, z: z * rz * g + cz, region });
  }
}
blob(-.48, .12, 0, .5, .6, .95, 480, 'L', true);
blob(.48, .12, 0, .5, .6, .95, 480, 'R', true);
blob(0, -.6, -.68, .52, .26, .32, 150, 'C', false);
for (let i = 0; i < 40; i++) { const a = rnd(0, TAU); P.push({ x: Math.cos(a) * .12, y: rnd(-1.05, -.45), z: -.2 + Math.sin(a) * .12, region: 'S' }); }
for (const p of P) { if (p.region === 'L' && p.x > -.05) p.x = -.05; if (p.region === 'R' && p.x < .05) p.x = .05; }

/* ---------- links: each point joins its 3 nearest neighbours ---------- */
const N = P.length, adj: number[][] = Array.from({ length: N }, () => []), E: [number, number][] = [];
for (let i = 0; i < N; i++) {
  const near: [number, number][] = [];
  for (let j = 0; j < N; j++) {
    if (i === j) continue;
    const d = (P[i].x - P[j].x) ** 2 + (P[i].y - P[j].y) ** 2 + (P[i].z - P[j].z) ** 2;
    if (d < .07) near.push([d, j]);
  }
  near.sort((a, b) => a[0] - b[0]);
  for (const [, j] of near.slice(0, 3)) if (!adj[i].includes(j)) { adj[i].push(j); adj[j].push(i); E.push([i, j]); }
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
$('meta').textContent = N + ' neurons · ' + E.length + ' synapses · ' + PROJECTS.length + (PROJECTS.length === 1 ? ' project' : ' projects');

/* ---------- place projects on the cortex along a golden-angle spiral ---------- */
const home: number[] = [];
PROJECTS.forEach((_, i) => {
  const n = PROJECTS.length, y = -.1 + .75 * ((i + .5) / n), rr = Math.sqrt(1 - y * y), az = .5 + i * 2.39996;
  const d = [Math.cos(az) * rr, y, Math.sin(az) * rr];
  let best = -1, bs = -9;
  for (let pass = 0; pass < 2 && best < 0; pass++) P.forEach((p, k) => {
    if (p.region !== 'L' && p.region !== 'R') return;
    if (pass === 0 && home.some(h => Math.hypot(P[h].x - p.x, P[h].y - p.y, P[h].z - p.z) < .3)) return;
    const r = Math.hypot(p.x, p.y, p.z) || 1, sc = (p.x * d[0] + p.y * d[1] + p.z * d[2]) / r + r * .15;
    if (sc > bs) { bs = sc; best = k; }
  });
  home.push(best);
});
const homeSet = new Set(home);
const TAGS: Record<string, number[]> = {};
PROJECTS.forEach((p, i) => p.tags.forEach(t => (TAGS[t] = TAGS[t] || []).push(i)));

/* ---------- state ---------- */
const cv = $<HTMLCanvasElement>('c'), g = cv.getContext('2d')!, panel = $('panel'), hud = document.querySelector<HTMLElement>('.ck-hud')!;
let W = 0, H = 0, dpr = 1, wide = true;
let rotY = .7, rotX = -.15, velY = 0, velX = 0, targetY: number | null = null, zoom = 1, sel = -1, hover = -1, tagSel: string | null = null;
const view = { cx: 0, cy: 0, scale: 100, ready: false }, target = { cx: 0, cy: 0, scale: 100 };
const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), F = new Float32Array(N), act = new Float32Array(N);
type Pulse = { a: number; b: number; t: number; sp: number; life: number };
const pulses: Pulse[] = [], ripples: { x: number; y: number; t0: number }[] = [];
const AUTO = reduceMotion ? 0 : .0032, CAM = 5;
function spawn(from: number) {
  const nb = adj[from];
  if (nb.length) pulses.push({ a: from, b: nb[R() * nb.length | 0], t: 0, sp: rnd(.03, .07), life: rnd(4, 14) | 0 });
}
if (!reduceMotion) for (let i = 0; i < 36; i++) spawn(R() * N | 0);

function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  wide = W >= 760;
  // fit the brain into the free area: below the header, beside (or above) the panel
  const top = hud.getBoundingClientRect().bottom + 8;
  if (wide) {
    const aw = W - panel.offsetWidth - 28, avail = H - top - 44;
    Object.assign(target, { cx: aw / 2, cy: top + avail / 2, scale: Math.max(60, Math.min(aw * .95, avail) / 2.15) });
  } else {
    const avail = H - panel.offsetHeight - top - 10;
    Object.assign(target, { cx: W / 2, cy: top + avail / 2, scale: Math.max(50, Math.min(W * .95, avail * 1.05) / 2.3) });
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
  const p = P[home[i]]; targetY = -Math.atan2(p.x, p.z); velY = velX = 0;
}
$('dX').onclick = () => select(-1);
renderTags();

/* ---------- input: drag with inertia, pinch and wheel zoom, tap ---------- */
const ptrs = new Map<number, { x: number; y: number }>();
let moved = 0, pinch: { d: number; z: number } | null = null;
const clampX = (v: number) => Math.max(-.9, Math.min(.9, v)), clampZ = (v: number) => Math.max(.6, Math.min(2.2, v));
const labelBox: ({ x: number; y: number; w: number; h: number } | null)[] = PROJECTS.map(() => null);
function hit(x: number, y: number) {
  for (let i = labelBox.length - 1; i >= 0; i--) {
    const b = labelBox[i];
    if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return i;
  }
  let best = -1, bd = 40;
  home.forEach((n, i) => { const d = Math.hypot(X[n] - x, Y[n] - y); if (d < bd && Z[n] > -.5) { bd = d; best = i; } });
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
function label(i: number, text: string, x: number, y: number, on: boolean) {
  g.font = '500 16px "IBM Plex Mono",ui-monospace,monospace';
  const w = g.measureText(text).width + 24, maxX = (wide ? W - panel.offsetWidth - 28 : W) - w - 8;
  const lx = Math.max(8, Math.min(x, maxX)), ly = Math.max(8, y);
  g.fillStyle = `rgba(${C.ink},.92)`; g.fillRect(lx, ly, w, LH);
  g.strokeStyle = on ? `rgb(${C.amber})` : `rgba(${C.fg},.3)`; g.lineWidth = 1; g.strokeRect(lx + .5, ly + .5, w - 1, LH - 1);
  g.fillStyle = `rgb(${C.fg})`; g.fillText(text, lx + 12, ly + 22);
  labelBox[i] = { x: lx, y: ly, w, h: LH };
}
function frame(now: number) {
  const t = now / 1000;
  for (const k of ['cx', 'cy', 'scale'] as const) view[k] += (target[k] - view[k]) * .12;
  if (targetY !== null) {
    const d = Math.atan2(Math.sin(targetY - rotY), Math.cos(targetY - rotY));
    rotY += d * .08; rotX += (-.12 - rotX) * .06; if (Math.abs(d) < .002) targetY = null;
  } else if (!ptrs.size) {
    rotY += velY; rotX = clampX(rotX + velX); velY *= .94; velX *= .88;
    if (Math.abs(velY) < .0005) rotY += AUTO * (hover >= 0 || sel >= 0 ? .3 : 1);
  }

  /* project every point: rotate Y, rotate X, then perspective */
  const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX), S = view.scale * zoom;
  for (let i = 0; i < N; i++) {
    const p = P[i], x = p.x * cy + p.z * sy, z = -p.x * sy + p.z * cy, y2 = p.y * cx - z * sx, z2 = p.y * sx + z * cx, f = S * CAM / (CAM - z2);
    X[i] = view.cx + x * f; Y[i] = view.cy - y2 * f; Z[i] = z2; F[i] = f / S;
    if (act[i] > 0) act[i] *= .94;
  }

  /* tap ripples light up the neurons they pass through */
  for (let k = ripples.length - 1; k >= 0; k--) {
    const rp = ripples[k], age = Math.max(0, (now - rp.t0) / 1000), r = age * 520;
    if (age > 1.6) { ripples.splice(k, 1); continue; }
    for (let i = 0; i < N; i++) { const d = Math.hypot(X[i] - rp.x, Y[i] - rp.y); if (Math.abs(d - r) < 16 && act[i] < .9) act[i] = .9; }
  }

  g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  for (let pass = 0; pass < 2; pass++) {
    g.beginPath();
    for (const [a, b] of E) { if ((pass === 1) !== ((Z[a] + Z[b]) > 0)) continue; g.moveTo(X[a], Y[a]); g.lineTo(X[b], Y[b]); }
    g.strokeStyle = pass ? `rgba(${C.cyan},.26)` : `rgba(${C.cyan},.08)`; g.lineWidth = pass ? .7 : .5; g.stroke();
  }
  const ns = Math.min(1.2, S / 140 + .15);
  for (let i = 0; i < N; i++) {
    if (homeSet.has(i)) continue;
    const a = act[i], r = (P[i].region === 'C' || P[i].region === 'S' ? 1 : 1.25) * F[i] * (1 + a * 1.6) * ns;
    g.fillStyle = a > .1 ? `rgba(${C.amber},${.4 + a * .6})` : (Z[i] > 0 ? `rgba(${C.fg},.8)` : `rgba(${C.cyan},.35)`);
    g.beginPath(); g.arc(X[i], Y[i], r, 0, TAU); g.fill();
  }
  for (let k = pulses.length - 1; k >= 0; k--) {
    const p = pulses[k]; p.t += p.sp;
    if (p.t >= 1) {
      act[p.b] = 1;
      if (--p.life <= 0) { pulses.splice(k, 1); spawn(R() * N | 0); continue; }
      const nb = adj[p.b]; p.a = p.b; p.b = nb[R() * nb.length | 0]; p.t = 0;
    }
    const x = X[p.a] + (X[p.b] - X[p.a]) * p.t, y = Y[p.a] + (Y[p.b] - Y[p.a]) * p.t;
    g.fillStyle = `rgba(${C.cyan},.95)`; g.beginPath(); g.arc(x, y, 2 * F[p.a], 0, TAU); g.fill();
    g.fillStyle = `rgba(${C.cyan},.16)`; g.beginPath(); g.arc(x, y, 7 * F[p.a], 0, TAU); g.fill();
  }
  for (const rp of ripples) {
    const age = Math.max(0, (now - rp.t0) / 1000); g.strokeStyle = `rgba(${C.amber},${.5 * (1 - age / 1.6)})`; g.lineWidth = 1.5;
    g.beginPath(); g.arc(rp.x, rp.y, age * 520, 0, TAU); g.stroke();
  }
  g.globalCompositeOperation = 'source-over';

  /* shared-idea arcs */
  if (tagSel) {
    const m = TAGS[tagSel].map(i => home[i]), pulse = .6 + .4 * Math.sin(t * 4);
    g.lineWidth = 1.6; g.setLineDash([6, 5]); g.lineDashOffset = -t * 20; g.strokeStyle = `rgba(${C.amber},${pulse})`;
    for (let a = 0; a < m.length; a++) for (let b = a + 1; b < m.length; b++) {
      const x1 = X[m[a]], y1 = Y[m[a]], x2 = X[m[b]], y2 = Y[m[b]];
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * .25, x2, y2); g.stroke();
    }
    g.setLineDash([]);
  }

  /* project nodes */
  labelBox.fill(null);
  home.forEach((n, i) => {
    const p = PROJECTS[i], col = p.status === 'live' ? C.amber : C.cyan, front = Z[n] > -.2;
    const inTag = !tagSel || p.tags.includes(tagSel), on = i === sel || i === hover;
    g.globalAlpha = (front ? 1 : .3) * (inTag ? 1 : .22);
    const x = X[n], y = Y[n], Rr = (on ? 13 : 9) * F[n] * ns;
    const gr = g.createRadialGradient(x, y, 0, x, y, Rr * 3.2);
    gr.addColorStop(0, `rgba(${col},.9)`); gr.addColorStop(.35, `rgba(${col},.25)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, Rr * 3.2, 0, TAU); g.fill();
    g.fillStyle = `rgb(${C.fg})`; g.beginPath(); g.arc(x, y, Rr * .45, 0, TAU); g.fill();
    const ph = reduceMotion ? .4 : (t * .8 + i * .3) % 1;
    g.strokeStyle = `rgba(${col},${.6 * (1 - ph)})`; g.lineWidth = 1; g.beginPath(); g.arc(x, y, Rr * (1 + ph * 2.4), 0, TAU); g.stroke();
    if (on || (front && inTag && (wide || Z[n] > .25))) label(i, p.name, x + Rr * 1.2, y - Rr * 1.2 - LH, on);
    g.globalAlpha = 1;
    if (!reduceMotion && R() < .008) spawn(n);
  });

  /* keywords orbit the selected project */
  if (sel >= 0 && !tagSel && Z[home[sel]] > -.3) {
    const n = home[sel], tg = PROJECTS[sel].tags;
    g.font = '400 13px "IBM Plex Mono",ui-monospace,monospace';
    tg.forEach((w, k) => {
      const ang = k / tg.length * TAU + (reduceMotion ? 0 : t * .12), rr = (80 + (k % 2) * 30) * F[n] * Math.min(1, S / 120);
      const x = X[n] + Math.cos(ang) * rr * 1.5, y = Y[n] + Math.sin(ang) * rr, shared = TAGS[w].length > 1;
      g.strokeStyle = `rgba(${C.cyan},.2)`; g.lineWidth = .7; g.beginPath(); g.moveTo(X[n], Y[n]); g.lineTo(x, y); g.stroke();
      g.fillStyle = shared ? `rgb(${C.amber})` : `rgb(${C.dim})`; g.fillText('#' + w, x + 3, y);
    });
  }
  requestAnimationFrame(frame);
}
layout();
requestAnimationFrame(frame);
