(() => {
  const { text, canMove } = archive;
  const hero = document.querySelector('.hero');
  const scenery = hero.querySelector('.scenery');
  const scenes = [...scenery.querySelectorAll('.scene')];
  const switcher = hero.querySelector('.scene-switch');
  const caption = hero.querySelector('.scene-location');
  const places = [
    ['lofoten', 'Lofoten, Norway', '挪威 · 罗弗敦', '68.20° N   13.60° E'],
    ['seattle', 'Seattle, USA', '美国 · 西雅图', '47.61° N   122.33° W'],
    ['new-york', 'New York, USA', '美国 · 纽约', '40.71° N   74.01° W'],
  ];
  let current = 0;
  let target = 0;
  function describe() {
    const [slug, en, zh, coords] = places[current];
    caption.href = 'places/' + slug + '/';
    caption.querySelector('.scene-title').textContent = text(en, zh);
    caption.querySelector('.scene-coords').textContent = coords;
    switcher.querySelector('b').textContent = String(current + 1).padStart(2, '0');
    switcher.style.setProperty('--progress', current * 100 + '%');
  }
  function load(image) {
    if (!image.hasAttribute('src')) {
      for (const source of image.parentNode.querySelectorAll('source[data-srcset]')) {
        source.srcset = source.dataset.srcset;
      }
      image.src = image.dataset.src;
    }
    return image.decode();
  }
  // Keep the previous exposure opaque underneath a soft wipe. The incoming
  // landscape is decoded before it becomes visible, even on a slow connection.
  let exposure;
  function settle() {
    if (!exposure) return;
    const { from, to, animation } = exposure;
    exposure = null;
    animation.cancel();
    from.classList.remove('backdrop');
    to.classList.remove('incoming');
    to.style.maskImage = '';
  }
  function dissolve(from, to, forward) {
    settle();
    from.classList.remove('current');
    to.classList.add('current');
    if (!canMove() || !to.animate) return;
    from.classList.add('backdrop');
    to.classList.add('incoming');
    const direction = forward ? 1 : -1;
    to.style.maskImage = 'linear-gradient(' + (forward ? '100' : '260') + 'deg,#000 31%,transparent 69%)';
    const animation = to.animate(
      [
        {
          maskPosition: forward ? '100% 0' : '0% 0',
          opacity: 0,
          transform: 'translateX(' + direction * 3 + '%) scale(1.085)',
        },
        { opacity: 1, offset: 0.29 },
        { maskPosition: forward ? '0% 0' : '100% 0', opacity: 1, transform: 'none' },
      ],
      { duration: 1350, easing: 'cubic-bezier(.53,.07,.13,1)', fill: 'both' },
    );
    exposure = { from, to, animation };
    animation.onfinish = () => {
      if (exposure?.animation === animation) settle();
    };
  }
  document.addEventListener('motionchange', () => {
    if (!canMove()) settle();
  });
  async function change(step) {
    const next = (target + step + scenes.length) % scenes.length;
    target = next;
    try {
      await load(scenes[next]);
    } catch {
      if (next === target) target = current;
      return;
    }
    // Ignore a decode that finished after the next gesture.
    if (target !== next || next === current) return;
    dissolve(scenes[current], scenes[next], step > 0);
    current = next;
    if (canMove())
      caption.animate(
        [
          { opacity: 0.3, translate: '0 5px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 450 },
      );
    describe();
  }
  switcher.hidden = false;
  describe();
  document.addEventListener('archive-language', describe);
  switcher.querySelectorAll('button').forEach((button) => {
    const step = Number(button.dataset.scene);
    button.addEventListener('click', () => change(step));
    button.addEventListener('pointerenter', () => {
      if (navigator.connection?.saveData) return;
      const next = (current + step + scenes.length) % scenes.length;
      load(scenes[next]).catch(() => {});
    });
  });
  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || document.querySelector('dialog[open], .menu-open'))
      return;
    if (hero.querySelector('.hero-controls').inert || hero.getBoundingClientRect().bottom < innerHeight * 0.65)
      return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      change(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  // Suppress a horizontal fling so the very next tap still reaches the navigation.
  // Vertical drags and pinch zoom remain native.
  archive.handleTouchDrag(hero);
  let swipe;
  hero.addEventListener(
    'touchstart',
    (event) => {
      swipe = event.touches.length === 1 ? event.touches[0] : null;
    },
    { passive: true },
  );
  hero.addEventListener('touchend', (event) => {
    if (!swipe || hero.querySelector('.hero-controls').inert) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipe.clientX;
    if (Math.abs(dx) > Math.max(55, Math.abs(touch.clientY - swipe.clientY) * 1.8)) change(dx < 0 ? 1 : -1);
    swipe = null;
  });
  hero.addEventListener('touchcancel', () => {
    swipe = null;
  });
  if (!navigator.connection?.saveData) {
    addEventListener(
      'load',
      () => {
        const defer = window.requestIdleCallback || ((fn) => setTimeout(fn, 800));
        // Keep two extra 4K decodes off the initial scroll path.
        defer(() => {
          if (scenes[0].currentSrc.endsWith('-4k.avif')) return;
          scenes.slice(1).forEach((img) => load(img).catch(() => {}));
        });
      },
      { once: true },
    );
  }

  // Draw just the night sky. Work in CSS pixels and bound the backing store on high-DPI screens.
  const canvas = hero.querySelector('.sky');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const pointer = { x: 0, y: 0, inside: false, amount: 0 };
  const random = (a, b) => a + (b - a) * Math.random();
  const tau = 2 * Math.PI;
  let w, h, stars;
  const meteors = [];
  let visible = false,
    frame = 0,
    previous = 0,
    age = 0,
    nextMeteor = 1.35;
  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height || (width === w && height === h)) return;
    w = width;
    h = height;
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(2100000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    stars = Array.from({ length: Math.min(220, Math.ceil((w * h) / 5400)) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: random(0.38, 1.15),
      depth: random(0.25, 1),
      phase: Math.random() * tau,
      rate: random(0.6, 2.1),
    }));
    composeSky();
    meteors.length = 0;
    update();
  }
  function drawMeteor({ x, y, start, length }) {
    const t = (age - start) / 1.25;
    const endX = x - length * t,
      endY = y + length * 0.52 * t;
    const tail = length * 0.52 * Math.sin(t * Math.PI);
    const light = ctx.createLinearGradient(endX, endY, endX + tail, endY - tail * 0.52);
    light.addColorStop(0, '#fff');
    light.addColorStop(0.18, '#b4f7ff9e');
    light.addColorStop(1, '#99dcff00');
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.86;
    ctx.strokeStyle = light;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(endX + tail, endY - tail * 0.52);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(endX, endY, 1.5, 0, tau);
    ctx.fill();
  }
  const shot = typeof journey === 'undefined' ? { progress: 0 } : journey;
  const smooth = (low, high, t) => {
    const a = Math.max(0, Math.min(1, (t - low) / (high - low)));
    return a * a * (3 - 2 * a);
  };
  // Both crops show the same two folds above Flakstad. Trace them once in
  // landscape coordinates so the light stays on the photograph as it resizes.
  const ribbons = [
    [
      [0.185, 0.298], [0.23, 0.4], [0.302, 0.475], [0.398, 0.556],
      [0.475, 0.599], [0.548, 0.632], [0.58, 0.674], [0.63, 0.706],
      [0.647, 0.746],
    ],
    [
      [0.548, 0.63], [0.584, 0.594], [0.628, 0.572], [0.659, 0.601],
      [0.698, 0.592], [0.727, 0.563], [0.754, 0.46], [0.775, 0.358],
      [0.838, 0.253], [0.88, 0.129], [0.926, -0.04],
    ],
  ];
  const ray = document.createElement('canvas');
  ray.width = 24;
  ray.height = 168;
  const brush = ray.getContext('2d');
  const color = brush.createLinearGradient(0, 0, 0, 168);
  ['#427ff800', '#4ac7e719', '#59fde755', '#6effbfa9', '#b2ffdfdf', '#31f8c400'].forEach((c, i) =>
    color.addColorStop([0, 0.28, 0.6, 0.82, 0.88, 1][i], c),
  );
  brush.fillStyle = color;
  brush.fillRect(0, 0, ray.width, ray.height);
  // Overlapping feathered rays avoid a comb of hard stripes on the soft sky.
  const feather = brush.createLinearGradient(0, 0, ray.width, 0);
  feather.addColorStop(0, '#0000');
  feather.addColorStop(0.5, '#000');
  feather.addColorStop(1, '#0000');
  brush.globalCompositeOperation = 'destination-in';
  brush.fillStyle = feather;
  brush.fillRect(0, 0, ray.width, ray.height);
  let rays = [],
    curtains = 1;
  function composeSky() {
    const tall = matchMedia('(max-aspect-ratio: 4/5)').matches;
    // The portrait file keeps the full height and columns 1869–3765 of 5059.
    const ratio = tall ? 2 / 3 : 16 / 9;
    const iw = Math.max(w, h * ratio),
      ih = iw / ratio;
    const [x, y] = getComputedStyle(scenes[0])
      .objectPosition.split(' ')
      .map((n) => parseFloat(n) * 0.01);
    const full = tall ? iw * (5059 / 1897) : iw;
    const left = (w - iw) * x - (tall ? iw * (1869 / 1897) : 0);
    const width = Math.max(1, full / 870);
    rays = [];
    for (const points of ribbons) {
      const end = points.length - 1;
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1],
          [bx, by] = points[i];
        const steps = Math.ceil((full * (bx - ax)) / width);
        for (let j = 0; j < steps; j++) {
          const t = j / steps,
            u = ax + (bx - ax) * t;
          const xx = left + full * u;
          if (xx < 0 || xx > w) continue;
          const v = ay + (by - ay) * t;
          const taper =
            smooth(points[0][0], points[1][0], u) * (1 - smooth(points[end - 1][0], points[end][0], u));
          rays.push({
            x: xx,
            y: (h - ih) * y + ih * v,
            u,
            length: ih * 0.19,
            weight: random(0.065, 0.104) * taper,
            width: width * 6,
          });
        }
      }
    }
  }
  function aurora(delta, p) {
    curtains += ((current === 0 ? 1 : 0) - curtains) * Math.min(1, delta * 4);
    const level = curtains * (1 - smooth(0, 0.22, p));
    if (level < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of rays) {
      const flow = Math.sin(r.u * 35 + age * 0.88);
      const ripple = Math.cos(r.u * 95 - age * 1.38 + 1.4 * flow);
      const length = r.length * (1 + 0.24 * ripple + 0.3 * flow + 0.12 * Math.sin(271 * r.u + age * 2));
      const edge = r.y + r.length * (flow * 0.072 + ripple * 0.025);
      ctx.globalAlpha = level * r.weight * (0.69 + 0.31 * Math.cos(r.u * 170 - age * 2.7 + 3 * ripple));
      ctx.drawImage(ray, r.x - r.width / 2, edge - length * 0.87, r.width, length);
    }
    ctx.restore();
  }
  // Spiral the points onto the four rails. A point's path is a function of
  // scroll position, so a direction change retraces exactly the same curve.
  // Group the 384 spark trails by tint and stroke weight. A whole group can
  // share one canvas path while each point follows its own trajectory.
  const sparkGroups = ['#adfbf2', '#ffdab5', '#b5c6ff', '#9dcfff', '#85ffcb'].flatMap((tint) =>
    [0.43, 0.75, 1.05].map((weight) => ({ tint, weight, points: [] })),
  );
  for (let i = 0; i < 384; i++) {
    const group = sparkGroups[i % sparkGroups.length];
    group.points.push({
      side: i % 4,
      u: (i * 0.61803399) % 1,
      depth: Math.random(),
      reach: random(0.16, 1.04),
      size: group.weight / 0.54 + random(-0.23, 0.23),
    });
  }
  // Batch the 180 graduated marks into two strokes with fixed unit vectors.
  const graduations = [[], []];
  for (let i = 0; i < 180; i++) {
    const major = i % 15 === 0,
      angle = (i * tau) / 180;
    graduations[Number(major)].push({
      x: Math.cos(angle),
      y: Math.sin(angle),
      length: major ? 22 : i % 5 === 0 ? 12 : 4,
    });
  }
  function focusing(p) {
    const { x, y, w: width, h: height, dw, dh, wipe } = shot;
    const cx = x + width / 2,
      cy = y + height / 2;
    const exposure = smooth(0.12, 0.41, p) * (1 - smooth(0.68, 0.93, p));
    ctx.save();
    ctx.translate(cx, cy);
    const radius = Math.hypot(width, height) * 0.502;
    ctx.lineWidth = 0.8;
    if (exposure > 0.002) {
      // Graduated lens ring and two arcs counter-rotate behind the picture.
      ctx.save();
      ctx.rotate(1.56 * p);
      ctx.strokeStyle = '#9cf7ef';
      ctx.globalAlpha = 0.32 * exposure;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, tau);
      ctx.moveTo(radius + 18, 0);
      ctx.arc(0, 0, radius + 18, 0, tau);
      ctx.stroke();
      graduations.forEach((marks, major) => {
        const r = radius + 4;
        ctx.globalAlpha = exposure * (major ? 0.9 : 0.44);
        ctx.strokeStyle = major ? '#fff5dd' : '#9dffeb';
        ctx.lineWidth = major ? 1.6 : 1;
        ctx.beginPath();
        for (const { x, y, length } of marks) {
          ctx.moveTo(x * r, y * r);
          ctx.lineTo(x * (r + length), y * (r + length));
        }
        ctx.stroke();
      });
      ctx.strokeStyle = '#9cf7ef';
      ctx.rotate(-4.5 * p);
      const outer = radius + Math.min(w, h) * 0.104;
      ctx.globalAlpha = 0.36 * exposure;
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, outer, 0, 1.76);
        ctx.stroke();
        ctx.fillStyle = '#adffe5';
        ctx.fillRect(outer - 2, -2, 4, 4);
        ctx.rotate(tau / 3);
      }
      ctx.restore();
      for (const { points, tint, weight } of sparkGroups) {
        ctx.strokeStyle = ctx.fillStyle = tint;
        ctx.lineWidth = weight;
        ctx.beginPath();
        for (const s of points) {
          const f = 1 - smooth(0.18 + 0.27 * s.depth, 0.72 + 0.15 * s.depth, p);
          const side = s.side;
          const tx = (side < 2 ? side - 0.5 : s.u - 0.5) * (width + 16);
          const ty = (side >= 2 ? side - 2.5 : s.u - 0.5) * (height + 16);
          const angle = f * 0.51 * s.depth;
          const zoom = 1 + f * (s.reach * 1.64);
          const cos = zoom * Math.cos(angle),
            sin = zoom * Math.sin(angle);
          const X = tx * cos - ty * sin,
            Y = ty * cos + tx * sin;
          if (X < -cx - 32 || X > w - cx + 32 || Y < -cy - 32 || Y > h - cy + 32) continue;
          if (Math.abs(X) < width / 2 && Math.abs(Y) < height / 2) continue;
          ctx.globalAlpha = exposure * (0.39 + 0.53 * s.depth);
          ctx.fillRect(X - 1, Y - 1, s.size, s.size);
          if (f === 0 || f === 1) continue;
          const length = 0.15 * f * (1 - f) * s.reach;
          ctx.moveTo(X, Y);
          ctx.lineTo(X + length * (X - Y * 0.45), Y + length * (Y + X * 0.45));
        }
        ctx.globalAlpha = exposure * 0.66;
        ctx.stroke();
      }
    }
    const lock = smooth(0.18, 0.56, p);
    ctx.strokeStyle = '#a0ffe6';
    ctx.lineWidth = 1.7;
    ctx.globalAlpha = lock;
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const a = sx * (width / 2 + 11 + 24 * (1 - lock)),
          b = sy * (height / 2 + 11 + 24 * (1 - lock));
        ctx.beginPath();
        ctx.moveTo(a - sx * 22, b);
        ctx.lineTo(a, b);
        ctx.lineTo(a, b - sy * 22);
        ctx.stroke();
      }
    // The light follows exactly the same diagonal as the portrait reveal.
    if (wipe > 0 && wipe < 1) {
      ctx.beginPath();
      ctx.rect(-width / 2, -height / 2, width, height);
      ctx.clip();
      const line = (1.2 * wipe - 0.6) * dw;
      ctx.translate(line, 0);
      ctx.rotate(Math.atan((0.2 * dw) / dh));
      const beam = ctx.createLinearGradient(-33, 0, 42, 0);
      beam.addColorStop(0, '#a6f6ff00');
      beam.addColorStop(0.43, '#66ffe595');
      beam.addColorStop(0.45, '#fffeed8c');
      beam.addColorStop(1, '#ffc77600');
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = beam;
      ctx.fillRect(-33, -height, 75, height * 2);
      ctx.fillStyle = '#e4ffff';
      ctx.globalAlpha = 0.97;
      ctx.fillRect(-0.8, -height, 1.6, height * 2);
      const glint = ctx.createRadialGradient(0, 0, 0, 0, 0, 37);
      glint.addColorStop(0, '#ffffff');
      glint.addColorStop(0.13, '#a3fff6aa');
      glint.addColorStop(1, '#64ddff00');
      ctx.translate(0, (wipe - 0.5) * height * 0.78);
      ctx.scale(1.7, 0.7);
      ctx.fillStyle = glint;
      ctx.fillRect(-37, -37, 74, 74);
    }
    ctx.restore();
  }
  // While a scroll is in flight, fade the existing aurora layer. The lens is
  // painted only when its geometry changes, even if we stop halfway through.
  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (!archive.scrolling() && !shot.pending && now - previous >= 1000 / 32) draw(now);
  }
  function syncSky(now) {
    if (!visible || !canMove() || document.hidden) return;
    const p = shot.progress;
    if (p < 0.15) {
      canvas.style.opacity = 1 - smooth(0.01, 0.15, p);
      if (!frame) {
        draw(now);
        frame = requestAnimationFrame(paint);
      }
    } else {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      canvas.style.opacity = smooth(0.15, 0.25, p);
      draw(now);
    }
  }
  shot.onMove = syncSky;
  function draw(now) {
    const p = shot.progress;
    const delta = Math.min(0.1, (now - previous) / 1000);
    age += delta;
    previous = now;
    pointer.amount += ((pointer.inside ? 1 : 0) - pointer.amount) * delta * 6;
    const drift = pointer.amount * (1 - smooth(0.03, 0.22, p));
    const dx = (pointer.x / w - 0.5) * drift * 21;
    const dy = (pointer.y / h - 0.5) * drift * 16;
    ctx.clearRect(0, 0, w, h);
    if (p < 0.15) aurora(delta, p);
    ctx.fillStyle = '#edfcff';
    const near = [];
    for (const star of stars) {
      const x = star.x + star.depth * dx;
      const y = star.y + star.depth * dy;
      const inFrame = p < 1 && x > shot.x && x < shot.x + shot.w && y > shot.y && y < shot.y + shot.h;
      const shine = inFrame ? 1 - smooth(0.065, 0.24, p) : 1;
      if (!shine) continue;
      const flicker = (1 + Math.sin(star.phase + star.rate * age)) * 0.5;
      const sky = y < h * (current === 0 ? 0.64 : 0.16) && current !== 1;
      const dist = drift > 0.01 ? Math.hypot(x - pointer.x, y - pointer.y) : Infinity;
      const pull = Math.max(0, 1 - dist / 155) * drift;
      if (pull > 0.08) near.push({ x, y, pull });
      if (!sky && !pull) continue;
      ctx.globalAlpha = shine * Math.min(1, (sky ? flicker * 0.79 : 0) + pull);
      ctx.beginPath();
      ctx.arc(x, y, star.r * (0.75 + 0.5 * flicker) + 1.05 * pull, 0, tau);
      ctx.fill();
      if (sky && flicker > 0.94 && star.r > 1) {
        const size = (flicker - 0.94) * 90;
        ctx.globalAlpha = 0.56 * shine;
        ctx.fillRect(x - 0.35, y - size, 0.7, size * 2);
        ctx.fillRect(x - size, y - 0.35, size * 2, 0.7);
      }
    }
    // Connect stars around the pointer.
    ctx.strokeStyle = '#c4fff6';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < near.length; i++) {
      const a = near[i];
      for (let j = 0; j < i; j++) {
        const b = near[j];
        const distance = Math.hypot(b.x - a.x, b.y - a.y);
        if (distance > 104) continue;
        ctx.globalAlpha = (1 - distance / 114) * Math.min(a.pull, b.pull);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    if (age > nextMeteor && current !== 1) {
      meteors.push({
        x: random(0.36, 0.8) * w,
        y: random(0.02, 0.16) * h,
        start: age,
        length: Math.min(w * 0.25, 265),
      });
      nextMeteor = age + random(5, 11);
    }
    while (meteors.length && age - meteors[0].start > 1.25) meteors.shift();
    if (p < 0.15) for (const meteor of meteors) drawMeteor(meteor);
    if (p >= 0.15 && p < 1) focusing(p);
  }
  function update() {
    if (canMove() && visible && !document.hidden) syncSky(performance.now());
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      canvas.style.opacity = '';
      ctx.clearRect(0, 0, w, h);
    }
  }
  // A tap in the open sky triggers a shooting star, even without a mouse.
  hero.addEventListener('click', (e) => {
    if (!canMove() || e.target.closest('a,button') || meteors.length >= 4) return;
    const y = e.clientY - hero.getBoundingClientRect().top;
    const length = Math.min(320, w * 0.37);
    meteors.push({ x: e.clientX + length * 0.28, y: y - length * 0.146, start: age, length });
  });
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || shot.progress >= 0.15 || !canMove() || e.target.closest('a,button')) {
      pointer.inside = false;
      return;
    }
    pointer.x = e.clientX;
    // The animated cover is pinned to the viewport until the portrait lands.
    pointer.y = document.documentElement.classList.contains('journey')
      ? e.clientY
      : e.clientY - hero.getBoundingClientRect().top;
    pointer.inside = true;
  });
  hero.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });
  resize();
  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    update();
  }).observe(hero);
  document.addEventListener('motionchange', update);
  document.addEventListener('visibilitychange', update);
})();
