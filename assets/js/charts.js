/* Tiny dependency-free SVG charts: line (with comparison), grouped bars, sparklines.
   Every chart animates in when it scrolls into view and has a hover read-out. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function whenVisible(node, fn) {
    if (reduced || !('IntersectionObserver' in window)) return fn();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { io.disconnect(); fn(); } });
    }, { threshold: 0.25 });
    io.observe(node);
  }

  function drawPath(p, delay = 0, dur = 1600) {
    if (reduced) return;
    const len = p.getTotalLength();
    const dash = p.getAttribute('stroke-dasharray');
    p.style.strokeDasharray = len;
    p.style.strokeDashoffset = len;
    p.getBoundingClientRect();
    p.style.transition = `stroke-dashoffset ${dur}ms cubic-bezier(.4,.1,.2,1) ${delay}ms`;
    p.style.strokeDashoffset = 0;
    if (dash) setTimeout(() => { p.style.transition = 'none'; p.style.strokeDasharray = dash; p.style.strokeDashoffset = 0; }, delay + dur + 20);
  }

  function smooth(pts) {
    if (pts.length < 2) return '';
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const t = 0.18;
      const c1x = p1[0] + (p2[0] - p0[0]) * t, c1y = p1[1] + (p2[1] - p0[1]) * t;
      const c2x = p2[0] - (p3[0] - p1[0]) * t, c2y = p2[1] - (p3[1] - p1[1]) * t;
      d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
    }
    return d;
  }

  function defs(svg) {
    const d = el('defs', {}, svg);
    const g = el('linearGradient', { id: 'gArea', x1: 0, y1: 0, x2: 0, y2: 1 }, d);
    el('stop', { offset: '0', 'stop-color': '#2fd4bd', 'stop-opacity': '.28' }, g);
    el('stop', { offset: '1', 'stop-color': '#2fd4bd', 'stop-opacity': '0' }, g);
  }

  /* ---------- Line chart ---------- */
  function line(host, o) {
    const W = o.width || 900, H = o.height || 340;
    const m = Object.assign({ t: 20, r: 20, b: 34, l: 44 }, o.margin || {});
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label || 'Chart' });
    host.classList.add('chart');
    host.appendChild(svg);
    defs(svg);
    const tip = document.createElement('div');
    tip.className = 'chart-tip';
    host.appendChild(tip);

    const n = o.labels.length;
    const yMin = o.yMin, yMax = o.yMax;
    const x = (i) => m.l + (i / (n - 1)) * (W - m.l - m.r);
    const y = (v) => {
      const f = (v - yMin) / (yMax - yMin);
      return o.invert ? m.t + f * (H - m.t - m.b) : H - m.b - f * (H - m.t - m.b);
    };

    const grid = el('g', { class: 'grid' }, svg);
    const axis = el('g', { class: 'axis' }, svg);
    (o.yTicks || []).forEach((t) => {
      el('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }, grid);
      const tx = el('text', { x: m.l - 10, y: y(t) + 4, 'text-anchor': 'end' }, axis);
      tx.textContent = o.yFormat ? o.yFormat(t) : t;
    });
    const every = o.xEvery || Math.ceil(n / 6);
    o.labels.forEach((lb, i) => {
      if (i % every && i !== n - 1) return;
      if (i !== n - 1 && n - 1 - i < every * 0.6) return;
      const tx = el('text', { x: x(i), y: H - 10, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, axis);
      tx.textContent = o.xFormat ? o.xFormat(lb) : lb;
    });

    const paths = [];
    o.series.forEach((s) => {
      const pts = s.values.map((v, i) => (v == null ? null : [x(i), y(Math.max(yMin, Math.min(yMax, v)))])).filter(Boolean);
      if (s.area) {
        const a = el('path', { class: 'area', d: smooth(pts) + ` L${pts[pts.length - 1][0]},${H - m.b} L${pts[0][0]},${H - m.b} Z` }, svg);
        a.style.opacity = 0;
        paths.push({ area: a });
      }
      const p = el('path', { class: `line ${s.cls}`, d: s.steps ? 'M' + pts.map((q) => q.join(',')).join(' L') : smooth(pts) }, svg);
      if (s.cls === 'before') p.setAttribute('stroke-dasharray', '5 6');
      paths.push({ p, s });
      (s.dots || []).forEach((i) => {
        if (s.values[i] == null) return;
        el('circle', { class: `dot ${s.cls}`, cx: x(i), cy: y(s.values[i]), r: 5 }, svg);
      });
    });

    (o.annotations || []).forEach((a) => {
      const g = el('g', {}, svg);
      const ax = x(a.i), ay = y(a.v);
      el('line', { x1: ax, x2: ax, y1: ay - 12, y2: ay - 34, stroke: '#ff6f61', 'stroke-width': 1, 'stroke-dasharray': '2 3' }, g);
      const t = el('text', { class: 'annot', x: ax, y: ay - 42, 'text-anchor': a.anchor || 'middle' }, g);
      t.textContent = a.text;
      g.style.opacity = 0;
      g.style.transition = 'opacity .6s 1.4s';
      paths.push({ annot: g });
    });

    // hover
    const hl = el('line', { class: 'hover-line', y1: m.t, y2: H - m.b, x1: 0, x2: 0, opacity: 0 }, svg);
    const hd = o.series.map((s) => el('circle', { class: `dot ${s.cls}`, r: 5, opacity: 0 }, svg));
    const hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }, svg);
    const move = (ev) => {
      const r = svg.getBoundingClientRect();
      const px = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) * (W / r.width);
      const i = Math.max(0, Math.min(n - 1, Math.round(((px - m.l) / (W - m.l - m.r)) * (n - 1))));
      hl.setAttribute('x1', x(i)); hl.setAttribute('x2', x(i)); hl.setAttribute('opacity', 1);
      let rows = `<div style="color:var(--muted);margin-bottom:3px">${o.tipLabel ? o.tipLabel(o.labels[i]) : o.labels[i]}</div>`;
      let topY = H;
      o.series.forEach((s, k) => {
        const v = s.values[i];
        if (v == null) { hd[k].setAttribute('opacity', 0); return; }
        hd[k].setAttribute('cx', x(i)); hd[k].setAttribute('cy', y(Math.max(yMin, Math.min(yMax, v)))); hd[k].setAttribute('opacity', 1);
        topY = Math.min(topY, y(Math.max(yMin, Math.min(yMax, v))));
        rows += `<div><span class="sw" style="background:${s.cls === 'after' ? '#2fd4bd' : '#6d7f9c'}"></span>${s.name}: <b>${o.format ? o.format(v) : v}</b></div>`;
      });
      tip.innerHTML = rows;
      tip.style.left = (x(i) / W) * r.width + 'px';
      tip.style.top = (topY / H) * r.height + 'px';
      tip.classList.add('on');
    };
    const out = () => { hl.setAttribute('opacity', 0); hd.forEach((d) => d.setAttribute('opacity', 0)); tip.classList.remove('on'); };
    hit.addEventListener('mousemove', move);
    hit.addEventListener('touchstart', move, { passive: true });
    hit.addEventListener('touchmove', move, { passive: true });
    hit.addEventListener('mouseleave', out);

    whenVisible(host, () => {
      paths.forEach((q, k) => {
        if (q.p) drawPath(q.p, k * 180);
        if (q.area) { q.area.style.transition = 'opacity 1.2s .7s'; q.area.style.opacity = 1; }
        if (q.annot) q.annot.style.opacity = 1;
      });
    });
    return svg;
  }

  /* ---------- Before / after bars ---------- */
  function bars(host, o) {
    const W = o.width || 900, H = o.height || 320;
    const m = { t: 34, r: 10, b: 46, l: 10 };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label || 'Chart' });
    host.classList.add('chart');
    host.appendChild(svg);
    const g = o.groups.length;
    const gw = (W - m.l - m.r) / g;
    const bw = Math.min(70, gw * 0.28);
    const axis = el('g', { class: 'axis' }, svg);
    const anims = [];
    o.groups.forEach((grp, k) => {
      const max = Math.max(grp.before, grp.after);
      const cx = m.l + gw * k + gw / 2;
      [['before', grp.before, cx - bw - 6], ['after', grp.after, cx + 6]].forEach(([cls, v, bx]) => {
        const h = (v / max) * (H - m.t - m.b);
        const r = el('rect', { class: `bar ${cls}`, x: bx, width: bw, y: H - m.b - h, height: h, rx: 6 }, svg);
        const t = el('text', { class: 'val', x: bx + bw / 2, y: H - m.b - h - 10, 'text-anchor': 'middle' }, svg);
        t.textContent = grp.fmt ? grp.fmt(v) : v;
        if (!reduced) {
          r.style.transformOrigin = `${bx}px ${H - m.b}px`;
          r.style.transform = 'scaleY(0)';
          t.style.opacity = 0;
          anims.push(() => {
            r.style.transition = `transform 1s cubic-bezier(.2,.8,.2,1) ${k * 150 + (cls === 'after' ? 200 : 0)}ms`;
            r.style.transform = 'scaleY(1)';
            t.style.transition = `opacity .5s ${k * 150 + 700}ms`;
            t.style.opacity = 1;
          });
        }
      });
      const lb = el('text', { x: cx, y: H - 18, 'text-anchor': 'middle' }, axis);
      lb.textContent = grp.label;
      if (grp.delta) {
        const d = el('text', { class: 'annot', x: cx, y: 16, 'text-anchor': 'middle' }, svg);
        d.textContent = grp.delta;
      }
    });
    whenVisible(host, () => anims.forEach((f) => f()));
    return svg;
  }

  /* ---------- Sparkline (used in KPI tiles and case cards) ---------- */
  function spark(host, values, o = {}) {
    const W = o.width || 300, H = o.height || 60;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    host.appendChild(svg);
    defs(svg);
    const vals = values.filter((v) => v != null);
    const min = o.min ?? Math.min(...vals), max = o.max ?? Math.max(...vals);
    const pad = 4;
    const pts = values.map((v, i) => {
      const f = (v - min) / (max - min || 1);
      return [pad + (i / (values.length - 1)) * (W - pad * 2), o.invert ? pad + f * (H - pad * 2) : H - pad - f * (H - pad * 2)];
    });
    const d = smooth(pts);
    const a = el('path', { d: d + ` L${pts[pts.length - 1][0]},${H} L${pts[0][0]},${H} Z`, fill: 'url(#gArea)' }, svg);
    const p = el('path', { d, fill: 'none', stroke: '#2fd4bd', 'stroke-width': 2, 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }, svg);
    if (o.compare) {
      const cmin = min, cmax = max;
      const cpts = o.compare.map((v, i) => {
        const f = (v - cmin) / (cmax - cmin || 1);
        return [pad + (i / (o.compare.length - 1)) * (W - pad * 2), o.invert ? pad + f * (H - pad * 2) : H - pad - f * (H - pad * 2)];
      });
      el('path', { d: smooth(cpts), fill: 'none', stroke: '#6d7f9c', 'stroke-width': 1.6, 'stroke-dasharray': '4 5', 'vector-effect': 'non-scaling-stroke' }, svg);
    }
    a.style.opacity = 0;
    whenVisible(host, () => {
      drawPath(p, 100, 1400);
      a.style.transition = 'opacity 1s .8s';
      a.style.opacity = 1;
    });
  }

  window.Charts = { line, bars, spark };
})();
