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
    if (!image.hasAttribute('src')) image.src = image.dataset.src;
    return image.decode();
  }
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
    scenes[current].classList.remove('current');
    current = next;
    scenes[current].classList.add('current');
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
    button.addEventListener('click', () => change(Number(button.dataset.scene)));
  });
  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || document.querySelector('dialog[open], .menu-open'))
      return;
    if (hero.getBoundingClientRect().bottom < innerHeight * 0.65) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      change(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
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
    if (!swipe) return;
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
        defer(() => scenes.slice(1).forEach((img) => load(img).catch(() => {})));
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
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const ratio = Math.min(1.6, devicePixelRatio, Math.sqrt(1900000 / (w * h)));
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
    meteors.length = 0;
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
  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (now - previous < 1000 / 32) return;
    const delta = Math.min(0.1, (now - previous) / 1000);
    age += delta;
    previous = now;
    pointer.amount += ((pointer.inside ? 1 : 0) - pointer.amount) * delta * 6;
    const drift = pointer.amount;
    const dx = (pointer.x / w - 0.5) * drift * 21;
    const dy = (pointer.y / h - 0.5) * drift * 16;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#edfcff';
    const near = [];
    for (const star of stars) {
      const x = star.x + star.depth * dx;
      const y = star.y + star.depth * dy;
      const flicker = (1 + Math.sin(star.phase + star.rate * age)) * 0.5;
      const sky = y < h * (0.6 - (0.32 * x) / w);
      const dist = drift > 0.01 ? Math.hypot(x - pointer.x, y - pointer.y) : Infinity;
      const pull = Math.max(0, 1 - dist / 155) * drift;
      if (pull > 0.08) near.push({ x, y, pull });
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
    // Make a local constellation instead of drawing every pair of stars on the page.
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
    if (age > nextMeteor) {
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
    const active = canMove() && visible && !document.hidden;
    if (active && !frame) frame = requestAnimationFrame(paint);
    if (!active && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      ctx.clearRect(0, 0, w, h);
    }
    scenery.style.transform =
      canMove() && visible && scrollY > 0 ? 'translateY(' + Math.min(h, scrollY) * 0.23 + 'px)' : '';
  }
  // A tap in the open sky triggers a shooting star, even without a mouse.
  hero.addEventListener('click', (e) => {
    if (!canMove() || e.target.closest('a,button') || meteors.length >= 4) return;
    const y = e.clientY - hero.getBoundingClientRect().top;
    const length = Math.min(320, w * 0.37);
    meteors.push({ x: e.clientX + length * 0.28, y: y - length * 0.146, start: age, length });
  });
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.target.closest('a,button')) {
      pointer.inside = false;
      return;
    }
    pointer.x = e.clientX;
    pointer.y = e.clientY - hero.getBoundingClientRect().top;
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
  addEventListener(
    'scroll',
    () => {
      if (visible) update();
    },
    { passive: true },
  );
})();
