(() => {
  const { text, canMove } = archive;
  // One moving index for the desktop navigation. Only measure when the
  // navigation reflows, including after font loading and language changes.
  const nav = document.getElementById('navigation');
  const links = [...nav.querySelectorAll('a')];
  const guide = document.createElement('span');
  guide.className = 'nav-guide';
  guide.setAttribute('aria-hidden', 'true');
  nav.append(guide);
  const centers = new Map();
  let pointing;
  function alignGuide() {
    const target = pointing || nav.querySelector('a:focus-visible') || nav.querySelector('[aria-current]');
    const x = centers.get(target);
    if (x !== undefined) guide.style.transform = 'translate3d(' + x + 'px, 0, 0)';
  }
  function measureLinks() {
    if (!nav.offsetWidth) return;
    for (const link of links) centers.set(link, link.offsetLeft + link.offsetWidth / 2);
    alignGuide();
  }
  for (const link of links) {
    link.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      pointing = link;
      alignGuide();
    });
  }
  nav.addEventListener('pointerleave', () => {
    pointing = null;
    alignGuide();
  });
  nav.addEventListener('focusin', (event) => {
    if (event.target.matches(':focus-visible')) pointing = null;
    alignGuide();
  });
  nav.addEventListener('focusout', alignGuide);
  new ResizeObserver(measureLinks).observe(nav);
  new MutationObserver(alignGuide).observe(nav, { subtree: true, attributeFilter: ['aria-current'] });
  document.addEventListener('archive-language', measureLinks);

  // The decorative gradient follows the translated name without splitting its letters.
  function syncSchoolNames() {
    for (const name of document.querySelectorAll('.life-chapter h4 span')) {
      name.dataset.light = name.textContent;
    }
  }
  syncSchoolNames();
  document.addEventListener('archive-language', syncSchoolNames);

  // Don't start a one-second photo zoom for every image crossing the pointer.
  const passing = new Set();
  for (const link of document.querySelectorAll('.life-chapter, .photo-link')) {
    link.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !archive.scrolling()) return;
      link.classList.add('passing');
      passing.add(link);
    });
  }
  document.addEventListener('archive-scrollend', () => {
    for (const link of passing) link.classList.remove('passing');
    passing.clear();
  });

  const hero = document.querySelector('.hero');
  const scenery = hero.querySelector('.scenery');
  const scenes = [...scenery.querySelectorAll('.scene')];
  const switcher = hero.querySelector('.scene-switch');
  const chart = hero.querySelector('.polar-chart');
  const polaris = chart.querySelector('.north-star');
  function labelStars(show) {
    chart.classList.toggle('charted', show);
    polaris.setAttribute('aria-pressed', String(show));
    const action = show ? text('Hide star names', '隐藏星名') : text('Show star names in Ursa Minor', '显示小熊座星名');
    polaris.title = action;
    polaris.setAttribute(
      'aria-label',
      show ? text('Ursa Minor · Polaris, Yildun, Kochab, Pherkad', '小熊座 · 北极星、勾陈二、北极二、北极一') : action,
    );
  }
  polaris.addEventListener('click', () => labelStars(!chart.classList.contains('charted')));
  polaris.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') labelStars(false);
  });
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
    chart.classList.toggle('daylight', current !== 0);
    polaris.disabled = current !== 0;
    labelStars(current === 0 && chart.classList.contains('charted'));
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
    skyReady = false;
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
  const lens = createLens(hero.querySelector('.lens'));
  const ctx = canvas.getContext('2d');
  let skyReady = false;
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
      link: 0,
    }));
    skyReady = false;
    lens.resize({ w, h, ratio, stars });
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
  function aurora(delta) {
    curtains += ((current === 0 ? 1 : 0) - curtains) * Math.min(1, delta * 4);
    const level = curtains;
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
      lens.hide();
      canvas.style.opacity = 1 - smooth(0.01, 0.15, p);
      if (!skyReady) draw(now);
      if (!frame) frame = requestAnimationFrame(paint);
    } else {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      canvas.style.opacity = 0;
      lens.show(shot, now / 1000, current, smooth(0.15, 0.25, p));
    }
  }
  shot.onMove = syncSky;
  function draw(now) {
    // Cache a full-strength sky. Only its CSS opacity changes while scrolling.
    skyReady = true;
    const delta = Math.min(0.1, (now - previous) / 1000);
    age += delta;
    previous = now;
    pointer.amount += ((pointer.inside ? 1 : 0) - pointer.amount) * delta * 6;
    const drift = pointer.amount;
    const dx = (pointer.x / w - 0.5) * drift * 21;
    const dy = (pointer.y / h - 0.5) * drift * 16;
    ctx.clearRect(0, 0, w, h);
    aurora(delta);
    ctx.fillStyle = '#edfcff';
    const near = [];
    for (const star of stars) {
      const x = star.x + star.depth * dx;
      const y = star.y + star.depth * dy;
      const flicker = (1 + Math.sin(star.phase + star.rate * age)) * 0.5;
      const sky = y < h * (current === 0 ? 0.64 : 0.16) && current !== 1;
      const dist = drift > 0.01 ? Math.hypot(x - pointer.x, y - pointer.y) : Infinity;
      const pull = Math.max(0, 1 - dist / 155) * drift;
      if (pull > 0.08 || star.link) near.push({ x, y, pull, star });
      if (!sky && !pull) continue;
      ctx.globalAlpha = Math.min(1, (sky ? flicker * 0.79 : 0) + pull);
      ctx.beginPath();
      ctx.arc(x, y, star.r * (0.75 + 0.5 * flicker) + 1.05 * pull, 0, tau);
      ctx.fill();
      if (sky && flicker > 0.94 && star.r > 1) {
        const size = (flicker - 0.94) * 90;
        ctx.globalAlpha = 0.56;
        ctx.fillRect(x - 0.35, y - size, 0.7, size * 2);
        ctx.fillRect(x - size, y - 0.35, size * 2, 0.7);
      }
    }
    // Trace two short branches like the Little Dipper, fading between neighbours.
    const tracing = pointer.inside && document.documentElement.classList.contains('cursor-on');
    near.sort((a, b) => b.pull - a.pull);
    ctx.strokeStyle = '#d9fffb';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < near.length; i++) {
      const a = near[i];
      const strength = tracing && i < 2 ? smooth(0.08, 0.35, a.pull) : 0;
      a.star.link += (strength - a.star.link) * Math.min(1, delta * 10);
      if (a.star.link < 0.01) a.star.link = 0;
      if (!a.star.link || !a.pull) continue;
      ctx.globalAlpha = 0.6 * a.star.link * a.pull;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(pointer.x, pointer.y);
      ctx.stroke();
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
    for (const meteor of meteors) drawMeteor(meteor);
  }
  function update() {
    if (canMove() && visible && !document.hidden) syncSky(performance.now());
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      canvas.style.opacity = 0;
      lens.hide();
      if (!canMove()) {
        skyReady = false;
        ctx.clearRect(0, 0, w, h);
      }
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
    if (e.pointerType !== 'mouse' || e.buttons || shot.progress >= 0.15 || !canMove() || e.target.closest('a,button')) {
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
