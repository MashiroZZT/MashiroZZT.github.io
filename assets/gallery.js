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
    <div class="viewer-veil"></div>
    <div class="viewer-head">
      <span class="viewer-count"></span>
      <button type="button" data-action="play"></button>
      <button type="button" data-action="zoom"></button>
      <a data-action="open" target="_blank" rel="noopener">${icon('external')}</a>
      <button type="button" data-action="close" autofocus>${icon('close')}</button>
    </div>
    <div class="viewer-main">
      <button class="round" type="button" data-action="previous">${icon('arrow', 'left')}</button>
      <div class="viewer-stage">
        <div class="viewer-layer" aria-hidden="true" hidden></div>
        <img draggable="false" decoding="sync" alt="">
        <div class="viewer-marks" aria-hidden="true"></div>
        <div class="viewer-gate" aria-hidden="true"></div>
      </div>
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
  const caption = dialog.querySelector('.viewer-caption');
  const veil = dialog.querySelector('.viewer-veil');
  const layer = stage.querySelector('.viewer-layer');
  const marks = stage.querySelector('.viewer-marks');
  const gate = stage.querySelector('.viewer-gate');
  const controls = [...dialog.querySelectorAll('.viewer-head, .round, .viewer-caption, .filmstrip')];
  archive.handleTouchDrag(stage, () => true);
  let current = 0,
    playing = false,
    timer,
    zoomed = false,
    origin,
    closing = false,
    wipe,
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
    action('play').classList.toggle('playing', playing);
    action('play').innerHTML = icon(playing ? 'pause' : 'play');
    if (playing) timer = setTimeout(() => show(current + 1, true), 5200);
  };
  // Keep a single active transition. No queued clicks, stale load callbacks or lingering layers.
  const animations = [];
  const moving = () => canMove() && !!image.animate;
  const ease = 'cubic-bezier(.21,.75,.2,1)';
  const rest = { transform: 'none', opacity: 1 };
  const shift = (x, scale, opacity) => ({
    transform: `translate3d(${x}px,0,0) scale(${scale})`,
    opacity,
  });
  function animate(node, frames, duration, easing = ease) {
    const animation = node.animate(frames, { duration, easing, fill: 'both' });
    animations.push(animation);
    return animation;
  }
  function reset() {
    drag = null;
    wipe = null;
    image.onload = image.onerror = null;
    for (const animation of animations) {
      animation.onfinish = null;
      animation.cancel();
    }
    animations.length = 0;
    origin?.link.classList.remove('viewer-origin');
    stage.classList.remove('flying', 'swiping', 'departing', 'waiting');
    layer.hidden = true;
    for (const node of [image, layer]) node.style.transform = node.style.opacity = '';
  }

  // Close the viewfinder around the final crop, after the photo has landed.
  function focusMarks(duration, out = false) {
    const away = { opacity: 0, transform: 'scale(1.045)' };
    const frames = [away, away, rest];
    animate(marks, out ? frames.reverse() : frames, duration, 'ease-in-out');
  }

  // Map the fitted image into an arbitrary crop, including the thumbnail's object-position
  // and hover scale. The clipping edges are local to the image before the transform.
  function project(fit, box, clip, cover = false, position = [0.5, 0.5]) {
    const k = (cover ? Math.max : Math.min)(box.width / fit.width, box.height / fit.height);
    const w = fit.width * k,
      h = fit.height * k;
    const x = box.left + (box.width - w) * position[0];
    const y = box.top + (box.height - h) * position[1];
    const dx = x - fit.left + (w - fit.width) / 2;
    const dy = y - fit.top + (h - fit.height) / 2;
    const inset = [clip.top - y, x + w - clip.right, y + h - clip.bottom, clip.left - x];
    return {
      transform: `translate3d(${dx}px,${dy}px,0) scale(${k})`,
      clipPath: 'inset(' + inset.map((d) => Math.max(0, d / k) + 'px').join(' ') + ')',
    };
  }
  function fly(out, from) {
    const fit = image.getBoundingClientRect();
    const rect = origin.link.getBoundingClientRect();
    const style = getComputedStyle(origin.image);
    const shared = origin === photos[current];
    const duration = out ? 390 : 560;
    const curve = out ? 'cubic-bezier(.32,.03,.18,1)' : ease;
    let small = { transform: 'scale(.94)', opacity: 0 };
    const visible =
      rect.bottom > 0 && rect.top < innerHeight && getComputedStyle(origin.link.parentElement).opacity > 0;
    if (fit.width && fit.height && rect.width && visible) {
      const position = style.objectPosition.split(' ').map((p) => parseFloat(p) / 100);
      small = project(fit, origin.image.getBoundingClientRect(), rect, style.objectFit === 'cover', position);
      if (shared) origin.link.classList.add('viewer-origin');
      else small.opacity = 0;
    }
    stage.classList.add('flying');
    const full = from || { ...rest, clipPath: 'inset(0px)' };
    const fade = (node, offset) => {
      // Fade out the page header before the viewer's controls take its place.
      const hidden = { opacity: 0, transform: `translateY(${offset}px)` };
      const frames = node === veil ? [hidden, rest, rest] : [hidden, hidden, rest];
      animate(node, out ? frames.reverse() : frames, duration, curve);
    };
    fade(veil, 0);
    for (const node of controls) fade(node, node.classList.contains('viewer-head') ? -10 : 10);
    focusMarks(duration, out);
    animate(image, out ? [full, small] : [small, full], duration, curve).onfinish = () => {
      if (closing) finish();
      else reset();
    };
  }
  function finish() {
    reset();
    closing = false;
    dialog.close();
  }
  function close() {
    if (!dialog.open || closing) return;
    closing = true;
    setPlay(false);
    if (stage.classList.contains('flying') && moving()) {
      for (const animation of animations) animation.reverse();
      return;
    }
    const rect = image.getBoundingClientRect();
    const clip = zoomed ? stage.getBoundingClientRect() : rect;
    reset();
    zoom(false);
    if (!moving() || !rect.width) return finish();
    fly(true, project(image.getBoundingClientRect(), rect, clip));
  }

  function zoom(value, x, y, smooth = false) {
    const before = smooth && moving() ? image.getBoundingClientRect() : null;
    if (smooth) reset();
    zoomed = value;
    if (zoomed) setPlay(false);
    const rect = zoomed && image.getBoundingClientRect();
    label(action('zoom'), zoomed ? text('Fit photograph', '适应窗口') : text('Zoom in', '放大照片'));
    action('zoom').innerHTML = icon(zoomed ? 'minus' : 'zoom');
    if (zoomed) {
      const u = x == null ? 0.5 : (x - rect.left) / rect.width;
      const v = y == null ? 0.5 : (y - rect.top) / rect.height;
      stage.style.setProperty('--zoom-width', rect.width * 2.4 + 'px');
      stage.classList.add('enlarged');
      stage.scrollLeft = u * stage.scrollWidth - stage.clientWidth / 2;
      stage.scrollTop = v * stage.scrollHeight - stage.clientHeight / 2;
    } else {
      stage.classList.remove('enlarged');
      stage.scrollTo(0, 0);
    }
    if (before?.width) {
      const { transform } = project(image.getBoundingClientRect(), before, before);
      if (!zoomed) focusMarks(350);
      animate(image, [{ transform }, rest], 350).onfinish = reset;
    }
  }

  const wrap = (index) => (index + photos.length) % photos.length;
  function size(node, photo) {
    const w = Number(photo.image.getAttribute('width'));
    const h = Number(photo.image.getAttribute('height'));
    if (!w || !h) {
      node.style.removeProperty('--native');
      node.style.removeProperty('--aspect');
      return;
    }
    node.style.setProperty('--native', w + 'px');
    node.style.setProperty('--aspect', w / h);
  }
  function preview(photo) {
    size(layer, photo);
    layer.style.backgroundImage = `url("${photo.link.href}")`;
    layer.hidden = false;
  }
  // A shared moving edge replaces the photograph, including when the two
  // aspect ratios differ. Each print moves just a little behind the gate.
  function advance(direction, duration, previous) {
    const before = layer.getBoundingClientRect();
    const after = image.getBoundingClientRect();
    const half = Math.max(before.width, after.width) / 2;
    const travel = half * 0.14;
    const edge = half + travel;
    // A symmetric curve keeps both prints aligned when the user reverses.
    const curve = 'cubic-bezier(.42,.03,.58,.97)';
    const cut = (side, px) => {
      const inset = px + 'px';
      return side > 0 ? 'inset(0 0 0 ' + inset + ')' : 'inset(0 ' + inset + ' 0 0)';
    };
    const outgoing = [
      { ...rest, clipPath: cut(-direction, before.width / 2 - edge) },
      { ...shift(-direction * travel, 1, 1), clipPath: cut(-direction, before.width / 2 + half) },
    ];
    const incoming = [
      { ...shift(direction * travel, 1, 1), clipPath: cut(direction, after.width / 2 + half - 1) },
      { ...rest, clipPath: cut(direction, after.width / 2 - edge - 1) },
    ];
    gate.style.height = Math.max(before.height, after.height) + 'px';
    const track = animate(
      gate,
      [
        shift(direction * edge, 1, 0),
        { opacity: 1, offset: 0.15 },
        { opacity: 1, offset: 0.85 },
        shift(-direction * edge, 1, 0),
      ],
      duration,
      curve,
    );
    wipe = { previous, direction, track };
    animate(layer, outgoing, duration, curve);
    animate(image, incoming, duration, curve).onfinish = reset;
  }
  function show(index, autoplay = false, swipe = null) {
    if (closing) return;
    const previous = photos[current];
    const opening = !dialog.open;
    const change = !opening && current !== wrap(index) && moving();
    const reversing = change && !swipe && wipe?.previous === photos[wrap(index)];
    const direction = reversing ? -wipe.direction : Math.sign(index - current);
    const elapsed = reversing ? wipe.track.currentTime : 0;
    const outgoing =
      change && !swipe && !reversing && (zoomed || animations.length) ? image.getBoundingClientRect() : null;
    const keepPreview = change && image.onload;
    reset();
    current = wrap(index);
    const photo = photos[current];
    zoom(false);
    setPlay(autoplay);
    if (keepPreview) layer.hidden = false;
    else if (change) preview(previous);
    size(image, photo);
    size(marks, photo);
    image.alt = photo.image.alt;
    image.src = photo.link.href;
    if (change) {
      const distance = Math.min(160, stage.clientWidth * 0.22);
      const enter = swipe?.next || shift(direction * distance, 0.97, 0);
      const exit = swipe ? shift(-direction * swipe.width, 0.95, 1) : shift(-direction * distance, 0.96, 0);
      const duration = swipe ? 420 - swipe.progress * 180 : 485;
      if (swipe) {
        stage.classList.add('departing');
        Object.assign(layer.style, swipe.active);
      }
      const slide = () => {
        image.onload = image.onerror = null;
        stage.classList.remove('waiting');
        if (!swipe && !outgoing && CSS.supports('clip-path', 'inset(0)')) advance(direction, duration, previous);
        else {
          const start = outgoing?.width ? project(layer.getBoundingClientRect(), outgoing, outgoing) : rest;
          animate(layer, [swipe?.active || start, exit], duration);
          animate(image, [enter, rest], duration).onfinish = reset;
        }
        focusMarks(duration);
        const offset = shift(direction * 24, 1, 0);
        animate(caption.firstElementChild, [offset, rest], duration);
        animate(caption.lastElementChild, [offset, offset, rest], duration, 'ease-out');
        // Swapping the two images at the complementary time retraces the
        // interrupted wipe without briefly exposing either full photograph.
        if (reversing) {
          for (const animation of animations) animation.currentTime = duration - elapsed;
        }
      };
      if (image.complete || reversing) slide();
      else {
        image.style.opacity = '0';
        stage.classList.add('waiting');
        image.onload = image.onerror = slide;
      }
    }
    action('open').href = photo.link.href;
    dialog.querySelector('#viewer-title').textContent = photo.title.textContent;
    dialog.querySelector('.viewer-caption p').textContent = photo.detail?.textContent || '';
    dialog.querySelector('.viewer-count').textContent = two(current + 1) + ' / ' + two(photos.length);
    if (opening) dialog.showModal();
    if (multiple) {
      strip.querySelector('[aria-current]')?.removeAttribute('aria-current');
      const active = strip.children[current];
      active.setAttribute('aria-current', 'true');
      strip.style.setProperty('--index', current);
      strip.scrollTo({
        left: active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2,
        behavior: change ? 'smooth' : 'instant',
      });
    }
  }
  function open(index, autoplay) {
    if (dialog.open) return;
    dialog.classList.toggle('overlay-scrollbar', innerWidth === document.documentElement.clientWidth);
    origin = photos[index];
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
    show(index, autoplay);
    if (moving()) fly(false);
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
    if (closing) return;
    if (zoomed) zoom(false, null, null, true);
    setPlay(!playing);
  });
  const toggleZoom = (x, y) => {
    if (!closing) zoom(!zoomed, x, y, true);
  };
  action('zoom').addEventListener('click', () => toggleZoom());
  action('previous').addEventListener('click', () => show(current - 1));
  action('next').addEventListener('click', () => show(current + 1));
  action('close').addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    setPlay(false);
    zoom(false);
    reset();
    closing = false;
  });
  document.addEventListener('motionchange', () => {
    if (dialog.open && !canMove()) closing ? finish() : reset();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (multiple && ['ArrowRight', 'ArrowLeft'].includes(event.key)) {
      event.preventDefault();
      show(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
    if (event.key.toLowerCase() === 'z' && !event.repeat) toggleZoom();
  });
  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || closing) return;
    reset();
    stage.setPointerCapture(event.pointerId);
    drag = {
      width: stage.clientWidth,
      x: event.clientX,
      y: event.clientY,
      left: stage.scrollLeft,
      top: stage.scrollTop,
      image: event.target === image,
    };
  });
  // The outgoing photograph follows the finger; the next one approaches from behind.
  // Reuse those same transforms as the first keyframes after release.
  function scrub(dx) {
    const step = dx < 0 ? 1 : -1;
    if (step !== drag.step) {
      drag.step = step;
      stage.classList.add('swiping');
      preview(photos[wrap(current + step)]);
    }
    const progress = Math.min(1, Math.abs(dx) / drag.width);
    drag.progress = progress;
    drag.active = shift(dx, 1 - 0.05 * progress, 1);
    drag.next = shift(
      step * drag.width * 0.28 * (1 - progress),
      0.94 + 0.06 * progress,
      Math.min(1, 1.6 * progress),
    );
    Object.assign(image.style, drag.active);
    Object.assign(layer.style, drag.next);
  }
  stage.addEventListener('pointermove', (event) => {
    if (!drag || !event.isPrimary) return;
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    if (zoomed) stage.scrollTo(drag.left - dx, drag.top - dy);
    else if (multiple && (drag.step || Math.abs(dx) > Math.max(6, Math.abs(dy)))) {
      if (playing) setPlay(false);
      if (moving()) scrub(dx);
    }
  });
  function settle() {
    const gesture = drag;
    drag = null;
    if (!gesture?.step) return;
    animate(image, [gesture.active, rest], 310).onfinish = reset;
    animate(layer, [gesture.next, shift(gesture.step * gesture.width * 0.28, 0.94, 0)], 310);
  }
  stage.addEventListener('pointerup', (event) => {
    if (!drag || !event.isPrimary) return;
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    if (multiple && !zoomed && Math.abs(dx) > Math.max(45, Math.abs(dy))) {
      if (moving()) scrub(dx);
      show(current + (dx > 0 ? -1 : 1), false, drag);
    } else if (drag.step || Math.hypot(dx, dy) >= 8) settle();
    else if (drag.image) toggleZoom(event.clientX, event.clientY);
    else close();
  });
  stage.addEventListener('pointercancel', settle);
  stage.addEventListener('lostpointercapture', settle);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) setPlay(false);
  });
})();
