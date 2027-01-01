/* Derive each scene from the current scroll position so it also works in
   reverse. The browser keeps control of scrolling, anchors and history. */
const journey = (() => {
  const $ = (s) => document.querySelector(s),
    root = document.documentElement;
  const hero = $('.hero'),
    viewport = $('.viewfinder'),
    landscape = $('.scenery');
  const chart = $('.polar-chart'),
    pole = $('.north-star'),
    orbits = $('.print-orbits');
  const copy = $('.hero-content'),
    controls = $('.hero-controls');
  const about = $('#about'),
    portrait = $('.portrait-frame'),
    duplicate = $('.develop'),
    exposure = duplicate.querySelector('img');
  const beam = $('.scan-beam'),
    glint = beam.querySelector('i'),
    corners = $('.focus-corners'),
    rails = [...corners.children];
  const portraitImage = portrait.querySelector('img');
  const caption = $('.portrait figcaption'),
    bio = $('.about-copy');
  const chapters = $('.chapters'),
    cards = [...chapters.querySelectorAll('article')];
  const arc = $('.flight-line'),
    line = arc.querySelector('path'),
    plane = arc.querySelector('g');
  const earth = $('.world-chart'),
    darkroom = $('.darkroom'),
    stage = $('.print-stage'),
    prints = $('.prints');
  const title = $('.print-stage .section-heading'),
    firstPrint = $('.selected-photos .travel-photo');
  const closing = $('.closing');
  const closingText = closing.querySelector('.wrap');
  const touch = matchMedia('(pointer: coarse)');
  const entrance = [
    $('#education .section-heading'),
    $('#world .section-heading'),
    ...document.querySelectorAll('.selected-photos .travel-photo:not(:first-child)'),
  ];
  const clamp = (t) => Math.min(1, Math.max(0, t)),
    lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, n) => {
    const t = clamp((n - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const shift = (x, y) => 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
  const frame = { progress: 0, x: 0, y: 0, w: 0, h: 0 };
  const touched = new Map();
  function style(el, prop, value) {
    // CSSOM normalizes decimals and whitespace. Compare our original values
    // to avoid parsing the same transform again on a stationary layer.
    if (!touched.has(el)) touched.set(el, new Map());
    const props = touched.get(el);
    if (props.get(prop) === value) return;
    props.set(prop, value);
    el.style[prop] = value;
  }
  function move(el, transform, opacity = 1) {
    style(el, 'transform', transform);
    style(el, 'opacity', opacity.toFixed(3));
  }
  function inert(el, value) {
    if (el.inert !== value) el.inert = value;
  }
  // Give the moving gloss its own layer. Updating a style inherited by the
  // whole article would invalidate the text and image on every frame.
  const glints = cards.map((card) => {
    const layer = document.createElement('div');
    layer.className = 'glint';
    layer.setAttribute('aria-hidden', 'true');
    card.querySelector('.campus').append(layer);
    return layer;
  });
  const photos = [...document.querySelectorAll('.photo-link img')];
  // Only the six moving prints need smaller decodes. The gallery and viewer
  // keep their originals. Reuse any full photo already loaded by the browser.
  const leaves = [4, 1, 6, 2, 5, 8]
    .filter((i) => photos[i])
    .map((i) => {
      const img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.fetchPriority = 'low';
      prints.append(img);
      return { img, source: photos[i] };
    });
  const preload = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting || !archive.canMove()) return;
      // Avoid asking a phone to decode six full photographs in the same frame.
      const queue = leaves.filter(({ img }) => !img.hasAttribute('src'));
      async function loadPrints() {
        while (queue.length && active) {
          const { img, source } = queue.shift();
          const full = source.src;
          const small = full.replace('/photos/', '/assets/prints/');
          const candidates = source.naturalWidth || small === full ? [full] : [small, full];
          for (const url of candidates) {
            img.src = url;
            try {
              await img.decode();
              img.classList.add('printed');
              break;
            } catch {
              // Fall back to the original if a small copy is unavailable.
            }
          }
        }
      }
      loadPrints();
      loadPrints();
      preload.disconnect();
    },
    { rootMargin: '200% 0px' },
  );
  const trails = document.createElement('canvas');
  trails.className = 'trails';
  trails.setAttribute('aria-hidden', 'true');
  closing.prepend(trails);
  const ctx = trails.getContext('2d');
  // Batch arcs by color and brightness. The tips keep fixed local coordinates
  // while the canvas transform turns all the trails around the pole together.
  const colors = ['#77c3ff', '#96fbe4', '#f8e3bf', '#c7d5ff'];
  const sky = Array.from({ length: 16 }, (_, i) => ({
    color: colors[i % 4],
    alpha: 0.17 + 0.13 * Math.floor(i / 4),
    stars: [],
  }));
  for (let i = 0; i < 315; i++) {
    const theta = i * 2.39996,
      radius = 0.04 + Math.random() * 0.95;
    const group = sky[Math.floor(Math.random() * sky.length)];
    group.stars.push({
      theta,
      radius,
      span: 0.12 + 0.82 * Math.random(),
      x: Math.cos(theta) * radius,
      y: Math.sin(theta) * radius,
    });
  }
  let lastAlbum, lastTrails, lastPostcards, lastGlobe, lastEnter;
  const reveals = [];
  let dims,
    y,
    previous = 0,
    previousTarget = 0,
    lastInput = 0,
    tick = 0,
    dirty = true,
    dirtyTrails = true,
    active = false;
  function offset(el) {
    // Layout coordinates ignore our own 3D transforms.
    let top = 0;
    for (let parent = el; parent; parent = parent.offsetParent) top += parent.offsetTop;
    return top;
  }
  function measure(target) {
    const H = stage.offsetHeight,
      W = hero.offsetWidth;
    const box = portrait.getBoundingClientRect();
    dims = {
      H,
      W,
      heroHeight: hero.offsetHeight,
      poleX: chart.offsetLeft + pole.offsetLeft,
      poleY: chart.offsetTop + pole.offsetTop,
      narrow: W <= 740,
      end: Math.max(1, offset(about) - Math.max(102, parseFloat(getComputedStyle(root).scrollPaddingTop) + 15)),
      px: box.left,
      py: box.top + target,
      pw: box.width,
      ph: box.height,
      bioY: offset(bio),
      cards: cards.map(offset),
      heads: entrance.map(offset),
      earth: offset(earth),
      dark: offset(darkroom),
      endY: offset(closing),
      trailW: closing.offsetWidth,
      trailH: closing.offsetHeight,
    };
    dirtyTrails = true;
    // The leading edge tilts by 20% of the portrait's width.
    style(duplicate, 'width', 1.2 * box.width + 'px');
    style(exposure, 'width', box.width + 'px');
    style(duplicate, 'height', box.height + 'px');
    dirty = false;
  }
  function sizeTrails() {
    const dpr = Math.min(2, devicePixelRatio, Math.sqrt(2400000 / (dims.trailW * dims.trailH)));
    const tw = Math.ceil(dims.trailW * dpr),
      th = Math.ceil(dims.trailH * dpr);
    if (trails.width !== tw || trails.height !== th) {
      trails.width = tw;
      trails.height = th;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = Math.max(dims.trailW * 0.78, dims.trailH * 0.76);
    for (const group of sky) {
      group.tips = new Path2D();
      for (const star of group.stars) {
        star.px = star.x * scale;
        star.py = star.y * scale;
        star.r = star.radius * scale;
        group.tips.rect(star.px, star.py, 1.65, 1.65);
      }
    }
  }
  // Pin the scenery until the exposure and the actual portrait coincide.
  function focusShot(p, target) {
    const { W, H, heroHeight, px, py, pw, ph, end } = dims;
    const exit = smooth(0.015, 0.39, p);
    move(copy, shift(0, -exit * H * 0.135) + ' scale(' + (1 - 0.08 * exit) + ')', 1 - exit);
    const hide = smooth(0.005, 0.19, p);
    move(controls, shift(0, hide * 40), 1 - hide);
    inert(chart, p > 0.065);
    inert(copy, p > 0.37);
    inert(controls, p > 0.18);
    const handoff = p >= 1;
    style(portraitImage, 'opacity', handoff ? '1' : '0');
    if (handoff !== (frame.progress >= 1))
      portrait.parentElement.style.setProperty('--brackets', handoff ? '1' : '0');
    move(caption, shift(0, 12 * (1 - smooth(0.9, 1, p))), smooth(0.9, 1, p));
    style(viewport, 'opacity', handoff ? '0' : '1');
    frame.progress = p;
    if (handoff) {
      style(chart, 'opacity', '0');
      for (const rail of rails) style(rail, 'opacity', '0');
      return;
    }
    const collapse = smooth(0.03, 0.91, p),
      slide = smooth(0.33, 0.97, p);
    const w = lerp(W, pw, collapse),
      h = lerp(heroHeight, ph, collapse);
    const cx = lerp(W / 2, px + pw / 2, slide);
    // Match the document position exactly before swapping to the real image.
    const landing = lerp(y, target, smooth(0.8, 1, p));
    const cy = lerp(heroHeight / 2, py - end + ph / 2, slide) + (end - landing) * smooth(0.68, 1, p);
    const x = cx - w / 2,
      top = cy - h / 2;
    const wipe = smooth(0.57, 0.845, p);
    Object.assign(frame, { x, y: top, w, h, wipe });
    const lock = smooth(0.18, 0.56, p);
    const gap = 11 + 24 * (1 - lock);
    // Carry Polaris to the top-right registration mark in either direction.
    const pull = smooth(0.035, 0.51, p);
    if (p < 0.59) {
      // On narrow crops the bracket can be outside the viewport at first.
      const dx = (Math.min(x + w + gap, W - 19) - dims.poleX) * pull;
      const dy = (Math.max(top - gap, 88) - dims.poleY) * pull;
      move(
        chart,
        shift(dx, dy) + ' rotate(' + 24 * pull + 'deg) scale(' + (1 - 0.73 * pull) + ')',
        1 - smooth(0.46, 0.59, p),
      );
    } else style(chart, 'opacity', '0');
    for (const rail of rails) style(rail, 'opacity', lock.toFixed(3));
    if (lock) {
      for (let i = 0; i < 4; i++) {
        const a = i % 2 ? x + w + gap - 22 : x - gap;
        const b = i >= 2 ? top + h + gap - 22 : top - gap;
        style(rails[i], 'transform', shift(a, b));
      }
    }
    style(beam, 'opacity', wipe > 0 && wipe < 1 ? '0.97' : '0');
    if (!p) {
      style(viewport, 'transform', 'none');
      style(landscape, 'transform', 'none');
      style(duplicate, 'visibility', 'hidden');
      return;
    }
    // Move a fixed overflow window on the compositor. Compensate for its
    // unequal X and Y scales so both photographs retain their aspect ratio.
    const sx = w / W,
      sy = h / heroHeight;
    style(viewport, 'transform', shift(x, top) + ' scale(' + sx + ',' + sy + ')');
    const fit = (width, height, scale, fx, fy) =>
      shift(((w - width) * fx) / sx, ((h - height) * fy) / sy) +
      ' scale(' + scale / sx + ',' + scale / sy + ')';
    const scale = Math.max(sx, sy);
    style(landscape, 'transform', fit(W * scale, heroHeight * scale, scale, 0.58, 0.69));
    style(duplicate, 'visibility', wipe ? 'visible' : 'hidden');
    if (!wipe) return;
    const cut = Math.max(w / pw, h / ph),
      dw = pw * cut,
      dh = ph * cut;
    Object.assign(frame, { dw, dh });
    if (wipe < 1) {
      const line = (1.2 * wipe - 0.6) * dw;
      const upright = ' scale(' + 1 / sx + ',' + 1 / sy + ')';
      const angle = ' rotate(' + Math.atan((0.2 * dw) / dh) + 'rad)';
      style(beam, 'transform', shift((w / 2 + line) / sx, 0) + upright + angle);
      style(glint, 'transform', shift(0, (wipe - 0.5) * h * 0.78));
    }
    // Slide a tilted overflow window across the picture. The inverse transform
    // on the child holds the image still while the diagonal crosses it.
    const skew = (0.2 * pw) / ph,
      travel = (1 - wipe) * 1.2 * pw;
    const shear = (k, dx) => ' matrix(1,0,' + k + ',1,' + dx + ',0)';
    move(duplicate, fit(dw, dh, cut, 0.5, 0.5) + shear(-skew, -travel));
    style(exposure, 'transform', shear(skew, travel));
  }
  function floatPrints(distance) {
    const { H, W, narrow } = dims;
    const arrive = smooth(-1, -0.06, distance),
      leave = smooth(0.045, 0.68, distance);
    const fade = smooth(-0.72, -0.13, distance) * (1 - smooth(0.045, 0.215, distance));
    move(
      title,
      shift(0, 60 * (1 - arrive) - H * 0.26 * leave) + ' scale(' + (0.86 + 0.14 * arrive + 0.36 * leave) + ')',
      fade,
    );
    style(title, 'pointerEvents', fade < 0.14 ? 'none' : '');
    const roll = smooth(-0.85, 0.5, distance);
    move(
      orbits,
      'rotate(' + lerp(-38, 27, roll) + 'deg) scale(' + (0.6 + 0.4 * arrive + 0.55 * leave) + ')',
      fade,
    );
    const locs = narrow
      ? [
          [-0.28, -0.305, -13],
          [-0.498, -0.033, 7],
          [-0.28, 0.308, 10],
          [0.258, -0.326, 12],
          [0.5, 0.02, -5],
          [0.275, 0.297, -9],
        ]
      : [
          [-0.308, -0.315, -11],
          [-0.422, 0.01, 7],
          [-0.304, 0.311, 9],
          [0.31, -0.304, 12],
          [0.412, 0.025, -5],
          [0.3, 0.317, -9],
        ];
    leaves.forEach(({ img }, i) => {
      const [x, top, a] = locs[i],
        dir = i < 3 ? 1 : -1;
      const t = smooth(-1 + 0.063 * i, -0.025, distance);
      const out = smooth(0.01 + (i % 3) * 0.052, 0.64, distance);
      const z = lerp(-1070, 0, t) + out * 865;
      const twist = a + dir * (1 - t) * 41 - dir * out * 27;
      const rotate = dir * (narrow ? 9 : 18) + dir * (1 - t) * 39 - dir * out * 31;
      move(
        img,
        'translate(-50%,-50%) perspective(1050px) translate3d(' +
          x * W +
          'px,' +
          top * H +
          'px,' +
          z +
          'px) rotateY(' +
          rotate +
          'deg) rotateZ(' +
          twist +
          'deg)',
        smooth(0, 0.6, t) * (1 - smooth(0.45, 0.98, out)),
      );
    });
  }
  function album(distance, refresh) {
    const { H, narrow } = dims;
    // The last exposure moves on its own after the orbit is out of sight.
    if (refresh || distance < 0.64 || lastAlbum < 0.64) floatPrints(distance);
    const opening = smooth(0.1, narrow ? 0.74 : 0.88, distance),
      visible = smooth(0.155, 0.3, distance);
    const shiftY = narrow ? 0.27 * (1 - smooth(0.25, 0.9, distance)) : 0.76 * (1 - smooth(0.3, 1.35, distance));
    move(
      firstPrint,
      shiftY === 0 ? 'none' : shift(0, -H * shiftY) + ' scale(' + (0.36 + 0.64 * opening) + ')',
      visible,
    );
    style(firstPrint, 'pointerEvents', visible < 0.55 ? 'none' : '');
  }
  function postcards() {
    const { H, narrow } = dims;
    cards.forEach((card, i) => {
      const d = (dims.cards[i] - y) / H;
      const f = smooth(1.04, 0.365, d),
        turn = 1 - f;
      const side = i === 0 ? -1 : 1;
      const flip =
        shift((narrow ? side * 22 : -side * 62) * turn, turn * 55) +
        ' rotateY(' +
        side * (narrow ? 24 : 51) * turn +
        'deg) rotateZ(' +
        -side * turn * 5 +
        'deg)';
      move(card, turn ? flip : 'none', smooth(0, 0.55, f));
      style(glints[i], 'transform', 'translate3d(' + (f * 230 - 112) + '%,0,0)');
    });
    if (narrow) return;
    const travel = smooth(0.67, 0.145, (dims.cards[0] - y) / H);
    const x = 12 + 396 * travel,
      top = 88 - 270 * travel * (1 - travel);
    style(line, 'strokeDashoffset', String(1 - travel));
    style(
      plane,
      'transform',
      'translate(' + x + 'px,' + top + 'px) rotate(' + Math.atan2(540 * travel - 270, 396) + 'rad)',
    );
    style(arc, 'opacity', String(smooth(0, 0.1, travel) * (1 - smooth(0.79, 1, travel))));
  }
  function starTrails(t) {
    const { trailW: w, trailH: h } = dims;
    move(
      closingText,
      shift(0, h * (1 - t) * 0.21) + ' scale(' + (0.78 + 0.22 * t) + ')',
      smooth(0.06, 0.62, t),
    );
    if (!ctx || !t) return;
    if (!lastTrails || dirtyTrails) {
      sizeTrails();
      dirtyTrails = false;
    }
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h * 0.48);
    ctx.rotate(1.5 * t);
    for (const { stars, color, alpha, tips } of sky) {
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.globalAlpha = alpha * 0.56 * t * t;
      ctx.beginPath();
      for (const s of stars) {
        ctx.moveTo(s.px, s.py);
        ctx.arc(0, 0, s.r, s.theta, s.theta - s.span * t, true);
      }
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.fill(tips);
    }
    ctx.restore();
  }
  function render(now) {
    tick = 0;
    frame.pending = false;
    if (!active || document.hidden) return;
    const refresh = dirty;
    const target = refresh ? scrollY : archive.scrollPosition();
    if (refresh) measure(target);
    const { H, end } = dims;
    const input = target - previousTarget;
    const delta = target - y;
    // Ignore elapsed idle time on a fresh wheel notch. Short, precise trackpad
    // steps follow the native scroll, while larger steps ease into place.
    const dt = previousTarget === y ? 1000 / 60 : Math.min(40, Math.max(1, now - previous));
    previous = now;
    previousTarget = target;
    if (input) lastInput = now;
    // A missed frame should not prolong the tail of a finished wheel gesture.
    // At normal refresh rates the existing easing settles before this limit.
    if (touch.matches || refresh || now - lastInput > 110) {
      y = target;
    } else if (input * delta >= 0) {
      const gap = Math.abs(delta);
      const limit = H * lerp(0.08, 0.032, smooth(0.55, 0.9, target / end));
      const remaining = Math.max(0, gap - 4) * Math.exp(-dt / 37);
      const fineStep = Math.min(28, H * 0.026);
      const ease = input ? smooth(fineStep, 2.5 * fineStep, gap) : 1;
      const lag = Math.min(remaining * ease, limit) * (1 - smooth(0.15, 0.55, gap / H));
      y = lag < 0.4 ? target : target - Math.sign(delta) * lag;
    }
    // If a reversal is still inside the old lag, hold this sample instead of
    // travelling against the input. The next sample can move or settle.
    const p = clamp(y / end);
    if (p !== frame.progress || refresh) {
      focusShot(p, target);
      frame.onMove?.(now);
    }
    const enter = smooth(0.98, 0.61, (dims.bioY - y) / H) * smooth(0.67, 0.97, p);
    if (refresh || enter !== lastEnter) move(bio, enter === 1 ? 'none' : shift(0, 66 * (1 - enter)), enter);
    lastEnter = enter;
    entrance.forEach((el, i) => {
      const d = (dims.heads[i] - y) / H;
      const t = smooth(1.025, i < 2 ? 0.63 : 0.45, d);
      if (reveals[i] === t && !refresh) return;
      reveals[i] = t;
      const tilt = i < 2 ? 0 : (i % 2 ? 6 : -6) * (1 - t);
      const transform = shift(0, (i < 2 ? 48 : 84) * (1 - t)) + ' rotate(' + tilt + 'deg)';
      move(el, t === 1 ? 'none' : transform, smooth(0, 0.85, t));
    });
    const chapter = clamp((y - dims.cards[0] + H * 1.1) / (dims.cards[1] - dims.cards[0] + H * 1.1));
    if (refresh || chapter !== lastPostcards) postcards();
    lastPostcards = chapter;
    const rise = smooth(1.06, 0.45, (dims.earth - y) / H);
    if (refresh || rise !== lastGlobe)
      move(
        earth,
        rise === 1 ? 'none' : shift(0, 68 * (1 - rise)) + ' scale(' + (0.85 + 0.15 * rise) + ')',
        smooth(0.025, 0.78, rise),
      );
    lastGlobe = rise;
    const distance = Math.max(-1, Math.min(1.35, (y - dims.dark) / H));
    if (refresh || distance !== lastAlbum) album(distance, refresh);
    lastAlbum = distance;
    const trailsProgress = smooth(1.12, 0.04, (dims.endY - y) / H);
    if (trailsProgress !== lastTrails || (refresh && trailsProgress > 0)) starTrails(trailsProgress);
    lastTrails = trailsProgress;
    if (y !== target) schedule();
  }
  function schedule() {
    if (active && !tick) {
      frame.pending = frame.progress < 1;
      tick = requestAnimationFrame(render);
    }
  }
  function remeasure() {
    dirty = true;
    schedule();
  }
  function enable() {
    const next = archive.canMove() && CSS.supports('height:100svh');
    if (next === active) return;
    const atEnd = scrollY > 0 && innerHeight + scrollY >= root.scrollHeight - 2;
    active = next;
    root.classList.toggle('journey', active);
    if (atEnd) scrollTo({ top: root.scrollHeight, behavior: 'instant' });
    if (active) {
      preload.observe(darkroom);
      dirty = true;
      lastTrails = undefined;
      y = previousTarget = scrollY;
      render(performance.now());
    } else {
      cancelAnimationFrame(tick);
      tick = 0;
      preload.disconnect();
      for (const [el, props] of touched) for (const prop of props.keys()) el.style[prop] = '';
      touched.clear();
      portrait.parentElement.style.removeProperty('--brackets');
      for (const el of [copy, controls, chart]) inert(el, false);
      ctx?.clearRect(0, 0, trails.width, trails.height);
      frame.progress = 0;
      frame.pending = false;
    }
  }
  // Keyboard focus should always reveal the actual control, even between shots.
  title.addEventListener('focusin', (e) => {
    if (active && e.target.matches(':focus-visible') && Number(title.style.opacity) < 0.5)
      darkroom.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  // Allow the browser to prepare the next large images before they enter.
  // Release the compositor layers again once the section is out of range.
  const nearby = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) entry.target.classList.toggle('nearby', entry.isIntersecting);
    },
    { rootMargin: '75% 0px' },
  );
  for (const el of [chapters, earth, darkroom, closing, ...document.querySelectorAll('.selected-photos .travel-photo')])
    nearby.observe(el);
  const observer = new ResizeObserver(remeasure);
  // Mobile browser chrome can resize the visual viewport on every scroll.
  // The scene uses svh, so only changes to actual element sizes need measuring.
  for (const el of [document.body, hero, about, portrait, chapters, earth, stage, closing])
    observer.observe(el);
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('pageshow', remeasure);
  document.addEventListener('visibilitychange', remeasure);
  document.addEventListener('motionchange', enable);
  document.addEventListener('archive-language', remeasure);
  document.fonts.ready.then(remeasure);
  enable();
  return frame;
})();
