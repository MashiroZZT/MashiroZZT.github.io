(() => {
  const links = [...document.querySelectorAll('.photo-link')];
  if (!links.length || !window.HTMLDialogElement) return;
  const { text, icon, canMove } = archive;
  const photos = links.map((link) => ({
    link,
    image: link.querySelector('img'),
    title: link.nextElementSibling.querySelector('span'),
    detail: link.nextElementSibling.querySelector('small'),
  }));
  const multiple = photos.length > 1;
  const dialog = document.createElement('dialog');
  dialog.className = 'viewer';
  dialog.setAttribute('aria-labelledby', 'viewer-title');
  dialog.innerHTML = `
    <div class="viewer-head">
      <span class="viewer-count"></span>
      <button type="button" data-action="play"></button>
      <button type="button" data-action="zoom"></button>
      <a data-action="open" target="_blank" rel="noopener">${icon('external')}</a>
      <button type="button" data-action="close" autofocus>${icon('close')}</button>
    </div>
    <div class="viewer-main">
      <button class="round" type="button" data-action="previous">${icon('arrow', 'left')}</button>
      <div class="viewer-stage"><img draggable="false" alt=""></div>
      <button class="round" type="button" data-action="next">${icon('arrow')}</button>
    </div>
    <div class="viewer-caption" aria-live="polite" aria-atomic="true">
      <h3 id="viewer-title"></h3><p></p>
    </div>
    <div class="filmstrip"></div>`;
  document.body.append(dialog);
  const action = (name) => dialog.querySelector(`[data-action="${name}"]`);
  const stage = dialog.querySelector('.viewer-stage');
  const image = stage.querySelector('img');
  const strip = dialog.querySelector('.filmstrip');
  archive.handleTouchDrag(stage, () => true);
  let current = 0,
    playing = false,
    timer,
    zoomed = false,
    drag;
  const label = (el, value) => {
    el.setAttribute('aria-label', value);
    el.title = value;
  };
  const two = (number) => String(number).padStart(2, '0');
  const setPlay = (value) => {
    playing = value;
    clearTimeout(timer);
    if (!multiple) return;
    label(action('play'), playing ? text('Pause slideshow', '暂停播放') : text('Play slideshow', '播放幻灯片'));
    action('play').innerHTML = icon(playing ? 'pause' : 'play');
    if (playing) timer = setTimeout(() => show(current + 1, true), 5200);
  };
  function zoom(value, x, y) {
    zoomed = value;
    if (zoomed) setPlay(false);
    const rect = image.getBoundingClientRect();
    if (value) stage.style.setProperty('--zoom-width', rect.width * 2.4 + 'px');
    const u = x == null ? 0.5 : (x - rect.left) / rect.width;
    const v = y == null ? 0.5 : (y - rect.top) / rect.height;
    stage.classList.toggle('enlarged', zoomed);
    label(action('zoom'), zoomed ? text('Fit photograph', '适应窗口') : text('Zoom in', '放大照片'));
    action('zoom').innerHTML = icon(zoomed ? 'minus' : 'zoom');
    if (zoomed) {
      stage.scrollLeft = u * stage.scrollWidth - stage.clientWidth / 2;
      stage.scrollTop = v * stage.scrollHeight - stage.clientHeight / 2;
    } else stage.scrollTo(0, 0);
  }
  function show(index, autoplay = false) {
    current = (index + photos.length) % photos.length;
    const photo = photos[current];
    zoom(false);
    setPlay(autoplay);
    image.alt = photo.image.alt;
    image.src = photo.link.href;
    if (canMove())
      image.animate(
        [
          { opacity: 0.28, transform: 'scale(.987)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 420, easing: 'ease-out' },
      );
    action('open').href = photo.link.href;
    dialog.querySelector('#viewer-title').textContent = photo.title.textContent;
    dialog.querySelector('.viewer-caption p').textContent = photo.detail?.textContent || '';
    dialog.querySelector('.viewer-count').textContent = two(current + 1) + ' / ' + two(photos.length);
    if (multiple) {
      strip.querySelector('[aria-current]')?.removeAttribute('aria-current');
      const active = strip.children[current];
      active.setAttribute('aria-current', 'true');
      strip.scrollTo({
        left: active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2,
        behavior: canMove() ? 'smooth' : 'instant',
      });
    }
  }
  function open(index, autoplay) {
    label(action('close'), text('Close photograph', '关闭照片'));
    label(action('previous'), text('Previous photograph', '上一张'));
    label(action('next'), text('Next photograph', '下一张'));
    label(action('open'), text('Open original in new tab', '在新标签页打开原图'));
    if (multiple)
      photos.forEach((photo, i) => {
        const button = strip.children[i];
        label(button, photo.title.textContent);
        const thumb = button.firstElementChild;
        if (!thumb.hasAttribute('src')) thumb.src = photo.link.href;
      });
    dialog.showModal();
    show(index, autoplay);
  }
  photos.forEach(({ link }, index) => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      open(index, false);
    });
    if (multiple) {
      const thumbnail = document.createElement('button');
      thumbnail.type = 'button';
      thumbnail.append(new Image());
      thumbnail.firstChild.alt = '';
      thumbnail.addEventListener('click', () => show(index));
      strip.append(thumbnail);
    }
  });
  if (!multiple) {
    strip.hidden = true;
    for (const name of ['play', 'previous', 'next']) action(name).hidden = true;
  }
  const start = document.querySelector('.play-collection');
  if (start) {
    start.hidden = false;
    start.addEventListener('click', () => open(0, true));
  }
  action('play').addEventListener('click', () => {
    zoom(false);
    setPlay(!playing);
  });
  action('zoom').addEventListener('click', () => zoom(!zoomed));
  action('previous').addEventListener('click', () => show(current - 1));
  action('next').addEventListener('click', () => show(current + 1));
  action('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    setPlay(false);
    zoom(false);
    drag = null;
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (multiple && ['ArrowRight', 'ArrowLeft'].includes(event.key)) {
      event.preventDefault();
      show(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
    if (event.key.toLowerCase() === 'z') zoom(!zoomed);
  });
  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    drag = {
      x: event.clientX,
      y: event.clientY,
      left: stage.scrollLeft,
      top: stage.scrollTop,
      image: event.target === image,
    };
  });
  stage.addEventListener('pointermove', (event) => {
    if (!zoomed || !drag || !event.isPrimary) return;
    stage.scrollTo(drag.left + drag.x - event.clientX, drag.top + drag.y - event.clientY);
  });
  stage.addEventListener('pointerup', (event) => {
    if (!drag || !event.isPrimary) return;
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    const onImage = drag.image;
    drag = null;
    if (Math.hypot(dx, dy) < 8) {
      if (onImage) zoom(!zoomed, event.clientX, event.clientY);
      else dialog.close();
    } else if (multiple && !zoomed && Math.abs(dx) > Math.max(45, Math.abs(dy)))
      show(current + (dx > 0 ? -1 : 1));
  });
  stage.addEventListener('pointercancel', () => {
    drag = null;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) setPlay(false);
  });
})();
