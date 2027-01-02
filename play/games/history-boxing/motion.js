// Plays real pose frames from each animal's transparent animation sheets.
// All fighters in an exchange share one clock so the punch, dodge and hit meet on the same frame.
(function () {
  const imageCache = new Map();
  const phaseTimes = [0, .14, .29, .45, .65, .83];
  const sequences = {
    punch: [0, 1, 2, 3, 4, 5],
    hook: [0, 1, 2, 3, 4, 5],
    dodge: [0, 1, 1, 2, 1, 0],
    slip: [0, 2, 2, 1, 2, 0],
    hit: [0, 0, 0, 3, 4, 5]
  };

  function loadImage(path) {
    if (!imageCache.has(path)) {
      imageCache.set(path, new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Animation sheet could not load: ${path}`));
        image.src = path;
      }));
    }
    return imageCache.get(path);
  }

  function phaseAt(progress) {
    let phase = 0;
    for (let index = 1; index < phaseTimes.length; index++) {
      if (progress < phaseTimes[index]) break;
      phase = index;
    }
    return phase;
  }

  function drawFrame(actor, frame) {
    const { canvas, image } = actor;
    const context = canvas.getContext("2d");
    const width = image.width / 3;
    const height = image.height / 2;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, frame % 3 * width, Math.floor(frame / 3) * height,
      width, height, 0, 0, canvas.width, canvas.height);
    actor.drawCount += 1;
    canvas.dataset.renderedFrames = String(actor.drawCount);
    canvas.dataset.poseFrame = String(frame);
  }

  function play(actors, { duration = 1100, onImpact } = {}) {
    let canceled = false;
    let completed = false;
    let frameId = 0;
    let resolveFinished;
    const finished = new Promise((resolve) => { resolveFinished = resolve; });
    const complete = () => {
      if (completed) return;
      completed = true;
      resolveFinished();
    };

    Promise.all(actors.map((actor) => loadImage(actor.path))).then((images) => {
      if (canceled) return complete();
      const active = actors.map((actor, index) => ({
        ...actor, image: images[index], sequence: sequences[actor.kind], lastFrame: -1, drawCount: 0
      }));
      active.forEach((actor) => {
        actor.canvas.classList.add("animating", actor.animationClass);
        drawFrame(actor, 0);
        actor.canvas.hidden = false;
        actor.element.classList.add("is-hidden");
        actor.lastFrame = 0;
      });
      let start = null;
      let impacted = false;
      let phase = 0;
      const step = (now) => {
        if (canceled) return;
        if (start === null) start = now;
        const progress = Math.min(1, (now - start) / duration);
        phase = Math.min(phase + 1, phaseAt(progress));
        active.forEach((actor) => {
          const frame = actor.sequence[phase];
          if (frame !== actor.lastFrame) {
            drawFrame(actor, frame);
            actor.lastFrame = frame;
          }
          actor.canvas.dataset.frame = String(Math.floor(progress * 100));
        });
        if (!impacted && phase >= 3) {
          impacted = true;
          onImpact?.();
        }
        if (progress < 1 || phase < phaseTimes.length - 1) frameId = requestAnimationFrame(step);
        else complete();
      };
      frameId = requestAnimationFrame(step);
    }).catch(() => complete());

    return {
      finished,
      cancel: () => { canceled = true; cancelAnimationFrame(frameId); complete(); }
    };
  }

  globalThis.MotionFrames = {
    play,
    preload: (paths) => paths.forEach((path) => { loadImage(path).catch(() => {}); })
  };
})();
