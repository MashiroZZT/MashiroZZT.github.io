(() => {
  const print = document.querySelector('.print-link');
  print.addEventListener('click', () => window.print());
  print.hidden = !window.print;

  const items = [...document.querySelectorAll('.academic-nav a')];
  const sections = items.map((a) => document.querySelector(a.hash));
  function markCurrent() {
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const index = bottom
      ? items.length - 1
      : Math.max(
          0,
          sections.findLastIndex((s) => s.getBoundingClientRect().top < innerHeight * 0.38),
        );
    if (items[index].hasAttribute('aria-current')) return;
    items.forEach((a) => a.removeAttribute('aria-current'));
    items[index].setAttribute('aria-current', 'location');
  }
  addEventListener('scroll', markCurrent, { passive: true });
  addEventListener('resize', markCurrent);
  document.addEventListener('archive-language', markCurrent);
  markCurrent();

  // Rotating point samples around a common axis. The illustration is decorative.
  const canvas = document.querySelector('.helix');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const tau = 2 * Math.PI;
  let width,
    height,
    visible = false,
    last = 0,
    frame,
    spin = 0;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0;
  const colors = ['#9cffe2', '#b7b7ff'];
  const dust = Array.from({ length: 285 }, () => [
    Math.random(),
    Math.random(),
    Math.random() * 1.4,
    Math.random() * tau,
  ]);
  const sprite = (color) => {
    const layer = document.createElement('canvas');
    layer.width = layer.height = 64;
    const g = layer.getContext('2d');
    const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, '#ffffff');
    light.addColorStop(0.06, color);
    light.addColorStop(0.18, color + '60');
    light.addColorStop(0.45, color + '1f');
    light.addColorStop(1, color + '00');
    g.fillStyle = light;
    g.fillRect(0, 0, 64, 64);
    return layer;
  };
  const lights = colors.map(sprite);
  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#bfd4fe';
    for (const [u, v, r, p] of dust) {
      ctx.globalAlpha = 0.48 + 0.38 * Math.sin(p + spin * 1.5);
      ctx.fillRect(u * width, v * height, r, r);
    }
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-0.48 + y * 0.07);
    const W = width * 1.05;
    const radius = height * 0.168;
    const phase = spin + x * 0.5;
    const point = (u, strand, f = 0) => {
      const angle = u * tau * 2.36 + phase + strand * Math.PI + f * 0.056;
      const z = Math.sin(angle);
      const r = radius * (1 + 0.1 * z + f * 0.015);
      return [(u - 0.5) * W + z * radius * 0.31, Math.cos(angle) * r, 0.64 + 0.36 * z];
    };

    // Fine rungs fall behind the brighter strands.
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 50; i++) {
      const a = point(i / 50, 0),
        b = point(i / 50, 1);
      const gradient = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(1, colors[1]);
      ctx.strokeStyle = gradient;
      ctx.globalAlpha = i % 2 ? 0.37 : 0.22;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      ctx.fillStyle = gradient;
      for (let m = 1; m < 13; m++) {
        const t = m / 13;
        ctx.globalAlpha = 0.64;
        ctx.fillRect(a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t, 1.4, 1.4);
      }
    }
    for (let strand = 0; strand < 2; strand++) {
      ctx.fillStyle = colors[strand];
      for (let i = 0; i < 300; i++) {
        const u = i / 300;
        for (let f = -5; f <= 5; f++) {
          const [px, py, depth] = point(u, strand, f);
          const size = (f === 0 ? 2.7 : 1.4) * (0.5 + depth * 0.68);
          ctx.globalAlpha = depth * (1 - Math.abs(f) * 0.15);
          ctx.fillRect(px - size / 2, py - size / 2, size, size);
          if (!f && i % 6 === 0) {
            const r = 5 + depth * (i % 24 ? 10 : 21);
            ctx.drawImage(lights[strand], px - r, py - r, r * 2, r * 2);
          }
        }
      }
    }
    ctx.restore();
  }
  function tick(now) {
    if (now - last >= 32) {
      spin += Math.min(50, now - last) * 0.00033;
      x += (targetX - x) * 0.09;
      y += (targetY - y) * 0.09;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden) return;
    draw();
    if (archive.canMove()) frame = requestAnimationFrame(tick);
  }
  canvas.addEventListener('pointermove', (e) => {
    targetX = (2 * e.offsetX) / width - 1;
    targetY = (2 * e.offsetY) / height - 1;
  });
  canvas.addEventListener('pointerleave', () => {
    targetX = targetY = 0;
  });
  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);
    update();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(canvas);
  document.addEventListener('motionchange', update);
  document.addEventListener('visibilitychange', update);
})();
