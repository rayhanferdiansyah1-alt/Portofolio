/* Compatibility filename: this file contains only Canvas 2D, with no 3D imports. */
(() => {
  'use strict';
  const hero = document.querySelector('.hero');
  const host = hero?.querySelector('.hero-sculpture');
  if (!host || host.querySelector('canvas')) return;

  // Customize these values; coordinates are generated responsively.
  const CONFIG = {
    desktopNodes: 28,
    mobileNodes: 18,
    connectionDistance: 220, // CSS pixels; automatically limited on narrow screens
    hoverRadius: 180,        // CSS pixels around the pointer
    driftAmplitude: 4,       // maximum idle displacement, in CSS pixels
    driftPeriod: 50,         // seconds for a full, very slow idle cycle
    idleMotion: true,        // false = entirely static positions, hover still works
    fps: 30,
    maxDpr: 1.5,
    seed: 27,
    baseLineOpacity: 0.32,
    hoverLineOpacity: 0.66,
    nodeRadius: 2.8,
    // Optional normalized positions [x, y], each coordinate between 0 and 1.
    // An empty array uses a generated layout; e.g. [[0.2, 0.3], [0.5, 0.6]].
    nodePositions: []
  };

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 700px)');
  const pointer = { x: -10000, y: -10000 };
  let width = 0, height = 0, nodes = [], edges = [];
  let frame = 0, last = 0, elapsed = 0, visible = false, suspended = false;
  let accent = '#4A9EAF';
  const active = () => visible && !document.hidden && !suspended;
  const moving = () => CONFIG.idleMotion && !motion.matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function build() {
    const bounds = host.getBoundingClientRect();
    width = bounds.width; height = bounds.height;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#4A9EAF';
    let seed = CONFIG.seed >>> 0;
    const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
    const fixed = CONFIG.nodePositions;
    const count = fixed.length || (mobile.matches ? CONFIG.mobileNodes : CONFIG.desktopNodes);
    // A bounded cluster with stable relationships, not a field of particles.
    // The golden-angle distribution avoids both a visible grid and clumps.
    nodes = Array.from({ length: count }, (_, i) => {
      const angle = i * 2.399963229728653;
      const radius = Math.sqrt((i + 0.5) / count) * 0.43;
      const x = fixed.length ? clamp(fixed[i][0], 0, 1) : 0.5 + Math.cos(angle) * radius;
      const y = fixed.length ? clamp(fixed[i][1], 0, 1) : 0.5 + Math.sin(angle) * radius;
      return { baseX: 12 + x * (width - 24), baseY: 12 + y * (height - 24),
        phase: random() * Math.PI * 2, radius: CONFIG.nodeRadius + (i % 7 === 0 ? 1 : 0) };
    });
    edges = [];
    const edgeKeys = new Set();
    const distance = (i, j) => Math.hypot(nodes[i].baseX - nodes[j].baseX, nodes[i].baseY - nodes[j].baseY);
    const connect = (i, j) => {
      const key = [Math.min(i, j), Math.max(i, j)].join(':');
      if (edgeKeys.has(key)) return;
      edgeKeys.add(key);
      edges.push({ a: i, b: j, opacity: CONFIG.baseLineOpacity });
    };
    // First connect the cluster with a minimum spanning tree, then add short
    // neighboring relationships. Every auto-generated node belongs to one graph.
    if (nodes.length) {
      const connected = new Set([0]);
      while (connected.size < nodes.length) {
        let best = null;
        for (const i of connected) for (let j = 0; j < nodes.length; j++) {
          if (connected.has(j)) continue;
          const d = distance(i, j);
          if (!best || d < best.d) best = { i, j, d };
        }
        connect(best.i, best.j); connected.add(best.j);
      }
    }
    nodes.forEach((node, i) => {
      nodes.map((other, j) => ({ j, d: distance(i, j) }))
        .filter(edge => edge.j !== i && edge.d <= CONFIG.connectionDistance)
        .sort((a, b) => a.d - b.d).slice(0, 2)
        .forEach(edge => connect(i, edge.j));
    });
    draw();
    start();
  }
  function distanceToSegment(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = clamp(((pointer.x - a.x) * dx + (pointer.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(pointer.x - (a.x + dx * t), pointer.y - (a.y + dy * t));
  }
  function draw() {
    ctx.clearRect(0, 0, width, height);
    const phase = elapsed / 1000 * Math.PI * 2 / CONFIG.driftPeriod;
    const amplitude = motion.matches || !CONFIG.idleMotion ? 0 : CONFIG.driftAmplitude;
    for (const n of nodes) {
      n.x = n.baseX + Math.sin(phase + n.phase) * amplitude;
      n.y = n.baseY + Math.cos(phase * 0.8 + n.phase) * amplitude;
    }
    ctx.strokeStyle = accent; ctx.fillStyle = accent; ctx.lineWidth = 1;
    for (const e of edges) {
      const a = nodes[e.a], b = nodes[e.b];
      const proximity = Math.max(0, 1 - distanceToSegment(a, b) / CONFIG.hoverRadius);
      ctx.globalAlpha = e.opacity + proximity * (CONFIG.hoverLineOpacity - e.opacity);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (const n of nodes) {
      const proximity = Math.max(0, 1 - Math.hypot(pointer.x - n.x, pointer.y - n.y) / CONFIG.hoverRadius);
      ctx.globalAlpha = 0.85 + proximity * 0.15;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function tick(now) {
    frame = 0;
    if (!active()) { last = 0; return; }
    if (!last || now - last >= 1000 / CONFIG.fps) {
      if (last && moving()) elapsed += Math.min(now - last, 100);
      last = now; draw();
    }
    if (moving()) frame = requestAnimationFrame(tick);
  }
  function start() { if (active() && !frame) frame = requestAnimationFrame(tick); }
  function stop() { cancelAnimationFrame(frame); frame = 0; last = 0; }
  function sync() { stop(); if (active()) { draw(); if (moving()) start(); } }
  hero.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const rect = host.getBoundingClientRect();
    pointer.x = event.clientX - rect.left; pointer.y = event.clientY - rect.top;
    last = 0; start();
  }, { passive: true });
  function clearPointer() { pointer.x = pointer.y = -10000; last = 0; start(); }
  hero.addEventListener('pointerleave', clearPointer);
  window.addEventListener('scroll', clearPointer, { passive: true });
  const visibilityObserver = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting; sync();
  });
  visibilityObserver.observe(hero);
  new ResizeObserver(build).observe(host);
  motion.addEventListener('change', sync);
  mobile.addEventListener('change', build);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { suspended = true; stop(); });
  window.addEventListener('pageshow', () => { suspended = false; sync(); });
  build();
})();
