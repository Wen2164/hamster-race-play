const motionProfiles = {
  shiba: { duration: 2050, step: 145, lift: 3, distance: .94, facing: -1 },
  hamster: { duration: 1700, step: 105, lift: 3, distance: .83, facing: 1 },
  kangaroo: { duration: 1940, step: 160, lift: 19, distance: .99, facing: 1 },
  koala: { duration: 2800, step: 200, lift: 2, distance: .77, facing: 1 },
  capybara: { duration: 2550, step: 178, lift: 2, distance: .87, facing: 1 },
};

// Positions in the normalized frame, as percentages of the square.
// Each row lists the hat center, hat width, and bow center.
const outfitAnchors = {
  shiba: [
    [42, 14, 37, 44, 59], [41, 14, 37, 44, 59], [40, 14, 37, 42, 58],
    [41, 14, 36, 44, 58], [39, 14, 36, 43, 59], [41, 14, 36, 45, 58],
  ],
  hamster: [
    [49, 18, 34, 51, 56], [49, 18, 34, 51, 56], [49, 18, 34, 50, 56],
    [64, 32, 30, 66, 70], [64, 32, 30, 66, 70], [64, 31, 30, 65, 70],
  ],
  kangaroo: [
    [45, 24, 28, 45, 55], [45, 24, 28, 45, 55], [43, 24, 28, 45, 54],
    [67, 30, 26, 67, 61], [74, 28, 26, 73, 62], [75, 28, 26, 74, 61],
  ],
  koala: [
    [47, 18, 32, 47, 58], [47, 18, 32, 47, 58], [46, 18, 32, 47, 57],
    [55, 22, 30, 56, 60], [61, 22, 30, 61, 60], [56, 22, 30, 58, 60],
  ],
  capybara: [
    [46, 16, 30, 37, 62], [46, 16, 30, 37, 62], [46, 16, 30, 37, 62],
    [62, 20, 29, 66, 64], [62, 20, 29, 66, 64], [63, 20, 29, 68, 64],
  ],
};

export function petMotionImage(pet) {
  const url = new URL(`./assets/pet-motion/${pet}.webp`, import.meta.url);
  url.search = new URL(import.meta.url).search;
  return url.href;
}

