/* Orthographic projection of the same coastline and coordinates as the flat atlas. */
(() => {
  const canvas = document.querySelector('canvas.earth');
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof landRows === 'undefined') return;
  const { canMove } = archive;
  const interactive = canvas.closest('.earth-view') !== null;
  const controls = document.querySelector('.atlas-view-controls');
  const label = document.querySelector('.earth-label');
  const tau = 2 * Math.PI,
    rad = Math.PI / 180;
  const { cos, sin } = Math;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  function vector(lon, lat) {
    return [cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)];
  }
  const origin = interactive ? null : { lon: +canvas.dataset.lon, lat: +canvas.dataset.lat };
  const stops = [...document.querySelectorAll('.place-stop')].map((link) => ({
    link,
    lon: +link.dataset.lon,
    lat: +link.dataset.lat,
    kind: link.dataset.kind,
  }));
  const places = interactive ? atlas.places : [origin, ...stops];
  const markers = places.map((place) => ({
    place,
    point: vector(place.lon * rad, place.lat * rad),
    color: { chengdu: '#ffcf83', seattle: '#7bffe0', 'new-york': '#d4b6ff' }[place.slug] || '#f6fdff',
  }));
  const dots = [];
  const grid = [];
  function buildSurface() {
    if (dots.length) return;
    landRows.forEach(([count, ...pairs], row) => {
      const lat = Math.PI * ((row + 0.5) / landRows.length - 0.5);
      for (let j = 0; j < pairs.length; j += 2) {
        for (let i = pairs[j]; i < pairs[j + 1]; i++) dots.push(vector(tau * ((i + 0.5) / count - 0.5), lat));
      }
    });
    for (let lat = -75; lat <= 75; lat += 15) {
      grid.push(Array.from({ length: 121 }, (_, i) => vector(i * 3 * rad, lat * rad)));
    }
    for (let lon = 0; lon < 360; lon += 15) {
      grid.push(Array.from({ length: 61 }, (_, i) => vector(lon * rad, (i * 3 - 90) * rad)));
    }
  }

  // Interpolate along the shorter great-circle arc, then lift it above the surface.
  function arc(start, end) {
    const a = vector(start.lon * rad, start.lat * rad);
    const b = vector(end.lon * rad, end.lat * rad);
    const angle = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
    return Array.from({ length: 66 }, (_, i) => {
      const t = i / 65;
      const height = 1 + 0.115 * angle * sin(Math.PI * t);
      return a.map((v, j) => (height * (v * sin((1 - t) * angle) + b[j] * sin(t * angle))) / sin(angle));
    });
  }
  const routes = interactive
    ? atlas.flights.map((f) => ({
        from: atlas.bySlug.get(f.from),
        to: atlas.bySlug.get(f.to),
      }))
    : stops
        .filter((p) => p.kind !== 'near')
        .map((place) => (place.kind === 'out' ? { from: origin, to: place } : { from: place, to: origin }));
  const startLon = interactive ? -108 : origin.lon;
  const startLat = interactive ? 35 : origin.lat;
  let lon = startLon,
    lat = startLat,
    zoom = 1;
  let active = origin,
    all = false,
    turning = false,
    enabled = !interactive,
    inView = false;
  let frame = 0,
    previous = 0,
    elapsed = 0,
    rotation = null;
  let width, height, radius, cx, cy, slon, clon, slat, clat;
  const pointers = new Map();
  let dragged = false;

  // World axes become screen east, north and camera depth.
  function project(p, result) {
    const depth = slon * p[0] + clon * p[2];
    result.x = cx + radius * (clon * p[0] - slon * p[2]);
    result.y = cy - radius * (clat * p[1] - slat * depth);
    result.z = slat * p[1] + clat * depth;
    return result;
  }
  // Reuse the coastline while only markers and route beacons are moving.
  const cache = document.createElement('canvas');
  const surfaceContext = cache.getContext('2d');
  let surfaceKey;
  function circle(x, y, r, color, context = ctx) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, tau);
    context.fill();
  }
  function surface(ctx) {
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.95, cx, cy, radius * 1.19);
    glow.addColorStop(0, '#69c9ff4d');
    glow.addColorStop(0.25, '#2e91db27');
    glow.addColorStop(1, '#1d537200');
    circle(cx, cy, radius * 1.19, glow, ctx);
    const sea = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.45, 0, cx, cy, radius);
    sea.addColorStop(0, '#163d5c');
    sea.addColorStop(0.7, '#09192f');
    sea.addColorStop(0.95, '#0b203c');
    sea.addColorStop(1, '#306386');
    circle(cx, cy, radius, sea, ctx);
    ctx.strokeStyle = '#b3eeff99';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    const result = {};
    ctx.beginPath();
    for (const curve of grid) {
      let pen = false;
      for (const point of curve) {
        const { x, y, z } = project(point, result);
        if (z < 0) {
          pen = false;
          continue;
        }
        if (pen) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        pen = true;
      }
    }
    ctx.strokeStyle = '#6eb7e731';
    ctx.lineWidth = 0.65;
    ctx.stroke();
    ctx.beginPath();
    const size = clamp(radius * 0.0066, 0.7, 3.2);
    for (const point of dots) {
      const { x, y, z } = project(point, result);
      if (z < 0) continue;
      const r = size * (0.36 + 0.64 * z);
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, tau);
    }
    const land = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    land.addColorStop(0, '#abfff2');
    land.addColorStop(0.48, '#74bfe3');
    land.addColorStop(1, '#3466ac');
    ctx.fillStyle = land;
    ctx.fill();
  }
  function drawRoute(route, index, animate) {
    const points = (route.points ??= arc(route.from, route.to));
    const dot = Math.floor(((elapsed * 0.29 + index * 0.183) % 1) * points.length);
    let pen = false,
      beacon;
    const projected = {};
    const highlighted = active && (route.from === active || route.to === active);
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const { x, y, z } = project(points[i], projected);
      // Hide sections behind the Earth, retaining the arc above the limb.
      if (z < 0 && (x - cx) ** 2 + (y - cy) ** 2 < radius ** 2) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      pen = true;
      if (animate && i === dot) beacon = { x, y };
    }
    ctx.lineWidth = highlighted ? 1.35 : 1;
    ctx.strokeStyle = highlighted ? '#9affdece' : '#86d7ff73';
    ctx.stroke();
    if (beacon) circle(beacon.x, beacon.y, 1.9, '#f8ffff');
  }
  function paint() {
    const animate = canMove();
    cx = width / 2;
    cy = height / 2;
    radius = Math.min(width, height) * 0.418 * zoom;
    slon = sin(lon * rad);
    clon = cos(lon * rad);
    slat = sin(lat * rad);
    clat = cos(lat * rad);
    ctx.clearRect(0, 0, width, height);
    if (rotation || pointers.size || (turning && !active && animate)) {
      surface(ctx);
    } else {
      const key = [lon, lat, zoom].join(',');
      if (key !== surfaceKey) {
        surfaceKey = key;
        cache.width = canvas.width;
        cache.height = canvas.height;
        surfaceContext.setTransform(ctx.getTransform());
        surface(surfaceContext);
      }
      ctx.drawImage(cache, 0, 0, width, height);
    }
    routes.forEach((route, i) => {
      if (!interactive || all || route.from === active) drawRoute(route, i, animate);
    });
    let showLabel = false;
    for (const mark of markers) {
      const { x, y, z, place } = project(mark.point, mark);
      if (z < 0.01) continue;
      const on = place === active || place === origin;
      const color = on ? '#95ffe8' : mark.color;
      const size = on ? 5 : place.slug && place.slug in special ? 4 : 2.6;
      if (on) {
        const r = size * (3 + (animate ? Math.sin(elapsed * 2) : 0));
        circle(x, y, r, color + '22');
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = color + 'bb';
        ctx.stroke();
        if (label && x > 0 && x < width && y > 0 && y < height) {
          showLabel = true;
          label.style.left = clamp(x, 70, width - 70) + 'px';
          label.style.top = (y < 55 ? y + 60 : y - 20) + 'px';
          if (label.textContent !== place.name()) label.textContent = place.name();
        }
      }
      circle(x, y, size * 2.3, color + '44');
      circle(x, y, size, color);
    }
    if (label && label.hidden === showLabel) label.hidden = !showLabel;
  }
  const special = { seattle: true, 'new-york': true, chengdu: true };
  function redraw() {
    if (enabled && inView && !document.hidden && !frame) frame = requestAnimationFrame(loop);
  }
  function loop(now) {
    frame = 0;
    if (!enabled || !inView || document.hidden || !width || !height) return;
    const delta = Math.min(0.06, (now - previous) / 1000);
    const ambient = canMove() && (turning || active || all || !interactive);
    if (ambient && !pointers.size && !rotation && delta < 0.032) return redraw();
    previous = now;
    elapsed += delta;
    if (rotation) {
      const t = canMove() ? Math.min(1, (now - rotation.time) / 820) : 1;
      const ease = 1 - (1 - t) ** 3;
      lon = rotation.x + rotation.dx * ease;
      lat = rotation.y + rotation.dy * ease;
      if (t === 1) rotation = null;
    } else if (turning && canMove() && !pointers.size && !active) lon += delta * 3;
    paint();
    if (ambient || rotation) redraw();
  }
  function size() {
    if (!enabled) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(devicePixelRatio, 2, Math.sqrt(2100000 / (width * height)));
    surfaceKey = null;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    buildSurface();
    redraw();
  }
  function focus(place) {
    const shortest = ((((place.lon - lon) % 360) + 540) % 360) - 180;
    rotation = { x: lon, y: lat, dx: shortest, dy: place.lat - lat, time: performance.now() };
    turning = false;
    redraw();
  }
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver((entries) => {
    inView = entries[0].isIntersecting;
    if (inView) size();
  }).observe(canvas);
  document.addEventListener('motionchange', redraw);
  document.addEventListener('visibilitychange', redraw);
  if (!interactive) {
    // Place pages use a non-interactive inset. Show its connections on hover or focus.
    for (const place of stops) {
      const preview = () => {
        active = place;
        redraw();
      };
      const restore = () => {
        active = origin;
        redraw();
      };
      place.link.addEventListener('pointerenter', preview);
      place.link.addEventListener('pointerleave', restore);
      place.link.addEventListener('focus', preview);
      place.link.addEventListener('blur', restore);
    }
    return;
  }

  archive.handleTouchDrag(canvas);
  function magnify(value) {
    zoom = clamp(value, 1, 3);
    controls.querySelector('output').value = Math.round(zoom * 100) + '%';
    controls.querySelector('[data-map-view="out"]').disabled = zoom === 1;
    controls.querySelector('[data-map-view="in"]').disabled = zoom === 3;
    redraw();
  }
  function reset() {
    atlas.select(null);
    magnify(1);
    focus({ lon: startLon, lat: startLat });
  }
  controls.addEventListener('click', (event) => {
    if (!enabled) return;
    const action = event.target.closest('button')?.dataset.mapView;
    if (action === 'reset') reset();
    if (action === 'in' || action === 'out') magnify(zoom * (action === 'in' ? 1.4 : 1 / 1.4));
  });
  function hit(event) {
    const r = canvas.getBoundingClientRect();
    let distance = event.pointerType === 'mouse' ? 12 : 22;
    let found = null;
    for (const mark of markers) {
      if (mark.z < 0.01) continue;
      const d = Math.hypot(event.clientX - r.left - mark.x, event.clientY - r.top - mark.y);
      if (d < distance) {
        distance = d;
        found = mark.place;
      }
    }
    return found;
  }
  const span = () => {
    const [a, b] = [...pointers.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pointers.size >= 2) return;
    turning = false;
    rotation = null;
    dragged = pointers.size > 0;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, fromX: e.clientX, fromY: e.clientY });
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (pointers.size || e.pointerType !== 'mouse') return;
      const place = hit(e);
      canvas.style.cursor = place ? 'pointer' : 'grab';
      atlas.hover(place);
      return;
    }
    const distance = pointers.size === 2 ? span() : 0;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (Math.hypot(e.clientX - p.fromX, e.clientY - p.fromY) > 5) dragged = true;
    p.x = e.clientX;
    p.y = e.clientY;
    if (!dragged) return;
    atlas.hover(null);
    if (distance) magnify((zoom * span()) / distance);
    else {
      lon -= (dx * 60) / radius;
      lat = clamp(lat + (dy * 60) / radius, -89, 89);
      redraw();
    }
  });
  canvas.addEventListener('pointerleave', () => atlas.hover(null));
  canvas.addEventListener('pointerup', (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (dragged) {
      redraw();
      return;
    }
    const place = hit(e);
    if (place && e.pointerType === 'mouse') location.assign(place.url);
    else atlas.select(place);
  });
  canvas.addEventListener('lostpointercapture', (e) => pointers.delete(e.pointerId));
  canvas.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step = 12 / zoom;
    switch (e.key) {
      case 'ArrowLeft':
        lon -= step;
        break;
      case 'ArrowRight':
        lon += step;
        break;
      case 'ArrowDown':
        lat = Math.max(-89, lat - step);
        break;
      case 'ArrowUp':
        lat = Math.min(89, lat + step);
        break;
      case 'Home':
        reset();
        break;
      case '+':
      case '=':
        magnify(zoom * 1.4);
        break;
      case '-':
        magnify(zoom / 1.4);
        break;
      default:
        return;
    }
    e.preventDefault();
    if (e.key !== 'Home') rotation = null;
    turning = false;
    redraw();
  });
  atlas.attach({
    focus,
    show(place) {
      enabled = true;
      controls.hidden = false;
      size();
      magnify(zoom);
      if (place) focus(place);
      else turning = true;
    },
    hide() {
      enabled = false;
      label.hidden = true;
    },
    highlight(place, showAll) {
      active = place;
      all = showAll;
      redraw();
    },
  });
})();
