// Draws real intermediate frames between each character's guard and action poses.
// A small deforming mesh follows the glove or head so the limbs travel continuously.
(function () {
  const GRID = 4;
  const original = [];
  const triangles = [];
  const imageCache = new Map();

  for (let row = 0; row <= GRID; row++) {
    for (let column = 0; column <= GRID; column++) {
      original.push({ x: column / GRID, y: row / GRID });
    }
  }
  for (let row = 0; row < GRID; row++) {
    for (let column = 0; column < GRID; column++) {
      const a = row * (GRID + 1) + column;
      const b = a + 1;
      const c = a + GRID + 1;
      const d = c + 1;
      triangles.push([a, b, d], [a, d, c]);
    }
  }

  function gaussian(x, y, cx, cy, rx, ry) {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    return Math.exp(-2.2 * (dx * dx + dy * dy));
  }

  function actionMesh(kind) {
    return original.map(({ x, y }) => {
      const edge = Math.sin(Math.PI * x) * Math.sin(Math.PI * y);
      let dx = 0;
      let dy = 0;
      if (kind === "punch") {
        const glove = gaussian(x, y, .65, .36, .36, .27);
        dx = .18 * glove;
        dy = -.025 * glove;
      } else if (kind === "hook") {
        const glove = gaussian(x, y, .62, .34, .42, .31);
        dx = .15 * glove;
        dy = .025 * glove;
      } else if (kind === "dodge") {
        const upper = gaussian(x, y, .46, .35, .48, .53);
        dx = -.19 * upper;
        dy = .07 * upper;
      } else if (kind === "slip") {
        const upper = gaussian(x, y, .47, .34, .48, .52);
        dx = -.14 * upper;
        dy = -.018 * upper;
      }
      return { x: x + dx * edge, y: y + dy * edge };
    });
  }

  const meshes = Object.fromEntries(["punch", "hook", "dodge", "slip"].map((kind) => [kind, actionMesh(kind)]));

  function loadImage(src) {
    if (!imageCache.has(src)) {
      imageCache.set(src, new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Could not load ${src}`));
        img.src = src;
      }));
    }
    return imageCache.get(src);
  }

  function drawTriangle(ctx, img, source, target, indices, size) {
    const [i0, i1, i2] = indices;
    const s0 = { x: source[i0].x * img.width, y: source[i0].y * img.height };
    const s1 = { x: source[i1].x * img.width, y: source[i1].y * img.height };
    const s2 = { x: source[i2].x * img.width, y: source[i2].y * img.height };
    const d0 = { x: target[i0].x * size, y: target[i0].y * size };
    const d1 = { x: target[i1].x * size, y: target[i1].y * size };
    const d2 = { x: target[i2].x * size, y: target[i2].y * size };
    const det = (s1.x - s0.x) * (s2.y - s0.y) - (s2.x - s0.x) * (s1.y - s0.y);
    if (Math.abs(det) < .001) return;
    const a = ((d1.x - d0.x) * (s2.y - s0.y) - (d2.x - d0.x) * (s1.y - s0.y)) / det;
    const b = ((d1.y - d0.y) * (s2.y - s0.y) - (d2.y - d0.y) * (s1.y - s0.y)) / det;
    const c = ((d2.x - d0.x) * (s1.x - s0.x) - (d1.x - d0.x) * (s2.x - s0.x)) / det;
    const d = ((d2.y - d0.y) * (s1.x - s0.x) - (d1.y - d0.y) * (s2.x - s0.x)) / det;
    const e = d0.x - a * s0.x - c * s0.y;
    const f = d0.y - b * s0.x - d * s0.y;

    // Overlap adjacent triangles by a fraction of a pixel to hide raster seams.
    const center = { x: (d0.x + d1.x + d2.x) / 3, y: (d0.y + d1.y + d2.y) / 3 };
    const outer = [d0, d1, d2].map((point) => {
      const length = Math.hypot(point.x - center.x, point.y - center.y) || 1;
      return { x: point.x + .6 * (point.x - center.x) / length,
        y: point.y + .6 * (point.y - center.y) / length };
    });
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(outer[0].x, outer[0].y);
    ctx.lineTo(outer[1].x, outer[1].y);
    ctx.lineTo(outer[2].x, outer[2].y);
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(a, b, c, d, e, f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function drawWarped(ctx, img, source, target, alpha, size) {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    for (const triangle of triangles) drawTriangle(ctx, img, source, target, triangle, size);
    ctx.globalAlpha = 1;
  }

  function smooth(value) { return value * value * (3 - 2 * value); }

  function poseAmount(progress) {
    if (progress < .15) return 0;
    if (progress < .43) return smooth((progress - .15) / .28);
    if (progress < .58) return 1;
    if (progress < .88) return 1 - smooth((progress - .58) / .30);
    return 0;
  }

  function render(ctx, idle, action, kind, amount, size) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    if (amount < .001) {
      ctx.drawImage(idle, 0, 0, size, size);
      return;
    }
    if (amount > .999) {
      ctx.drawImage(action, 0, 0, size, size);
      return;
    }
    const target = meshes[kind];
    const middle = original.map((point, index) => ({
      x: point.x + (target[index].x - point.x) * amount,
      y: point.y + (target[index].y - point.y) * amount
    }));
    drawWarped(ctx, idle, original, middle, 1 - amount, size);
    drawWarped(ctx, action, target, middle, amount, size);
  }

  function animate(canvas, idlePath, actionPath, kind, duration = 1250) {
    const ctx = canvas.getContext("2d", { alpha: true });
    let canceled = false;
    let frameId = 0;
    let completed = false;
    let renderedFrames = 0;
    let finish;
    const finished = new Promise((resolve) => { finish = resolve; });
    const complete = () => {
      if (completed) return;
      completed = true;
      finish();
    };
    Promise.all([loadImage(idlePath), loadImage(actionPath)]).then(([idle, action]) => {
      if (canceled) { complete(); return; }
      const start = performance.now();
      const step = (now) => {
        if (canceled) return;
        const progress = Math.min(1, (now - start) / duration);
        render(ctx, idle, action, kind, poseAmount(progress), canvas.width);
        renderedFrames += 1;
        canvas.dataset.renderedFrames = String(renderedFrames);
        canvas.dataset.frame = String(Math.floor(progress * 100));
        if (progress < 1) frameId = requestAnimationFrame(step);
        else complete();
      };
      frameId = requestAnimationFrame(step);
    }).catch(() => { canvas.dataset.frame = "error"; complete(); });
    return { finished, cancel: () => { canceled = true; cancelAnimationFrame(frameId); complete(); } };
  }

  globalThis.MotionFrames = { animate, preload: (paths) => paths.forEach((src) => { loadImage(src).catch(() => {}); }) };
})();