export function createPetLife(isBusy) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const locations = new Map();
  let actor;
  let timeout;
  let animation;
  let visible = true;
  let pressed = false;

  function stopTimers() {
    clearTimeout(timeout);
    cancelAnimationFrame(animation);
  }

  function paintLocation() {
    if (!actor) return;
    const { center, scene, button, position } = actor;
    const roomWidth = scene.clientWidth;
    const maxTravel = Math.max(0, Math.min(roomWidth * .19, (roomWidth - button.offsetWidth) / 2 - 12));
    actor.travel = maxTravel;
    center.style.setProperty("--pet-offset-x", `${position * maxTravel}px`);
  }

  function pose(frame, name, facing = 1, lift = 0) {
    if (!actor?.ready) return;
    const { center, body, sprite } = actor;
    if (center.dataset.frame !== String(frame)) {
      center.dataset.frame = String(frame);
      sprite.style.setProperty("--col", frame % 3);
      sprite.style.setProperty("--row", Math.floor(frame / 3));
      const [hatX, hatY, hatWidth, bowX, bowY] = outfitAnchors[actor.pet][frame];
      body.style.setProperty("--hat-x", `${hatX}%`);
      body.style.setProperty("--hat-y", `${hatY}%`);
      body.style.setProperty("--hat-width", `${hatWidth}%`);
      body.style.setProperty("--neck-x", `${bowX}%`);
      body.style.setProperty("--neck-y", `${bowY}%`);
    }
    if (center.dataset.petPose !== name) center.dataset.petPose = name;
    body.style.setProperty("--pet-facing", facing);
    body.style.setProperty("--pet-lift", `${-lift}px`);
  }

  function canMove() {
    return actor?.ready && actor.center.isConnected && visible && !document.hidden && !reduced.matches;
  }

  function schedule(delay) {
    clearTimeout(timeout);
    if (canMove() && !pressed) timeout = setTimeout(runIdle, delay);
  }

  function returnToIdle(delay = 2200) {
    if (actor) actor.excited = false;
    pose(0, "idle");
    schedule(delay);
  }

  function walk() {
    const current = actor;
    const { duration, step, lift, distance, facing } = motionProfiles[current.pet];
    const start = current.position;
    const direction = start > .12 ? -1 : 1;
    const goal = direction * distance;
    const steps = current.pet === "kangaroo" ? [3, 4, 4, 5] : [3, 4, 5, 4];
    let startAt;
    const stride = now => {
      if (current !== actor || !canMove() || pressed || isBusy()) {
        if (current === actor) returnToIdle(900);
        return;
      }
      startAt ??= now;
      const elapsed = now - startAt;
      const progress = Math.min(1, elapsed / duration);
      const eased = progress * progress * (3 - 2 * progress);
      current.position = start + (goal - start) * eased;
      locations.set(current.pet, current.position);
      current.center.style.setProperty("--pet-offset-x", `${current.position * current.travel}px`);
      const beat = elapsed / step;
      const frame = steps[Math.floor(beat) % steps.length];
      const bounce = current.pet === "kangaroo" ? (frame === 4 ? lift : frame === 5 ? 5 : 0) :
        Math.abs(Math.sin(Math.PI * beat / 2)) * lift;
      pose(frame, "walking", direction * facing, bounce);
      if (progress < 1) animation = requestAnimationFrame(stride);
      else returnToIdle(1300 + Math.random() * 1300);
    };
    animation = requestAnimationFrame(stride);
  }

  function runIdle() {
    if (!canMove()) return;
    if (isBusy()) {
      schedule(700);
      return;
    }
    const action = actor.routine++ % 4;
    if ((action === 1 || action === 3) && actor.travel > 12) {
      walk();
    } else if (action === 2) {
      pose(2, "looking");
      timeout = setTimeout(() => returnToIdle(1700 + Math.random() * 900), 900);
    } else {
      pose(1, "blinking");
      timeout = setTimeout(() => returnToIdle(1450 + Math.random() * 650), 190);
    }
  }

  const observer = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
    const entry = entries.find(item => item.target === actor?.scene);
    if (!entry || visible === entry.isIntersecting) return;
    visible = entry.isIntersecting;
    stopTimers();
    returnToIdle(850);
  }) : null;

  function refreshVisibility() {
    stopTimers();
    returnToIdle(850);
  }

  document.addEventListener("visibilitychange", refreshVisibility);
  reduced.addEventListener?.("change", refreshVisibility);
  window.addEventListener("resize", paintLocation);

  function attach(center, pet) {
    const previous = actor;
    stopTimers();
    observer?.disconnect();
    actor = undefined;
    visible = true;
    pressed = false;
    if (!center || !motionProfiles[pet]) return;

    const sprite = center.querySelector(".pet-poses");
    const image = sprite.querySelector("img");
    const current = {
      pet, center, sprite, body: center.querySelector(".pet-body"), button: center.querySelector(".pet-touch"),
      scene: center.closest(".scene"), position: locations.get(pet) ?? 0, travel: 0,
      routine: previous?.pet === pet ? previous.routine : 0, ready: false, excited: false,
    };
    actor = current;
    paintLocation();
    observer?.observe(current.scene);

    const ready = () => {
      if (actor !== current || !image.naturalWidth) return;
      current.ready = true;
      center.dataset.animated = "true";
      if (current.excited) pose(2, "happy");
      else returnToIdle(720);
    };
    if (image.complete) ready();
    else image.addEventListener("load", ready, { once: true });
  }

  return {
    attach,
    hold() {
      pressed = true;
      stopTimers();
      returnToIdle();
    },
    release() {
      pressed = false;
      if (actor?.center.dataset.petPose !== "happy") schedule(1200);
    },
    cheer() {
      if (!actor) return;
      stopTimers();
      actor.excited = true;
      pose(2, "happy");
      timeout = setTimeout(() => {
        actor.excited = false;
        returnToIdle(1150);
      }, 1000);
    },
  };
}
