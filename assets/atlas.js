/* Map and globe share one selection, one index, and the same 61 directed routes. */
const atlas = (() => {
  const { text, icon, canMove } = archive;
  const chart = document.querySelector('.world-chart');
  const stage = chart.querySelector('.map-stage');
  const tooltip = chart.querySelector('.atlas-tooltip');
  const anchor = tooltip.parentElement;
  const world = chart.querySelector('.atlas-world');
  const flights = JSON.parse(chart.querySelector('.atlas-flights').textContent);
  const layer = chart.querySelector('.flight-layer');
  const coord = chart.querySelector('#atlas-coordinate');
  const link = chart.querySelector('#atlas-photo-link');
  const routes = chart.querySelector('.routes-switch');
  const list = document.querySelector('#place-index');
  const search = list.querySelector('input');
  const results = list.querySelector('.place-results');
  const earth = chart.querySelector('.earth-view');
  const modes = chart.querySelectorAll('[data-mode]');
  const places = [...stage.querySelectorAll('.place-marker')].map((marker) => {
    const d = marker.dataset;
    return {
      marker,
      slug: d.city,
      departures: flights.filter((flight) => flight.from === d.city),
      lat: Number(d.lat),
      lon: Number(d.lon),
      x: Number(d.x),
      y: Number(d.y),
      url: marker.getAttribute('href'),
      name: () => text(d.place, d.placeZh),
      region: () => text(d.region, d.regionZh),
      keywords: [d.city, d.place, d.placeZh, d.region, d.regionZh].join(' '),
    };
  });
  const bySlug = new Map(places.map((place) => [place.slug, place]));
  let all = routes.getAttribute('aria-pressed') === 'true';
  let selected = null;
  let hovered = null;
  let globe = null;
  let shownRoutes;
  const globeLabel = earth.querySelector('.earth-label');
  // Keep the SVG static as it passes through the viewport. The route traces
  // resume from their own playheads when the page has settled.
  let flatVisible = false;
  function syncTraces() {
    stage.classList.toggle('pause-traces', !flatVisible || !!archive.scrolling?.());
  }
  new IntersectionObserver(([entry]) => {
    flatVisible = entry.isIntersecting;
    syncTraces();
  }).observe(stage);
  window.addEventListener('scroll', syncTraces, { passive: true });
  document.addEventListener('archive-scrollend', syncTraces);
  function setHints() {
    const onGlobe = stage.hidden;
    chart.querySelector('.hover-hint').textContent = onGlobe
      ? text(
          'Drag to rotate. Hover for flights. Click to explore.',
          '拖动旋转，悬停查看出发航线，点击探索地点。',
        )
      : text(
          'Scroll to zoom. Hover for flights. Click to explore.',
          '滚轮缩放，悬停查看出发航线，点击探索地点。',
        );
    chart.querySelector('.touch-hint').textContent = onGlobe
      ? text(
          'Drag to rotate. Tap a star for flights, then its name to explore.',
          '拖动旋转，轻触星标看航线，点击地名进入。',
        )
      : text(
          'Swipe to pan. Pinch to zoom. Tap a star for flights, then its name to explore.',
          '左右滑动，双指缩放。点星标看航线，点地名进入。',
        );
  }
  function setRoutes(active) {
    // Keep the outgoing SVG intact while its points curl into the globe.
    if (stage.hidden) return;
    const key = [canMove(), all ? 'all' : active?.slug].join('/');
    if (key === shownRoutes) return;
    shownRoutes = key;
    layer.replaceChildren();
    const displayed = all ? flights : active?.departures ?? [];
    for (const [i, f] of displayed.entries()) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('class', 'flight-route' + (all ? ' network' : ''));
      path.setAttribute('d', f.d);
      path.setAttribute('pathLength', '1');
      path.dataset.from = f.from;
      path.dataset.to = f.to;
      path.style.animationDelay = i * (all ? 14 : 55) + 'ms';
      layer.append(path);
      if (canMove()) {
        const dot = document.createElementNS(path.namespaceURI, 'circle');
        dot.setAttribute('r', all ? '5.3' : '7');
        dot.setAttribute('class', 'flight-beacon');
        dot.style.offsetPath = 'path("' + f.d + '")';
        if (all) {
          const from = bySlug.get(f.from), to = bySlug.get(f.to);
          const span = Math.hypot(to.x - from.x, to.y - from.y);
          dot.style.animationDuration = (2.2 + span / 320).toFixed(2) + 's';
        }
        dot.style.animationDelay = i * (all ? 47 : 185) + 'ms';
        layer.append(dot);
      }
    }
  }
  function position() {
    const place = hovered || selected;
    if (!place || stage.hidden) return;
    const transform = world.getScreenCTM();
    if (!transform) return;
    const p = new DOMPoint(place.x, place.y).matrixTransform(transform);
    const r = stage.getBoundingClientRect();
    anchor.hidden = p.x < r.left || p.x > r.right || p.y < r.top || p.y > r.bottom;
    const margin = tooltip.offsetWidth / 2 + 8;
    // Screen coordinates include the chapter's scale on scroll.
    const localX = ((p.x - r.left) * stage.offsetWidth) / r.width;
    const x = Math.max(margin, Math.min(localX, stage.offsetWidth - margin));
    const y = ((p.y - r.top) * stage.offsetHeight) / r.height;
    tooltip.classList.toggle('below', y < 56);
    anchor.style.transform = 'translate(' + (x + stage.scrollLeft) + 'px,' + (y < 56 ? y + 60 : y - 17) + 'px)';
  }
  const degree = (v, negative, positive) => Math.abs(v).toFixed(2) + '° ' + (v < 0 ? negative : positive);
  function update() {
    const active = hovered || selected;
    const destinations = new Set(active?.departures.map((flight) => flight.to));
    for (const place of places) {
      const on = place === active;
      place.marker.classList.toggle('is-active', on);
      place.marker.classList.toggle('is-lit', destinations.has(place.slug));
    }
    tooltip.textContent = active ? active.name() : '';
    anchor.hidden = !active;
    const pinned = active && active === selected;
    // A tapped name is a large direct link. Hover alone never creates a moving target.
    for (const tag of [tooltip, globeLabel]) {
      if (pinned) tag.href = active.url;
      else tag.removeAttribute('href');
    }
    if (active) {
      position();
      coord.value =
        (pinned ? '' : active.name() + ' · ') +
        degree(active.lat, 'S', 'N') +
        ' / ' +
        degree(active.lon, 'W', 'E');
      link.href = active.url;
      link.querySelector('span').textContent = text('Explore ', '探索') + active.name();
    } else {
      coord.value = '';
    }
    link.hidden = !pinned;
    routes.setAttribute('aria-pressed', String(all));
    setRoutes(active);
    // Emphasise departures without restarting the other routes' animation clocks.
    if (!stage.hidden && all) {
      for (const path of layer.querySelectorAll('.network')) {
        path.classList.toggle('departure', path.dataset.from === active?.slug);
      }
    }
    globe?.highlight(active, all);
  }
  let checkHover = false;
  function select(place) {
    checkHover = false;
    selected = place;
    hovered = null;
    update();
  }
  function hover(place) {
    if (place === hovered || globe?.projecting) return;
    hovered = place;
    update();
  }
  function locate(place, zoom = false) {
    if (stage.hidden) globe.focus(place);
    else stage.dispatchEvent(new CustomEvent(zoom ? 'atlaslocate' : 'atlasfocus', { detail: place }));
  }
  // Markers pass beneath a stationary mouse while scrolling. Resolve just
  // the final hover instead of rebuilding routes for every point on the way.
  document.addEventListener('archive-scrollend', () => {
    if (!checkHover) return;
    checkHover = false;
    if (stage.hidden || stage.classList.contains('is-gesturing')) return;
    const marker = stage.querySelector('.place-marker:hover');
    hover(marker ? bySlug.get(marker.dataset.city) : null);
  });
  for (const place of places) {
    const marker = place.marker;
    marker.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || stage.classList.contains('is-gesturing')) return;
      if (archive.scrolling()) checkHover = true;
      else hover(place);
    });
    marker.addEventListener('pointerleave', () => {
      if (hovered !== place) return;
      if (archive.scrolling()) checkHover = true;
      else hover(null);
    });
    marker.addEventListener('focus', () => {
      locate(place);
      select(place);
    });
    marker.addEventListener('keydown', (event) => {
      if (event.key === ' ') {
        event.preventDefault();
        select(selected === place ? null : place);
      }
    });
    marker.addEventListener('pointerdown', (event) => event.preventDefault());
    marker.addEventListener('pointerup', (event) => {
      if (event.pointerType !== 'mouse' && !stage.classList.contains('is-gesturing')) {
        event.preventDefault();
        select(selected === place ? null : place);
      }
    });
    marker.addEventListener('click', (event) => {
      if (!stage.classList.contains('is-interactive')) return;
      if (event.detail > 0 && !event.ctrlKey && !event.metaKey) event.preventDefault();
    });
  }
  stage.addEventListener('atlasphotoclick', (event) => {
    location.assign(event.detail.marker.getAttribute('href'));
  });
  stage.addEventListener('atlasemptytap', () => select(null));
  stage.addEventListener('atlasgesturestart', () => hover(null));
  stage.addEventListener('atlasviewchange', position);
  stage.addEventListener('scroll', position, { passive: true });
  window.addEventListener('resize', position);
  chart.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') select(null);
  });
  routes.addEventListener('click', () => {
    all = !all;
    update();
  });

  function switchMode(useGlobe, animate = true) {
    if (stage.hidden === useGlobe) return;
    hovered = null;
    // Inactive controls stay out of the focus order, including during the fold.
    stage.inert = useGlobe;
    earth.inert = !useGlobe;
    stage.hidden = useGlobe;
    earth.hidden = !useGlobe;
    globe.setProjection(useGlobe, selected, animate && canMove() && !document.hidden);
    setHints();
    modes[0].setAttribute('aria-pressed', String(!useGlobe));
    modes[1].setAttribute('aria-pressed', String(useGlobe));
    if (!useGlobe) {
      stage.dispatchEvent(new Event('atlasshow'));
      if (selected) locate(selected);
    }
    update();
  }
  modes[0].addEventListener('click', () => switchMode(false));
  modes[1].addEventListener('click', () => switchMode(true));
  modes[1].hidden = true;

  // The index is also a keyboard-accessible alternative to picking small markers.
  const normalize = (s) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replaceAll('ø', 'o');
  const rows = [...places]
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((place) => {
      const row = document.createElement('div');
      row.className = 'place-row';
      row.innerHTML = `<a href="${place.url}"><span></span>${icon('external')}<small></small></a><button type="button">${icon('locate')}</button>`;
      results.append(row);
      const button = row.querySelector('button');
      button.addEventListener('click', () => {
        list.close();
        all = false;
        select(place);
        locate(place, true);
        chart.querySelector('.map-viewport').scrollIntoView({ block: 'center' });
        link.focus({ preventScroll: true });
      });
      return { row, button, place, keywords: normalize(place.keywords) };
    });
  function translate() {
    for (const { place, row, button } of rows) {
      row.querySelector('span').textContent = place.name();
      row.querySelector('small').textContent = place.region();
      button.title = text('Locate on map: ', '在地图上查看') + place.name();
      button.setAttribute('aria-label', button.title);
    }
    search.placeholder = text('Search places', '搜索地点');
    setHints();
    update();
  }
  function filter() {
    const value = normalize(search.value.trim());
    let found = false;
    for (const { row, keywords } of rows) {
      row.hidden = !keywords.includes(value);
      if (!row.hidden) found = true;
    }
    list.querySelector('.empty-results').hidden = found;
  }
  search.addEventListener('input', filter);
  search.addEventListener('keydown', (e) => {
    if (!e.isComposing && e.key === 'Enter') results.querySelector('.place-row:not([hidden]) button')?.click();
  });
  chart.querySelector('.browse-places').addEventListener('click', () => {
    search.value = '';
    filter();
    list.showModal();
    results.scrollTop = 0;
  });
  const credits = document.querySelector('#credits');
  const creditLink = document.querySelector('.open-credits');
  if (credits.showModal) {
    creditLink.setAttribute('aria-haspopup', 'dialog');
    creditLink.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      credits.showModal();
    });
  }
  for (const dialog of [list, credits]) {
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (
        event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom
      )
        dialog.close();
    });
  }
  document.addEventListener('archive-language', translate);
  document.addEventListener('motionchange', update);
  chart.querySelector('.atlas-toolbar').hidden = false;
  translate();
  return {
    places,
    flights,
    bySlug,
    select,
    hover,
    attach(controller) {
      globe = controller;
      modes[1].hidden = false;
      if (matchMedia('(max-width: 760px)').matches) switchMode(true, false);
    },
  };
})();
