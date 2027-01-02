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
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = canvas.height = Math.round(256 * scale);
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    ctx.lineCap = 'round';
    canvas.className = 'cursor-fx';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    document.body.append(canvas);
    document.documentElement.classList.add('cursor-on');

    const star = new Path2D('M0 -1Q.08 -.08 1 0Q.08 .08 0 1Q-.08 .08 -1 0Q-.08 -.08 0 -1Z');
    const trail = [];
    const tau = Math.PI * 2;
    let x, y, target, mode, click;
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
    function wake(now) {
      if (trail.length && now - trail[0].time > 240) trail.length = 0;
      const last = trail[0];
      if (!last || last.x !== x || last.y !== y) {
        // Space highlights by distance travelled, independent of the refresh rate.
        const distance = last ? last.distance + Math.hypot(x - last.x, y - last.y) : 0;
        trail.unshift({ x, y, time: now, distance: distance % 28, spark: distance >= 28 });
      }
      let length = 0, ox = 0, oy = 0;
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const step = Math.hypot(dx, dy);
        length += step;
        const fade = 1 - Math.max(length / 116, (now - b.time) / 240);
        if (fade <= 0 || i > 36) {
          trail.length = i;
          break;
        }
        ctx.beginPath();
        ctx.moveTo(a.x - x, a.y - y);
        ctx.lineTo(b.x - x, b.y - y);
        ctx.globalAlpha = 0.18 * fade;
        ctx.lineWidth = 9 * fade;
        ctx.strokeStyle = '#5becff';
        ctx.stroke();
        ctx.globalAlpha = 0.95 * fade;
        ctx.lineWidth = 2 * fade;
        ctx.strokeStyle = fade > 0.5 ? '#a8fff0' : '#bcaaff';
        ctx.stroke();
        // A fine strand of stardust follows the curve of the main tail.
        ctx.beginPath();
        ctx.moveTo(a.x - x + ox, a.y - y + oy);
        const offset = Math.sin(length * 0.064) * 5 / step;
        ox = -dy * offset;
        oy = dx * offset;
        ctx.lineTo(b.x - x + ox, b.y - y + oy);
        ctx.globalAlpha = 0.72 * fade;
        ctx.strokeStyle = '#b7bbff';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        if (b.spark) {
          ctx.globalAlpha = Math.sqrt(fade);
          glint(b.x - x + ox * 1.7, b.y - y + oy * 1.7, 1 + 4 * fade, '#edfff9');
        }
      }
    }
    function strokeMarks() {
      ctx.strokeStyle = 'rgba(5, 23, 50, 0.62)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = '#aafff1';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    function orbit(progress) {
      const t = 1 - (1 - progress) ** 3;
      const r = 14 + 6 * t;
      ctx.save();
      ctx.globalAlpha = smoothstep(progress);
      ctx.rotate(-2.1 + 2.22 * t);
      ctx.beginPath();
      for (let i = 0; i < 2; i++) {
        ctx.moveTo(r * Math.cos(0.28), r * Math.sin(0.28));
        ctx.arc(0, 0, r, 0.28, 0.28 + 2.58 * t);
        for (let j = -2; j <= 2; j++) {
          const angle = Math.PI / 2 + j * 0.21;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const end = r + (j === 0 ? 8 : 5);
          ctx.moveTo(dx * (r + 3), dy * (r + 3));
          ctx.lineTo(dx * end, dy * end);
        }
        ctx.rotate(Math.PI);
      }
      strokeMarks();
      glint(-r, 0, 3.5, '#afffff');
      glint(r, 0, 5.5, '#ffe5a3');
      ctx.restore();
    }
    function viewfinder(progress) {
      const t = 1 - (1 - progress) ** 3;
      const r = 36 - 16 * t;
      ctx.save();
      ctx.globalAlpha = smoothstep(progress);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.moveTo(r - 8, r);
        ctx.lineTo(r, r);
        ctx.lineTo(r, r - 8);
        ctx.moveTo(r, 0);
        ctx.lineTo(r + 3, 0);
        ctx.rotate(tau / 4);
      }
      strokeMarks();
      ctx.restore();
    }
    function draw(now) {
      frame = 0;
      ctx.clearRect(-128, -128, 256, 256);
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
        const r = 7 + 37 * (1 - (1 - t) ** 3);
        ctx.save();
        ctx.translate(click.x - x, click.y - y);
        ctx.globalAlpha = (1 - t) ** 2;
        ctx.strokeStyle = '#b0fff4';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, tau);
        ctx.stroke();
        for (let i = 0; i < 6; i++) {
          ctx.rotate(tau / 6);
          glint(r * 1.15, 0, i % 2 ? 5 : 3, i % 2 ? '#dcfff8' : '#ffe1a6');
        }
        ctx.restore();
        if (t === 1) click = null;
      }
      canvas.style.transform = 'translate3d(' + (x - 128) + 'px,' + (y - 128) + 'px,0)';
      const hide = !dial && !finder && !click && trail.length < 2;
      if (canvas.hidden !== hide) canvas.hidden = hide;
      const changing = (showDial ? dial < 1 : dial > 0) || (showFinder ? finder < 1 : finder > 0);
      if (click || trail.length > 1 || changing) {
        frame = requestAnimationFrame(draw);
      }
    }
    function reset() {
      if (!frame && !target) return;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      canvas.hidden = true;
      trail.length = 0;
      dial = finder = 0;
      click = target = mode = null;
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
