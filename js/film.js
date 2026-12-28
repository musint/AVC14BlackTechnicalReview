/* 14 Black film room: clip player, body wireframe, measured angles, still pictures.
   js/clips.js   window.CLIPS   when things happen in each clip, where to zoom, timed facts
   data/*.js     window.TRACKS  body marks by clip. A clip with marks gets a wireframe by itself.
                                A defense clip without marks shows the ring at her shoes instead.
   Times are seconds in the clip. Positions are pixels in a 1280 x 720 picture. */
'use strict';
(() => {
  const CLIPS = window.CLIPS || {}, TRACKS = window.TRACKS || {}, HALF = 0.5, GAP = 0.28;
  const PINK = '#ff4c9b', WHITE = '#ffffff', GOLD = '#ffd400', LEFT = '#6ec3ff', RIGHT = '#ffb066';
  const el = (tag, attrs, text) => { const e = document.createElement(tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; };
  const mid = (a, b) => a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : null;
  const deg = (r) => r * 180 / Math.PI, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  /* ---------- marks ---------- */
  // The marks at time T. Between two marked frames that are close together, each point slides from one to the next.
  const pose = (tr, T) => {
    const P = {}; if (!tr) return P;
    if (tr.arm) P.arm = tr.arm;
    // d: every frame is marked. A joint with no mark is hidden, so it stays off.
    if (tr.d) { let a = null; for (const f of tr.f) { if (f[0] > T + 0.006) break; a = f; } if (a && T - a[0] < 0.034 && (a[1].HD || a[1].LS || a[1].RS)) { Object.assign(P, a[1]); P.side = sideOn(P); } return P; }
    const names = new Set(); tr.f.forEach((f) => Object.keys(f[1]).forEach((k) => names.add(k)));
    names.forEach((k) => {
      let a = null, b = null;
      for (const f of tr.f) { if (!f[1][k]) continue; if (f[0] <= T + 0.018) a = f; else { b = f; break; } }
      if (a && Math.abs(a[0] - T) < 0.02) P[k] = a[1][k];
      else if (a && b && b[0] - a[0] <= GAP) { const s = (T - a[0]) / (b[0] - a[0]); P[k] = [0, 1].map((i) => a[1][k][i] + (b[1][k][i] - a[1][k][i]) * s); }
    });
    if (tr.shoes) for (const s of tr.shoes) if (Math.abs(s[0] - T) < 0.02) { if (s[1]) P.LA = s[1]; if (s[2]) P.RA = s[2]; }
    return P;
  };
  // Turned sideways, her shoulders look narrow. The feet apart measure is gone (the coach wants it for setting only).
  const sideOn = (P) => { const s = mid(P.LS, P.RS), h = hips(P); return !!(s && h) && dist(P.LS, P.RS) < 0.42 * dist(s, h); };
  const hips = (P) => P.HC || mid(P.LH, P.RH);
  // arm: one clear forearm (L or R) is measured by itself. H is a hand play and - is hidden, so there is no angle.
  const arms = (P) => { if (P.arm === "H" || P.arm === "-") return null; if (P.arm === "L" || P.arm === "R") { const e = P[P.arm + "E"], w = P[P.arm + "W"]; return e && w && dist(e, w) >= (w[1] < e[1] - 3 ? 20 : 12) ? [e, w] : null; } const a = mid(P.LF, P.RF) || mid(P.LE, P.RE) || P.LF || P.RF, b = P.HJ || mid(P.LW, P.RW); return a && b && dist(a, b) > 6 ? [a, b] : null; };

  /* ---------- angles, measured on the picture ---------- */
  const flat = (a, b) => { const d = Math.abs(deg(Math.atan2(b[1] - a[1], b[0] - a[0]))); return d > 90 ? 180 - d : d; };
  const corner = (a, v, b) => { let d = Math.abs(deg(Math.atan2(a[1] - v[1], a[0] - v[0]) - Math.atan2(b[1] - v[1], b[0] - v[0]))); if (d > 180) d = 360 - d; return d; };
  const MEASURE = {
    platform: ['Forearms to the floor', (P) => { const a = arms(P); return a && (dist(a[0], a[1]) < 20 && P.arm ? 'about ' : '') + Math.round(flat(a[0], a[1])) + '°'; }],
    shoulders: ['Shoulder tilt', (P) => { if (!P.LS || !P.RS) return null; const d = Math.round(flat(P.LS, P.RS)); return d + '°' + (d < 2 ? '' : P.LS[1] > P.RS[1] ? ', left side lower' : ', right side lower'); }],
    trunk: ['Body lean', (P) => { const s = mid(P.LS, P.RS), h = hips(P); if (!s || !h) return null; const d = Math.round(deg(Math.atan2(s[0] - h[0], h[1] - s[1]))); return Math.abs(d) + '°' + (Math.abs(d) < 2 ? '' : d > 0 ? ' to the right' : ' to the left'); }],
    knee: ['Knee angle', (P) => { const o = ['L', 'R'].map((s) => { const h = P[s + 'H'] || hips(P); return h && P[s + 'K'] && P[s + 'A'] ? (s === 'L' ? 'left ' : 'right ') + Math.round(corner(h, P[s + 'K'], P[s + 'A'])) + '°' : null; }).filter(Boolean); return o.length ? o.join(', ') : null; }],
    elbow: ['Elbow angle', (P) => P.RS && P.RE && P.RW ? (P.elbow || Math.round(corner(P.RS, P.RE, P.RW))) + '°' : null],
  };

  /* ---------- drawing ---------- */
  const seg = (a, b, u, col, w = 2.4, dash) => a && b ? `<g stroke-linecap="round"><path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="#000" stroke-width="${(w + 2) * u}" ${dash ? `stroke-dasharray="${5 * u} ${5 * u}"` : ''}/><path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${col}" stroke-width="${w * u}" ${dash ? `stroke-dasharray="${5 * u} ${5 * u}"` : ''}/></g>` : '';
  const dot = (p, u, col, r = 3) => p ? `<circle cx="${p[0]}" cy="${p[1]}" r="${r * u}" fill="${col}" stroke="#000" stroke-width="${u}"/>` : '';
  const label = (x, y, t, u, end, col = WHITE) => `<text x="${x}" y="${y}" text-anchor="${end || 'start'}" font-size="${14 * u}" font-weight="700" font-family="Barlow, sans-serif" fill="${col}" stroke="#000" stroke-width="${4 * u}" paint-order="stroke" stroke-linejoin="round">${t}</text>`;
  const ringed = (p, u, col, r = 6) => `<circle cx="${p[0]}" cy="${p[1]}" r="${r * u}" fill="none" stroke="#000" stroke-width="${4.5 * u}"/><circle cx="${p[0]}" cy="${p[1]}" r="${r * u}" fill="none" stroke="${col}" stroke-width="${2.5 * u}"/>`;
  const wire = (P, u) => {
    const M = mid(P.LS, P.RS), H = hips(P); let o = '';
    ['L', 'R'].forEach((s) => {
      const h = P[s + 'H'] || H, k = P[s + 'K'], a = P[s + 'A'];
      o += k ? seg(h, k, u, WHITE) + seg(k, a, u, WHITE) : seg(h, a, u, WHITE, 1.6, true);
    });
    o += seg(P.LH, P.RH, u, WHITE) + seg(M, H, u, WHITE) + seg(M || P.LS || P.RS, P.HD, u, WHITE) + seg(P.LS, P.RS, u, WHITE);
    ['L', 'R'].forEach((s) => {
      const e = P[s + 'E'], f = P[s + 'F'], w = P[s + 'W'], j = P.HJ || P[s + 'M'];
      o += seg(P[s + 'S'], e, u, PINK) + (f ? seg(e, f, u, PINK) + seg(f, w || P.HJ, u, PINK) : seg(e, w || j, u, PINK)) + (w ? seg(w, j, u, PINK) : '');
    });
    ['LS', 'RS', 'LH', 'RH', 'HC', 'LK', 'RK', 'LA', 'RA'].forEach((k) => { o += dot(P[k], u, WHITE, 2.6); });
    ['LE', 'RE', 'LW', 'RW', 'HJ', 'LM', 'RM'].forEach((k) => { o += dot(P[k], u, PINK, 2.6); });
    return o + (P.HD ? ringed(P.HD, u, WHITE, 5) : '');
  };
  const arc = (v, a, b, r, u, t) => {
    const p = (q) => { const d = dist(v, q) || 1; return [v[0] + (q[0] - v[0]) / d * r, v[1] + (q[1] - v[1]) / d * r]; };
    const s = p(a), e = p(b), m = mid(s, e), d = dist(v, m) || 1, sweep = (a[0] - v[0]) * (b[1] - v[1]) - (a[1] - v[1]) * (b[0] - v[0]) > 0 ? 1 : 0;
    const tx = v[0] + (m[0] - v[0]) / d * (r + 13 * u), ty = v[1] + (m[1] - v[1]) / d * (r + 13 * u) + 5 * u;
    const path = `M${s[0]} ${s[1]}A${r} ${r} 0 0 ${sweep} ${e[0]} ${e[1]}`;
    return `<path d="${path}" fill="none" stroke="#000" stroke-width="${4.5 * u}"/><path d="${path}" fill="none" stroke="${GOLD}" stroke-width="${2.5 * u}"/>` + label(tx, ty, t, u, m[0] < v[0] - 4 * u ? 'end' : 'start', GOLD);
  };
  const DRAW = {
    // bare: no number on the forearm angle. A serve receive clip has no good range for it.
    platform: (P, u, bare) => { const a = arms(P); if (!a) return ''; const [s, e] = a, way = e[0] < s[0] ? -1 : 1, f = [s[0] + way * 62 * u, s[1]], far = [s[0] + (e[0] - s[0]) * 1.8, s[1] + (e[1] - s[1]) * 1.8]; return seg(s, f, u, GOLD, 1.4, true) + seg(s, far, u, GOLD, 2) + arc(s, f, far, 38 * u, u, bare ? '' : Math.round(flat(s, e)) + '°'); },
    shoulders: (P, u) => { if (!P.LS || !P.RS) return ''; const lo = P.LS[1] > P.RS[1] ? P.LS : P.RS, hi = lo === P.LS ? P.RS : P.LS, way = hi[0] < lo[0] ? -1 : 1, d = dist(lo, hi) || 1, L = 74 * u, f = [lo[0] + way * L, lo[1]], far = [lo[0] + (hi[0] - lo[0]) / d * L, lo[1] + (hi[1] - lo[1]) / d * L]; return seg(lo, f, u, GOLD, 1.4, true) + seg(lo, far, u, GOLD, 2) + arc(lo, f, far, 56 * u, u, Math.round(flat(lo, hi)) + '°'); },
    trunk: (P, u) => { const s = mid(P.LS, P.RS), h = hips(P); if (!s || !h) return ''; const up = [h[0], h[1] - Math.max(dist(s, h), 70 * u)]; return seg(h, up, u, GOLD, 1.4, true) + seg(h, s, u, GOLD, 2) + arc(h, up, s, 46 * u, u, Math.abs(Math.round(deg(Math.atan2(s[0] - h[0], h[1] - s[1])))) + '°'); },
    knee: (P, u) => ['L', 'R'].map((s) => { const h = P[s + 'H'] || hips(P), k = P[s + 'K'], a = P[s + 'A']; return h && k && a ? arc(k, h, a, 16 * u, u, Math.round(corner(h, k, a)) + '°') : ''; }).join(''),
    elbow: (P, u) => P.RS && P.RE && P.RW ? arc(P.RE, P.RS, P.RW, 17 * u, u, (P.elbow || Math.round(corner(P.RS, P.RE, P.RW))) + '°') : '',
    side: (P, u) => P.RS && P.RM && hips(P) ? seg(P.RM, P.RS, u, GOLD, 2) + seg(P.RS, P.RH || hips(P), u, GOLD, 2) : '',
    // Shoulders in blue, hips in gold: do they turn, or do both still face the net?
    turn: (P, u) => [['LS', 'RS', LEFT, 'Shoulders'], ['LH', 'RH', GOLD, 'Hips']].map(([a, b, col, t]) => P[a] && P[b] ? seg(P[a], P[b], u, col, 4) + dot(P[a], u, col, 4) + dot(P[b], u, col, 4) + label(Math.max(P[a][0], P[b][0]) + 12 * u, P[b][1] + 5 * u, t, u, 'start', col) : '').join(''),
  };
  const steps = (tr, T, u, all) => (tr.steps || []).filter((s) => T >= s[0] - 0.01 && (all || T < s[0] + 1.1)).map((s) => ringed([s[2], s[3]], u, s[1] === 'L' ? LEFT : RIGHT) + label(s[2] + 10 * u, s[3] + 5 * u, s[1] + s[4], u)).join('');
  const line = (list, T, u, col, dash) => { let d = '', last = null; list.forEach((b) => { if (b[0] > T + 0.01) return; d += `${last !== null && b[0] - last < 0.3 ? 'L' : 'M'}${b[1]} ${b[2]}`; last = b[0]; }); return d ? `<path d="${d}" fill="none" stroke="#000" stroke-width="${4 * u}"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${2 * u}" ${dash ? `stroke-dasharray="${3 * u} ${4 * u}"` : ''}/>` : ''; };
  const ball = (tr, T, u) => { const at = (tr.ball || []).find((b) => Math.abs(b[0] - T) < 0.02); return line(tr.ball || [], T, u, GOLD, true) + (at ? ringed([at[1], at[2]], u, GOLD, 7) : ''); };
  const points = (cue, u) => { // marked points on a key, with their names
    const m = cue.p.reduce((s, p) => s + p[0], 0) / cue.p.length, used = [];
    return cue.p.slice().sort((a, b) => a[1] - b[1]).map((p) => { const left = cue.p.length > 1 && p[0] < m; let y = p[1] + 5 * u; used.forEach((q) => { if (q[0] === left && y - q[1] < 17 * u) y = q[1] + 17 * u; }); used.push([left, y]); return ringed(p, u, GOLD) + label(p[0] + (left ? -12 : 12) * u, y, p[2], u, left ? 'end' : 'start'); }).join('');
  };
  const ring = (r, u) => [[6, '#000'], [3.5, GOLD]].map((q) => `<ellipse cx="${r[0]}" cy="${r[1]}" rx="${25 * u}" ry="${10 * u}" fill="none" stroke="${q[1]}" stroke-width="${q[0] * u}"/>`).join('');
  // extra: names of angles to draw. on: which layers are switched on.
  const marks = (id, stop, T, u, on, extra, still) => {
    const c = CLIPS[id] || {}, tr = TRACKS[id], P = pose(tr, T); let o = '';
    if (tr && on.ball) o += ball(tr, T, u);
    if (tr && on.steps) o += (tr.path ? line(tr.path, T, u, WHITE, true) : '') + steps(tr, T, u, still);
    if (c.e && c.t.hit !== undefined && Math.abs(T - c.t.hit) < 0.05) P.elbow = c.e;
    if (on.wire) { o += wire(P, u); extra.forEach((x) => { if (DRAW[x]) o += DRAW[x](P, u, c.k === 'sr' && !still); }); }
    const cue = c.cues && c.cues[stop];
    if (cue && Math.abs(T - cue.t) < 0.05) o += points(cue, u);
    else if (!P.HC && !P.LH && !P.RH && c.ring) for (const k in c.ring) if (Math.abs(T - c.t[k]) < 0.1) o += ring(c.ring[k], u);
    return o;
  };

  /* ---------- read-outs under a clip ---------- */
  // Serve receive clips carry their numbers in the page itself, as bars with a goal (goalbar() in tools/build/lib.pl).
  const WANT = { sr: {}, df: { hit: ['trunk'], dig: ['platform', 'trunk'] }, hit: {} };
  const playerPage = !!document.querySelector(".top.player"); // player pages leave out the hand, shoulder, hip line
  const elbowOnly = !!document.getElementById("pro-contact"); // the Hitting page and Your swings show the elbow angle and nothing else
  const reads = (id, stop, only, elbow = elbowOnly) => {
    const c = CLIPS[id], tr = TRACKS[id], rows = [];
    if (!c) return rows;
    const want = only || (WANT[c.k] || {})[stop] || [];
    if (c.k === 'hit' && c.e && stop === 'hit') rows.push(['Elbow angle', c.e + '°']);
    if (tr && tr.f.length && c.t[stop] !== undefined) { const P = pose(tr, c.t[stop]); want.filter((w) => w !== 'platform' || tr.arm !== 'H').forEach((w) => rows.push([MEASURE[w][0], MEASURE[w][1](P) || "can't see"])); }
    return elbow && c.k === "hit" ? rows : rows.concat((c.r || []).filter((r) => !playerPage || !/^Hand, shoulder/.test(r[0])));
  };
  const readout = (rows) => { const d = el('dl', { class: 'read' }); rows.forEach((r) => { const w = el('div', {}); w.append(el('dt', {}, r[0]), el('dd', {}, r[1])); d.append(w); }); return d; };

  /* ---------- the player ---------- */
  const film = (fig) => {
    const id = fig.dataset.clip, c = CLIPS[id], tr = TRACKS[id], v = fig.querySelector('video'), screen = fig.querySelector('.screen');
    if (!c || !v) return;
    let stop = fig.dataset.stop, at = fig.dataset.at ? +fig.dataset.at : c.t[stop], extra = (fig.dataset.marks || '').split(' '), first = true, slow = true, last = 0; const holds = !!fig.closest('#swings'); // her own swings stop at the hit each time they play
    const on = { wire: !extra.includes('nowire'), steps: true, ball: !!fig.dataset.lead };
    const cue = () => c.cues && c.cues[stop], time = () => (cue() || { t: at }).t;
    const spot = () => (cue() && cue().z) || (fig.dataset.z ? fig.dataset.z.split(',').map(Number) : c.z);
    let zoomed = !!spot();
    const zoom = el('div', { class: 'zoom' }), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1280 720'); svg.setAttribute('aria-hidden', 'true');
    v.replaceWith(zoom); zoom.append(v, svg);
    const cover = el('button', { class: 'cover', type: 'button' }); cover.append(el('i', {}));
    const note = el('div', { class: 'note', role: 'status', hidden: '' });
    screen.append(cover, note);
    const scrub = el('input', { class: 'scrub', type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Move through the clip' });
    const clock = el('div', { class: 'clock' }), tools = el('div', { class: 'tools' }), row = el('div', { class: 'row' }), extras = el('div', { class: 'row extras', hidden: '' });
    let into = row; // the first row holds the frame steps, Slow, one jump and More; the rest waits behind More
    const button = (text, fn, name) => { const b = el('button', { class: 'btn', type: 'button' }, text); if (name) b.setAttribute('aria-label', name); b.addEventListener('click', fn); into.append(b); return b; };
    const toggle = (text, get, set) => { const b = button(text, () => { set(!get()); b.setAttribute('aria-pressed', get()); draw(); }); b.setAttribute('aria-pressed', get()); };

    const zero = ['serve', 'hit', 'First contact'].find((k) => c.t[k] !== undefined);
    const draw = () => {
      const s = zoomed ? spot() : null, k = s ? s[2] : 1, w = 640 / k, h = 360 / k;
      const x = s ? Math.max(w, Math.min(1280 - w, s[0])) : 640, y = s ? Math.max(h, Math.min(720 - h, s[1])) : 360;
      zoom.style.transform = s ? `scale(${k}) translate(${-(x - w) / 12.8}%, ${-(y - h) / 7.2}%)` : 'none';
      const T = first && time() !== undefined ? time() : v.currentTime + 0.004;
      svg.innerHTML = marks(id, stop, T, 1280 / ((screen.clientWidth || 358) * k), on, at !== undefined && Math.abs(T - at) < 0.05 ? extra : [], false);
      const from = zero ? T - c.t[zero] : 0;
      const what = zero === 'First contact' ? 'dig' : zero;
      clock.textContent = !zero ? '' : Math.abs(from) < 0.02 ? `At the ${what}` : `${Math.abs(from).toFixed(2)} s ${from < 0 ? "before" : "after"} the ${what}`;
      cover.setAttribute('aria-label', (v.paused ? 'Play clip: ' : 'Pause clip: ') + (v.getAttribute('aria-label') || ''));
      if (v.duration && document.activeElement !== scrub) scrub.value = T / v.duration * 1000;
      if (fig.onmoment && !first) fig.onmoment(T);
    };
    const speed = () => { v.defaultPlaybackRate = v.playbackRate = slow ? HALF : 1; };
    // Clips load only when somebody asks for them.
    const ready = (fn) => { if (v.readyState >= 1) return fn(); note.textContent = 'Loading clip'; note.hidden = false; v.addEventListener('loadedmetadata', () => { speed(); fn(); }, { once: true }); v.preload = 'auto'; v.load(); };
    // 12 ms into a frame makes sure that frame is the one shown.
    const seek = (t) => ready(() => { v.pause(); first = false; v.currentTime = Math.max(0, Math.min(v.duration - 0.03, t)) + 0.012; });
    const step = (n) => { const t = first ? time() || 0 : v.currentTime; seek((Math.floor((t + 0.004) * c.fps) + n) / c.fps); };
    const play = () => { if (!v.paused) return v.pause(); speed(); if (first) { first = false; } const p = v.play(); if (p) p.catch(() => {}); draw(); };
    fig.goto = (t, name, ang) => { stop = name; at = t; extra = ang; seek(t); };

    button('\u25C0\uFE0E', () => step(-1), 'Back one frame'); button('\u25B6\uFE0E', () => step(1), 'Forward one frame');
    toggle('Slow', () => slow, (q) => { slow = q; speed(); });
    const jumps = c.go && fig.dataset.go ? c.go.map((g) => [g[0], g[1]]) : time() !== undefined && !fig.dataset.lead ? [[fig.dataset.stopName || 'Key moment', null]] : [];
    const main = jumps.find((j) => j[1] === null || Math.abs(j[1] - time()) < 0.02) || jumps[0], jump = (j) => button(j[0], () => seek(j[1] === null ? time() : j[1]));
    if (main) jump(main).classList.add('jumpbtn');
    into = extras;
    jumps.filter((j) => j !== main).forEach(jump);
    if (zoomed) toggle('Zoom', () => zoomed, (q) => { zoomed = q; });
    if (tr && tr.f.length) toggle('Wireframe', () => on.wire, (q) => { on.wire = q; });
    if (tr && tr.ball && tr.ball.length) toggle('Ball path', () => on.ball, (q) => { on.ball = q; });
    if (tr && tr.steps && tr.steps.length) toggle('Steps', () => on.steps, (q) => { on.steps = q; });
    into = row; tools.append(row);
    if (extras.children.length) { const more = button('More', () => { extras.hidden = !extras.hidden; more.setAttribute('aria-expanded', !extras.hidden); }, 'More buttons'); more.classList.add('morebtn'); more.setAttribute('aria-expanded', 'false'); tools.append(extras); }
    screen.after(scrub, clock, tools);
    const rows = fig.dataset.lead || fig.dataset.plain ? [] : reads(id, stop, null, elbowOnly || holds).filter((r) => fig.dataset.reads === undefined || (fig.dataset.reads && new RegExp("^(" + fig.dataset.reads + ")").test(r[0]))); if (rows.length) tools.after(readout(rows));

    cover.addEventListener('click', play);
    scrub.addEventListener('input', () => { const p = scrub.value / 1000; ready(() => { v.pause(); first = false; v.currentTime = p * v.duration; }); });
    const atHit = () => { const t = v.currentTime, T = c.t.hit; if (holds && !v.paused && last < T && t >= T && t - last < 0.4) { last = t; seek(T); } else last = t; };
    const tick = () => { atHit(); draw(); if (!v.paused && v.isConnected) requestAnimationFrame(tick); };
    v.addEventListener('play', () => { fig.classList.add('playing'); tick(); });
    v.addEventListener('pause', () => { fig.classList.remove('playing'); draw(); });
    ['seeked', 'loadeddata', 'timeupdate'].forEach((n) => v.addEventListener(n, draw));
    ['playing', 'seeked', 'canplay'].forEach((n) => v.addEventListener(n, () => { note.hidden = true; }));
    v.addEventListener('error', () => { note.textContent = 'This clip did not load. Refresh the page to try again.'; note.hidden = false; });
    new ResizeObserver(draw).observe(screen);
    v.controls = false; draw();
  };

  /* ---------- stills with the drawing on them ---------- */
  document.querySelectorAll('.snap[data-clip]').forEach((s) => {
    const d = s.dataset, svg = s.querySelector('svg'), w = svg.viewBox.baseVal.width, T = +d.at, ang = (d.marks || '').split(' ');
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('aria-hidden', 'true');
    g.innerHTML = marks(d.clip, d.stop, T, w / 340, { wire: !ang.includes('nowire'), steps: ang.includes('steps'), ball: ang.includes('ball') }, ang, true); svg.append(g);
    const P = pose(TRACKS[d.clip], T); if (CLIPS[d.clip].e && Math.abs(T - CLIPS[d.clip].t.hit) < 0.05) P.elbow = CLIPS[d.clip].e;
    const rows = ang.filter((a) => MEASURE[a] && (a !== 'platform' || P.arm !== 'H')).map((a) => [MEASURE[a][0], MEASURE[a][1](P) || "can't see"]).concat(JSON.parse(d.facts || '[]'));
    if (rows.length) s.querySelector('figcaption').append(readout(rows));
  });

  // Pictures below the fold wait until they are close.
  const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.poster = e.target.dataset.poster; near.unobserve(e.target); } }), { rootMargin: '700px' });
  const start = (root) => { root.querySelectorAll('video[data-poster]').forEach((v) => near.observe(v)); root.querySelectorAll('.film[data-clip]').forEach(film); };
  start(document);
  document.addEventListener('play', (e) => document.querySelectorAll('video').forEach((q) => { if (q !== e.target) q.pause(); }), true);

  /* ---------- the key buttons beside the main clip ---------- */
  document.querySelectorAll('.breakdown').forEach((b) => {
    const fig = b.querySelector('.film'), keys = Array.from(b.querySelectorAll('.keybtn'));
    const mark = (k) => keys.forEach((q) => { q.setAttribute('aria-pressed', q === k); });
    let hold = 0;
    keys.forEach((k) => k.addEventListener('click', () => { mark(k); hold = Date.now() + 700; fig.goto(+k.dataset.at, k.dataset.stop, (k.dataset.marks || '').split(' ')); }));
    // While it plays, the key for that moment opens by itself.
    fig.onmoment = (T) => { if (Date.now() < hold || fig.querySelector('video').paused) return; let k = keys[0]; keys.forEach((q) => { if (T >= +q.dataset.at - 0.03 && +q.dataset.at > +k.dataset.at) k = q; }); if (k.getAttribute('aria-pressed') !== 'true') mark(k); };
    mark(keys[0]);
  });

  // Long sections start closed on a phone and open on a big screen. A link into a closed section opens it.
  if (matchMedia('(min-width: 1000px)').matches) document.querySelectorAll('details[data-wide]').forEach((d) => { d.open = true; });
  const reveal = () => { const t = location.hash && document.getElementById(location.hash.slice(1)); if (!t) return; for (let p = t; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true; t.scrollIntoView(); };
  addEventListener('hashchange', reveal); document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (a && a.getAttribute('href') === location.hash) reveal(); }); const aim = location.hash && document.getElementById(location.hash.slice(1)); if (aim && aim.closest('details')) { reveal(); addEventListener('load', reveal); }

  /* ---------- a player's own swings: pick one. The first is already in the page. ---------- */
  const box = document.getElementById("swings"), mine = box && window.SWINGS && window.SWINGS[box.dataset.player];
  if (mine) {
    const which = box.querySelector(".which"), view = box.querySelector(".view");
    const swing = (s) => {
      view.innerHTML = `<figure class="film you" data-clip="${s.id}" data-stop="hit" data-marks="elbow side" data-stop-name="Contact"><div class="tag"></div><div class="screen"><video src="clips/${s.id}.mp4" poster="img/p/${s.id}_hit.jpg" preload="none" muted playsinline loop controls></video></div><figcaption><p></p></figcaption></figure>`;
      view.querySelector("video").setAttribute("aria-label", s.pick); view.querySelector(".tag").textContent = s.pick; view.querySelector("p").textContent = s.note; start(view);
    };
    if (mine.length > 1) which.replaceChildren(...mine.map((s, i) => { const b = el("button", { class: "pill", type: "button", "aria-pressed": String(!i) }, s.pick); b.addEventListener("click", () => { which.querySelectorAll("button").forEach((q) => q.setAttribute("aria-pressed", q === b)); swing(s); }); return b; }));
  }
})();
