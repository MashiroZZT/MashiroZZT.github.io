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
