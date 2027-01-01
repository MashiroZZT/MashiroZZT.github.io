// The dial and particles sit behind the moving photo. Keep the entire lens on
// the same animation tick as its crop so rapid direction changes stay in sync.
function createLens(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const backdrop = document.createElement('canvas');
  const tau = Math.PI * 2;
  const random = (a, b) => a + (b - a) * Math.random();
  let w, h, stars;
  let lit = false;
  const smooth = (low, high, t) => {
    const a = Math.max(0, Math.min(1, (t - low) / (high - low)));
    return a * a * (3 - 2 * a);
  };
  // Spiral the points onto the four rails. A point's path is a function of
  // scroll position, so a direction change retraces exactly the same curve.
  // Group the 384 spark trails by tint and stroke weight. A whole group can
  // share one canvas path while each point follows its own trajectory.
  const sparkGroups = ['#adfbf2', '#ffdab5', '#b5c6ff', '#9dcfff', '#85ffcb'].flatMap((tint) =>
    [0.43, 0.75, 1.05].map((weight) => ({ tint, weight, points: [] })),
  );
  for (let i = 0; i < 384; i++) {
    const group = sparkGroups[i % sparkGroups.length];
    group.points.push({
      side: i % 4,
      u: (i * 0.61803399) % 1,
      depth: Math.random(),
      reach: random(0.16, 1.04),
      size: group.weight / 0.54 + random(-0.23, 0.23),
    });
  }
  // Batch the 180 graduated marks into two strokes with fixed unit vectors.
  const graduations = [[], []];
  for (let i = 0; i < 180; i++) {
    const major = i % 15 === 0,
      angle = (i * tau) / 180;
    graduations[Number(major)].push({
      x: Math.cos(angle),
      y: Math.sin(angle),
      length: major ? 22 : i % 5 === 0 ? 12 : 4,
    });
  }
  function resize(layout) {
    const { ratio } = layout;
    ({ w, h, stars } = layout);
    // Bake the hero's static radial gradient once at this size. An opaque
    // drawing surface avoids blending a full screen of transparent pixels.
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    canvas.width = backdrop.width = width;
    canvas.height = backdrop.height = height;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const base = backdrop.getContext('2d', { alpha: false });
    base.fillStyle = '#060e19';
    base.fillRect(0, 0, width, height);
    base.translate(width * 0.28, height * 0.5);
    base.scale(width * 0.72, height * 0.5);
    const glow = base.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2 * 0.56);
    glow.addColorStop(0, '#1246546b');
    glow.addColorStop(1, '#12465400');
    base.fillStyle = glow;
    base.fillRect(-1, -1, 2, 2);
    clear();
  }
  // Keep the opaque background in place. Fade the marks on it instead of
  // blending two full-screen layers when crossing the edge of the sky.
  function clear(shot) {
    lit = false;
    ctx.save();
    ctx.resetTransform();
    ctx.globalAlpha = 1;
    // During the first half of the zoom most of the canvas is behind an
    // opaque photograph. Restore only the exposed strips, plus an inset for
    // antialiasing. Use the current crop so reversals reveal clean pixels.
    const { width, height } = backdrop;
    if (shot && shot.progress < 0.65) {
      const sx = width / w, sy = height / h;
      const x0 = Math.max(0, Math.ceil((shot.x + 6) * sx));
      const y0 = Math.max(0, Math.ceil((shot.y + 6) * sy));
      const x1 = Math.min(width, Math.floor((shot.x + shot.w - 6) * sx));
      const y1 = Math.min(height, Math.floor((shot.y + shot.h - 6) * sy));
      ctx.drawImage(backdrop, 0, 0, width, y0, 0, 0, width, y0);
      ctx.drawImage(backdrop, 0, y1, width, height - y1, 0, y1, width, height - y1);
      ctx.drawImage(backdrop, 0, y0, x0, y1 - y0, 0, y0, x0, y1 - y0);
      ctx.drawImage(backdrop, x1, y0, width - x1, y1 - y0, x1, y0, width - x1, y1 - y0);
    } else ctx.drawImage(backdrop, 0, 0);
    ctx.restore();
  }
  function show(shot, age, current, opacity) {
    const { x, y, w: width, h: height, progress: p } = shot;
    if (lit) clear(shot);
    lit = true;
    ctx.fillStyle = '#edfcff';
    const horizon = h * (current === 0 ? 0.64 : current === 1 ? 0 : 0.16);
    for (const star of stars) {
      if (star.y >= horizon) continue;
      // Leave room for the longest glint along the moving crop.
      if (p < 1 && star.x > x + 6 && star.x < x + width - 6 && star.y > y + 6 && star.y < y + height - 6) continue;
      const flicker = (1 + Math.sin(star.phase + star.rate * age)) * 0.5;
      ctx.globalAlpha = flicker * 0.79 * opacity;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r * (0.75 + 0.5 * flicker), 0, tau);
      ctx.fill();
      if (flicker > 0.94 && star.r > 1) {
        const size = (flicker - 0.94) * 90;
        ctx.globalAlpha = 0.56 * opacity;
        ctx.fillRect(star.x - 0.35, star.y - size, 0.7, size * 2);
        ctx.fillRect(star.x - size, star.y - 0.35, size * 2, 0.7);
      }
    }
    if (p === 1) return;
    const cx = x + width / 2,
      cy = y + height / 2;
    const exposure = opacity * smooth(0.12, 0.41, p) * (1 - smooth(0.68, 0.93, p));
    ctx.save();
    ctx.translate(cx, cy);
    const radius = Math.hypot(width, height) * 0.502;
    ctx.lineWidth = 0.8;
    if (exposure > 0.002) {
      // Graduated lens ring and two arcs counter-rotate behind the picture.
      ctx.save();
      ctx.rotate(1.56 * p);
      ctx.strokeStyle = '#9cf7ef';
      ctx.globalAlpha = 0.32 * exposure;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, tau);
      ctx.moveTo(radius + 18, 0);
      ctx.arc(0, 0, radius + 18, 0, tau);
      ctx.stroke();
      graduations.forEach((marks, major) => {
        const r = radius + 4;
        ctx.globalAlpha = exposure * (major ? 0.9 : 0.44);
        ctx.strokeStyle = major ? '#fff5dd' : '#9dffeb';
        ctx.lineWidth = major ? 1.6 : 1;
        ctx.beginPath();
        for (const { x, y, length } of marks) {
          ctx.moveTo(x * r, y * r);
          ctx.lineTo(x * (r + length), y * (r + length));
        }
        ctx.stroke();
      });
      ctx.strokeStyle = '#9cf7ef';
      ctx.rotate(-4.5 * p);
      const outer = radius + Math.min(w, h) * 0.104;
      ctx.globalAlpha = 0.36 * exposure;
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, outer, 0, 1.76);
        ctx.stroke();
        ctx.fillStyle = '#adffe5';
        ctx.fillRect(outer - 2, -2, 4, 4);
        ctx.rotate(tau / 3);
      }
      ctx.restore();
      for (const { points, tint, weight } of sparkGroups) {
        ctx.strokeStyle = ctx.fillStyle = tint;
        ctx.lineWidth = weight;
        ctx.beginPath();
        for (const s of points) {
          const f = 1 - smooth(0.18 + 0.27 * s.depth, 0.72 + 0.15 * s.depth, p);
          const side = s.side;
          const tx = (side < 2 ? side - 0.5 : s.u - 0.5) * (width + 16);
          const ty = (side >= 2 ? side - 2.5 : s.u - 0.5) * (height + 16);
          const angle = f * 0.51 * s.depth;
          const zoom = 1 + f * (s.reach * 1.64);
          const cos = zoom * Math.cos(angle),
            sin = zoom * Math.sin(angle);
          const X = tx * cos - ty * sin,
            Y = ty * cos + tx * sin;
          if (X < -cx - 32 || X > w - cx + 32 || Y < -cy - 32 || Y > h - cy + 32) continue;
          if (Math.abs(X) < width / 2 && Math.abs(Y) < height / 2) continue;
          ctx.globalAlpha = exposure * (0.39 + 0.53 * s.depth);
          ctx.fillRect(X - 1, Y - 1, s.size, s.size);
          if (f === 0 || f === 1) continue;
          const length = 0.15 * f * (1 - f) * s.reach;
          ctx.moveTo(X, Y);
          ctx.lineTo(X + length * (X - Y * 0.45), Y + length * (Y + X * 0.45));
        }
        ctx.globalAlpha = exposure * 0.66;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  return {
    resize,
    show,
    hide() {
      if (lit) clear();
    },
  };
}
