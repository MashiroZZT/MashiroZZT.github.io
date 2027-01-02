/* Shared controls for the static archive. English and the regular links work without JS. */
const archive = (() => {
  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const nav = document.querySelector('#navigation');
  const menu = document.querySelector('.menu-toggle');
  const language = document.querySelector('.language');
  const sound = document.querySelector('.sound');
  const motion = document.querySelector('.motion-switch');
  const progress = document.querySelector('.read-progress');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 800px)');
  const assets = new URL('.', document.currentScript.src);
  const get = (key) => {
    try {
      return localStorage.getItem('archive.' + key);
    } catch {
      return null;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem('archive.' + key, value);
    } catch {
      /* Private browsing */
    }
  };
  let zh = get('language') === 'zh';
  let still = get('motion') === 'off';
  let playing = false;
  const text = (en, cn) => (zh ? cn : en);
  const icon = (name, extra = '') =>
    `<svg class="icon ${extra}" aria-hidden="true"><use href="${assets}icons.svg#${name}"/></svg>`;
  const canMove = () => !still && !reduce.matches;
  // Cancel only the drags that a component handles. Some touch browsers otherwise
  // start a fling and consume the next tap, even on a different control.
  function handleTouchDrag(element, panBothAxes = () => false) {
    let start;
    element.addEventListener(
      'touchstart',
      (event) => {
        start = event.touches.length === 1 ? event.touches[0] : null;
      },
      { passive: true },
    );
    element.addEventListener(
      'touchmove',
      (event) => {
        if (!start || !event.cancelable || event.touches.length !== 1) return;
        const finger = event.touches[0];
        const dx = Math.abs(finger.clientX - start.clientX);
        const dy = Math.abs(finger.clientY - start.clientY);
        if (panBothAxes() || dx > Math.max(8, dy)) event.preventDefault();
      },
      { passive: false },
    );
  }
  const updateSound = () => {
    sound.setAttribute('aria-pressed', String(playing));
    const label = playing ? text('Sound on', '声音开') : text('Sound off', '声音关');
    sound.querySelector('.sound-label').textContent = label;
    sound.setAttribute('aria-label', label + text(' · Ocean waves', ' · 海浪环境音'));
  };
  const updateMotion = () => {
    root.classList.toggle('still', !canMove());
    motion.hidden = reduce.matches;
    motion.setAttribute('aria-pressed', String(canMove()));
    motion.querySelector('use').setAttribute('href', assets + 'icons.svg#' + (canMove() ? 'pause' : 'play'));
    motion.querySelector('span').textContent = canMove()
      ? text('Pause motion', '暂停动效')
      : text('Resume motion', '开启动效');
    document.dispatchEvent(new Event('motionchange'));
  };
  motion.addEventListener('click', () => {
    still = !still;
    save('motion', still ? 'off' : 'on');
    updateMotion();
  });
  reduce.addEventListener('change', updateMotion);

  // Save the English strings once. The DOM and the accessibility labels switch together.
  const translations = [];
  document.querySelector('head title').dataset.zh = root.dataset.zhTitle;
  const main = document.querySelector('main');
  if (main.dataset.zhHeading) main.querySelector('h1').dataset.zh = main.dataset.zhHeading;
  for (const [data, attr] of [
    ['zh', null],
    ['zh-label', 'aria-label'],
    ['zh-alt', 'alt'],
  ]) {
    for (const el of document.querySelectorAll('[data-' + data + ']')) {
      const en = attr ? el.getAttribute(attr) : el.textContent;
      const cn = el.getAttribute('data-' + data);
      translations.push(() => {
        if (attr) el.setAttribute(attr, text(en, cn));
        else el.textContent = text(en, cn);
      });
    }
  }
  function applyLanguage() {
    root.lang = text('en', 'zh-CN');
    for (const translate of translations) translate();
    language.lang = text('zh-CN', 'en');
    language.textContent = text('中文', 'EN');
    language.setAttribute('aria-label', text('切换到中文', 'EN · Switch to English'));
    updateSound();
    updateMotion();
    document.dispatchEvent(new Event('archive-language'));
  }
  language.addEventListener('click', () => {
    // Keep the same section in view when different copy lengths reflow the page.
    const section = [...document.querySelectorAll('main section')]
      .reverse()
      .find((el) => el.getBoundingClientRect().top <= 150);
    const top = section?.getBoundingClientRect().top;
    zh = !zh;
    save('language', zh ? 'zh' : 'en');
    applyLanguage();
    if (section && scrollY > 0)
      scrollBy({ top: section.getBoundingClientRect().top - top, behavior: 'instant' });
  });

  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open));
    document.querySelector('main').inert = open;
    document.querySelector('.site-footer').inert = open;
    if (open) nav.querySelector('a').focus({ preventScroll: true });
  }
  menu.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  header.addEventListener('click', (event) => {
    if (event.target.closest('a') && root.classList.contains('menu-open')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.classList.contains('menu-open')) {
      setMenu(false);
      menu.focus();
    }
  });
  small.addEventListener('change', () => setMenu(false));
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const sections = links.map((link) => document.getElementById(link.hash.slice(1)));
  let frame = 0,
    scrollTimer = 0,
    maxScroll = 1,
    positions;
  let pageY = scrollY;
  const scrollPosition = () => pageY;
  const scrolling = () => scrollTimer !== 0;
  function trackPage() {
    frame = 0;
    if (!positions) pageY = scrollY;
    const y = pageY;
    // Sample the document in one pass, before writing to the sticky header.
    if (!positions) {
      const height = innerHeight;
      maxScroll = Math.max(1, root.scrollHeight - height);
      positions = sections.map((el) => el.getBoundingClientRect().top + y - height * 0.33);
    }
    const index = positions.findLastIndex((top) => top <= y);
    header.classList.toggle('scrolled', y > 32);
    progress.style.transform = 'scaleX(' + Math.max(0, Math.min(1, y / maxScroll)) + ')';
    if (links[index] && !links[index].hasAttribute('aria-current')) {
      links.forEach((a) => a.removeAttribute('aria-current'));
      links[index].setAttribute('aria-current', 'location');
    }
  }
  function requestTrack() {
    if (!frame) frame = requestAnimationFrame(trackPage);
  }
  function layoutChanged() {
    positions = null;
    requestTrack();
  }
  function resumeAmbient() {
    scrollTimer = 0;
    document.dispatchEvent(new Event('archive-scrollend'));
  }
  addEventListener(
    'scroll',
    () => {
      // Share one scroll sample with the scene renderer before either callback writes styles.
      pageY = scrollY;
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(resumeAmbient, 125);
      requestTrack();
    },
    { passive: true },
  );
  addEventListener('resize', layoutChanged);
  const layout = new ResizeObserver(layoutChanged);
  for (const el of [document.body, ...sections]) layout.observe(el);
  document.addEventListener('archive-language', layoutChanged);
  document.addEventListener('motionchange', layoutChanged);

  // A quiet shore made only from filtered noise. No playback until the button is pressed.
  let audio, volume, timer;
  function createWaves() {
    audio = new AudioContext();
    volume = audio.createGain();
    volume.gain.value = 0;
    volume.connect(audio.destination);
    const noise = audio.createBuffer(2, audio.sampleRate * 7, audio.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const samples = noise.getChannelData(ch);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const sea = audio.createBufferSource();
    sea.buffer = noise;
    sea.loop = true;
    for (const [cutoff, speed, depth, level] of [
      [270, 0.089, 120, 0.55],
      [1400, 0.14, 720, 0.09],
    ]) {
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      filter.Q.value = -0.5;
      const surge = audio.createOscillator();
      surge.frequency.value = speed;
      const strength = audio.createGain();
      strength.gain.value = depth;
      surge.connect(strength).connect(filter.frequency);
      surge.start();
      const gain = audio.createGain();
      gain.gain.value = level;
      sea.connect(filter).connect(gain).connect(volume);
    }
    sea.start();
  }
  const stopSound = (immediate = false) => {
    if (!audio) return;
    playing = false;
    updateSound();
    clearTimeout(timer);
    volume.gain.cancelScheduledValues(audio.currentTime);
    volume.gain.setTargetAtTime(0, audio.currentTime, 0.09);
    if (immediate) audio.suspend();
    else timer = setTimeout(() => audio.suspend(), 480);
  };
  sound.hidden = !window.AudioContext;
  sound.addEventListener('click', async () => {
    if (playing) return stopSound();
    try {
      clearTimeout(timer);
      if (!audio) createWaves();
      await audio.resume();
      volume.gain.cancelScheduledValues(audio.currentTime);
      volume.gain.setTargetAtTime(0.48, audio.currentTime, 0.36);
      playing = true;
      updateSound();
    } catch {
      sound.hidden = true;
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopSound(true);
  });
  addEventListener('pagehide', () => {
    stopSound(true);
    setMenu(false);
  });
  addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    if (get('language') && zh !== (get('language') === 'zh')) {
      zh = !zh;
      applyLanguage();
    }
    still = get('motion') === 'off';
    updateMotion();
    layoutChanged();
  });

  const reveal = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        if (canMove()) target.classList.add('revealed');
        reveal.unobserve(target);
      }
    },
    { rootMargin: '0px 0px -5%' },
  );
  document.querySelectorAll('[data-reveal]').forEach((el) => reveal.observe(el));
  document.querySelector('.utilities').hidden = false;
  root.classList.add('js');
  if (zh) applyLanguage();
  else {
    updateSound();
    updateMotion();
  }
  requestTrack();
  return { text, icon, canMove, assets, handleTouchDrag, scrolling, scrollPosition };
})();

// Only the short wake, focus marks and click echo are painted on the page.
// The native SVG cursor owns the hotspot. No full-screen canvas or idle loop.
(() => {
  const mouse = matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none)');
  let stop;
  function sync() {
    if (mouse.matches && archive.canMove()) {
      if (!stop) stop = start();
    } else if (stop) {
      stop();
      stop = undefined;
    }
  }
  function start() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const radius = 192, reach = radius - 20, lifetime = 300;
    const scale = Math.min(devicePixelRatio, 1.75);
    canvas.width = canvas.height = Math.round(radius * 2 * scale);
    canvas.style.width = canvas.style.height = radius * 2 + 'px';
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    ctx.lineCap = ctx.lineJoin = 'round';
    canvas.className = 'cursor-fx';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    document.body.append(canvas);
    document.documentElement.classList.add('cursor-on');

    const star = new Path2D('M0 -1Q.1 -.1 1 0Q.1 .1 0 1Q-.1 .1 -1 0Q-.1 -.1 0 -1Z');
    const trail = [], sparks = [];
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    halo.addColorStop(0, '#ffffff');
    halo.addColorStop(0.22, '#a4ffedb0');
    halo.addColorStop(0.58, '#49f6d338');
    halo.addColorStop(1, '#36c7e600');
    const tau = Math.PI * 2;
    let x, y, target, mode, click, light;
    let dial = 0, finder = 0, previous = 0, frame = 0;
    const smoothstep = (t) => t * t * (3 - 2 * t);
    function glint(px, py, r, color) {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(r, r);
      ctx.fillStyle = color;
      ctx.fill(star);
      ctx.restore();
    }
    // Sample once per frame. Subdivide long strides so fast sweeps still bend
    // smoothly, and space sparks by distance rather than by frame count.
    function sample(now) {
      const last = trail[0];
      const dx = last ? x - last.x : 0, dy = last ? y - last.y : 0;
      const length = Math.hypot(dx, dy);
      if (last && !length) return;
      // Restart after a pause without extinguishing the old stars. Never
      // draw a line between tabs, or across an instantaneous pointer jump.
      if (!last || length > reach || now - last.time > lifetime) {
        if (length > reach) sparks.length = 0;
        trail.length = 0;
        trail.push({ x, y, time: now, distance: last ? last.distance + length : 0, energy: 0 });
        return;
      }
      const dt = Math.max(1, now - last.time);
      const speed = smoothstep(Math.min(1, length / dt));
      const energy = speed + (last.energy - speed) * Math.exp(-dt / 44);
      const steps = Math.ceil(length / 9);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const distance = last.distance + length * t;
        const p = { x: last.x + dx * t, y: last.y + dy * t, time: last.time + (now - last.time) * t, distance, energy };
        const index = Math.floor(distance / 13);
        if (index > Math.floor(trail[0].distance / 13) && energy > 0.06) {
          const spread = Math.sin(index * 2.4) * (5 + 18 * energy);
          sparks.push({ ...p, vx: -dy * spread / length, vy: dx * spread / length - 5, index });
        }
        trail.unshift(p);
      }
    }
    // Offset each strand along the normal to the pointer's path, then join
    // neighbouring midpoints with smooth curves, even on a tight turn.
    function filament(width, phase) {
      let px = 0, py = 0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let i = 1; i < trail.length; i++) {
        const p = trail[i], a = trail[i - 1], b = trail[i + 1] || p;
        const dx = b.x - a.x, dy = b.y - a.y;
        const u = (trail[0].distance - p.distance) / reach;
        const bend = width * Math.sin(u * Math.PI) * Math.sin(phase + u * 7.5) / Math.max(1, Math.hypot(dx, dy));
        const qx = p.x - x - dy * bend, qy = p.y - y + dx * bend;
        ctx.quadraticCurveTo(px, py, (px + qx) / 2, (py + qy) / 2);
        px = qx;
        py = qy;
      }
      ctx.lineTo(px, py);
    }
    function layer(width, opacity) {
      ctx.lineWidth = width;
      ctx.globalAlpha = opacity;
      ctx.stroke();
    }
    function shine(amount, size) {
      ctx.save();
      ctx.scale(size, size);
      ctx.globalAlpha = amount;
      ctx.fillStyle = halo;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.scale(1.7, 0.12);
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    function wake(now) {
      sample(now);
      const head = trail[0];
      const age = now - head.time;
      while (trail.length > 1) {
        const tip = trail[trail.length - 1];
        if (head.distance - tip.distance < reach && now - tip.time < lifetime && trail.length <= 44) break;
        trail.pop();
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (trail.length > 1) {
        const fade = 1 - smoothstep(age / lifetime);
        const energy = head.energy * fade;
        const length = head.distance - trail[trail.length - 1].distance;
        const beam = ctx.createRadialGradient(0, 0, 0, 0, 0, length);
        beam.addColorStop(0, '#f4fffc');
        beam.addColorStop(0.3, '#77ffde');
        beam.addColorStop(0.66, '#50ccffad');
        beam.addColorStop(1, '#a9a1ff00');
        const phase = now * 0.003;
        ctx.strokeStyle = beam;
        filament(6 * energy, phase);
        layer(3 + 19 * energy, 0.055 * energy);
        layer(3 + 10 * energy, 0.12 * energy);
        layer(2 + 4 * energy, 0.3 * energy);
        layer(1 + 0.8 * energy, 0.92 * fade);
        if (energy > 0.04) {
          filament(17 * energy, phase + 2.1);
          layer(7, 0.16 * energy);
          layer(1, 0.88 * energy);
          filament(13 * energy, phase - 1.6);
          layer(0.85, 0.58 * energy);
          shine(0.85 * energy, 22);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        const t = (now - p.time) / 590;
        const distance = head.distance - p.distance;
        if (t >= 1 || distance >= reach) {
          sparks.splice(i, 1);
          continue;
        }
        const drift = 1 - (1 - t) ** 3;
        const px = p.x - x + p.vx * drift, py = p.y - y + p.vy * drift;
        const pulse = Math.sin(t * Math.PI);
        ctx.globalAlpha = Math.min(1, (1 - distance / reach) * (1 - t) * (0.5 + p.energy));
        if (p.index % 3 === 0) glint(px, py, 1 + 4.5 * pulse, '#ecfff9');
        else {
          ctx.fillStyle = '#b0fff5';
          ctx.beginPath();
          ctx.arc(px, py, 0.6 + 0.5 * pulse, 0, tau);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    function strokeMarks() {
      // The thin shadow keeps the marks readable against bright photographs.
      ctx.strokeStyle = light ? '#f5fffd66' : '#0316234d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = light ? '#123746' : '#d9fffb';
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }
    function orbit(progress) {
      // Draw the same fine circle that surrounds Polaris in the sky chart.
      const t = 1 - (1 - progress) ** 3;
      const radius = 12 + 4 * t;
      const angle = -0.75 + tau * t;
      const sweep = Math.sin(Math.PI * progress);
      if (!light) shine(sweep * 0.6, radius * 1.6);
      ctx.globalAlpha = 0.8 * smoothstep(progress);
      ctx.beginPath();
      ctx.arc(0, 0, radius, -0.75, angle);
      strokeMarks();
      ctx.globalAlpha = smoothstep(progress);
      glint(radius * Math.cos(angle), radius * Math.sin(angle), 2.8 + 2.7 * sweep, light ? '#123746' : '#edfffa');
    }
    function viewfinder(progress) {
      const r = 16 + 10 * (1 - progress) ** 3;
      ctx.globalAlpha = 0.9 * smoothstep(progress);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.moveTo(r - 6, r);
        ctx.lineTo(r, r);
        ctx.lineTo(r, r - 6);
        ctx.rotate(tau / 4);
      }
      strokeMarks();
    }
    function draw(now) {
      frame = 0;
      ctx.clearRect(-radius, -radius, radius * 2, radius * 2);
      ctx.save();
      wake(now);
      // Reverse smoothly when the pointer crosses a control mid-transition.
      const dt = Math.max(0, Math.min(48, now - previous));
      previous = now;
      const showDial = mode === 'link', showFinder = mode === 'photo';
      dial = showDial ? Math.min(1, dial + dt / 390) : Math.max(0, dial - dt / 230);
      finder = showFinder ? Math.min(1, finder + dt / 320) : Math.max(0, finder - dt / 230);
      if (dial) orbit(dial);
      if (finder) viewfinder(finder);
      ctx.restore();
      if (click) {
        const t = Math.min(1, Math.max(0, (now - click.time) / 480));
        const r = 6 + 40 * (1 - (1 - t) ** 3);
        ctx.save();
        ctx.translate(click.x - x, click.y - y);
        if (!light) shine((1 - t) ** 3, 36 + r * 0.5);
        ctx.globalAlpha = 0.8 * (1 - t) ** 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, tau);
        strokeMarks();
        ctx.rotate(t * 0.45);
        ctx.globalAlpha = (1 - t) ** 1.5;
        for (let i = 0; i < 8; i++) {
          ctx.rotate(tau / 8);
          glint(r * (i % 2 ? 0.87 : 1.18), 0, i % 2 ? 2.6 : 4.6, light ? '#123746' : '#d4fff5');
        }
        ctx.restore();
        if (t === 1) click = null;
      }
      canvas.style.transform = 'translate3d(' + (x - radius) + 'px,' + (y - radius) + 'px,0)';
      const moving = trail.length > 1 || sparks.length > 0;
      const hide = !dial && !finder && !click && !moving;
      if (canvas.hidden !== hide) canvas.hidden = hide;
      const changing = (showDial ? dial < 1 : dial > 0) || (showFinder ? finder < 1 : finder > 0);
      if (click || moving || changing) {
        frame = requestAnimationFrame(draw);
      }
    }
    function reset() {
      if (!frame && !target) return;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      canvas.hidden = true;
      trail.length = sparks.length = 0;
      dial = finder = 0;
      click = target = mode = null;
      light = false;
    }
    function point(event) {
      if (event.pointerType !== 'mouse' || archive.scrolling()) return reset();
      if (event.type === 'pointermove' && event.buttons) return reset();
      if (event.target !== target) {
        const el = event.target;
        if (el.closest('dialog, .map-viewport, input, textarea, select, [contenteditable], .north-star')) return reset();
        const control = el.closest('a[href], button:enabled, summary');
        if (!control && el.closest('.about-copy p, .academic-page p')) return reset();
        target = el;
        light = control?.matches('.button.solid');
        mode = control ? (control.matches('.photo-link') ? 'photo' : 'link') : null;
      }
      x = event.clientX;
      y = event.clientY;
      if (event.type === 'pointerdown' && event.button === 0) click = { x, y, time: performance.now() };
      if (!frame) frame = requestAnimationFrame(draw);
    }
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    for (const type of ['pointermove', 'pointerdown']) document.addEventListener(type, point, options);
    for (const type of ['scroll', 'blur', 'pagehide']) window.addEventListener(type, reset, options);
    for (const type of ['pointercancel', 'visibilitychange', 'keydown', 'dragstart']) document.addEventListener(type, reset, options);
    document.documentElement.addEventListener('pointerleave', reset, options);
    return () => {
      controller.abort();
      reset();
      canvas.remove();
      document.documentElement.classList.remove('cursor-on');
    };
  }
  document.addEventListener('motionchange', sync);
  mouse.addEventListener('change', sync);
  sync();
})();
