"use strict";

// A simple ground-plane camera. Both views use the same player coordinates.
function fpsMarkup(round, yaw, makePlayer, narrow = false) {
  const near = 28;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  function relative(x, y) {
    const dx = x - round.actor[0];
    const dy = y - round.actor[1];
    return { forward: dx * cos + dy * sin, lateral: -dx * sin + dy * cos };
  }
  function projectCamera(point, height = 0) {
    const depth = Math.max(near, point.forward);
    return {
      x: 500 + point.lateral * 690 / (depth + 65),
      y: 245 + 25500 / (depth + 65) - height * 690 / (depth + 65),
      depth,
      scale: Math.max(.48, Math.min(2.5, 350 / (depth + 75)))
    };
  }
  function project(x, y, height = 0) {
    const point = relative(x, y);
    return point.forward < near ? null : projectCamera(point, height);
  }
  function fieldSegment(a, b, extra = "") {
    let p = relative(a[0], a[1]);
    let q = relative(b[0], b[1]);
    if (p.forward < near && q.forward < near) return "";
    if (p.forward < near) {
      const t = (near - p.forward) / (q.forward - p.forward);
      p = { forward: near, lateral: p.lateral + t * (q.lateral - p.lateral) };
    }
    if (q.forward < near) {
      const t = (near - q.forward) / (p.forward - q.forward);
      q = { forward: near, lateral: q.lateral + t * (p.lateral - q.lateral) };
    }
    const start = projectCamera(p);
    const end = projectCamera(q);
    return `<path d="M${start.x.toFixed(1)} ${start.y.toFixed(1)} L${end.x.toFixed(1)} ${end.y.toFixed(1)}" ${extra}/>`;
  }
  const fieldLines = [
    [[55, 55], [945, 55]], [[55, 545], [945, 545]],
    [[55, 55], [55, 545]], [[945, 55], [945, 545]],
    [[500, 55], [500, 545]],
    [[160, 205], [160, 395]], [[840, 205], [840, 395]]
  ].map(([a, b]) => fieldSegment(a, b)).join("");
  const centerRing = Array.from({ length: 24 }, (_, i) => {
    const theta1 = i * Math.PI / 12;
    const theta2 = (i + 1) * Math.PI / 12;
    return fieldSegment(
      [500 + 72 * Math.cos(theta1), 300 + 72 * Math.sin(theta1)],
      [500 + 72 * Math.cos(theta2), 300 + 72 * Math.sin(theta2)]
    );
  }).join("");
  const goalX = cos >= 0 ? 945 : 55;
  const goalLeft = project(goalX, 255);
  const goalRight = project(goalX, 345);
  const goal = goalLeft && goalRight && Math.max(goalLeft.x, goalRight.x) > 0 && Math.min(goalLeft.x, goalRight.x) < 1000
    ? `<path d="M${goalLeft.x} ${goalLeft.y} V${goalLeft.y - 65 * goalLeft.scale} H${goalRight.x} V${goalRight.y}" fill="none" stroke="white" stroke-width="7" stroke-linejoin="round"/>
       <path d="M${goalLeft.x} ${goalLeft.y - 65 * goalLeft.scale} L${goalLeft.x + 16} ${goalLeft.y - 78 * goalLeft.scale} H${goalRight.x + 16} L${goalRight.x} ${goalRight.y - 65 * goalRight.scale}" fill="none" stroke="#d7edff" stroke-width="3"/>`
    : "";

  const projectedPlayers = [
    ...round.blue.map(p => ({ p, team: "blue" })),
    ...round.orange.map(p => ({ p, team: "orange" }))
  ].map(({ p, team }) => ({ point: project(p[0], p[1]), team, goalkeeper: Boolean(p[2]) }))
    .filter(item => item.point && item.point.x > -90 && item.point.x < 1090 && item.point.y < 630)
    .sort((a, b) => b.point.depth - a.point.depth);
  const players = projectedPlayers.map(({ point, team, goalkeeper }) =>
    `<g transform="translate(${point.x.toFixed(1)} ${(point.y - 27 * point.scale).toFixed(1)}) scale(${point.scale.toFixed(3)})">${makePlayer(0, 0, team, goalkeeper)}</g>`
  ).join("");

  const ballPoint = project(round.ball[0], round.ball[1]);
  const ball = ballPoint && ballPoint.x > -30 && ballPoint.x < 1030
    ? `<g transform="translate(${ballPoint.x.toFixed(1)} ${(ballPoint.y - 10).toFixed(1)}) scale(${Math.max(.7, ballPoint.scale).toFixed(2)})"><image href="assets/world-cup-ball.svg" x="-15" y="-15" width="30" height="30"/></g>`
    : round.mode === "route" ? `<g transform="translate(500 540)"><image href="assets/world-cup-ball.svg" x="-29" y="-29" width="58" height="58"/></g>` : "";

  const targets = round.options.map((option, index) => {
    const letter = String.fromCharCode(65 + index);
    if (option.stay) return `<g class="target" data-option="${index}" aria-label="${option.label}"><rect class="target-circle" x="401" y="464" width="198" height="54" rx="26" fill="#ffe78a" stroke="white" stroke-width="4"/><text x="500" y="499" text-anchor="middle" fill="#19456d" font-size="24" font-weight="1000">${letter} 留在这里</text></g>`;
    const location = relative(option.x, option.y);
    const spot = location.forward >= near ? projectCamera(location) : null;
    if (spot && spot.x >= (narrow ? 255 : 80) && spot.x <= (narrow ? 745 : 920) && spot.y >= 275 && spot.y <= 550) {
      const rx = Math.max(30, Math.min(76, 53 * spot.scale));
      return `<g class="target" data-option="${index}" aria-label="${option.label}"><ellipse class="target-circle" cx="${spot.x}" cy="${spot.y}" rx="${rx}" ry="${Math.max(17, rx * .4)}" fill="#ffe889" fill-opacity=".65" stroke="#fff2a9" stroke-width="4" stroke-dasharray="10 6"/><circle cx="${spot.x}" cy="${spot.y - 34}" r="21" fill="#fff9df" stroke="#edae35" stroke-width="3"/><text x="${spot.x}" y="${spot.y - 26}" text-anchor="middle" fill="#173e61" font-size="24" font-weight="1000">${letter}</text></g>`;
    }
    const side = Math.atan2(location.lateral, location.forward) < 0 ? "left" : "right";
    const x = side === "left" ? (narrow ? 230 : 46) : (narrow ? 677 : 862);
    const symbol = side === "left" ? "←" : "→";
    return `<g class="target" data-option="${index}" aria-label="${option.label}"><rect class="target-circle" x="${x}" y="${335 + index * 64}" width="93" height="48" rx="24" fill="#fff3b3" stroke="#f0bc4e" stroke-width="3"/><text x="${x + 46}" y="${366 + index * 64}" text-anchor="middle" fill="#173e61" font-size="22" font-weight="1000">${side === "left" ? symbol + letter : letter + symbol}</text></g>`;
  }).join("");

  return `<defs><linearGradient id="fps-sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#70c7f4"/><stop offset="1" stop-color="#d8f2ff"/></linearGradient><linearGradient id="fps-grass" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#77c75a"/><stop offset="1" stop-color="#319b43"/></linearGradient><clipPath id="fps-clip"><rect width="1000" height="600"/></clipPath></defs>
    <g clip-path="url(#fps-clip)"><rect width="1000" height="600" fill="url(#fps-sky)"/><path d="M0 234 Q500 207 1000 234 V270 H0Z" fill="#48845e"/><rect y="248" width="1000" height="352" fill="url(#fps-grass)"/>
    <g stroke="#d9f1e4" stroke-width="3" opacity=".8">${Array.from({ length: 17 }, (_, i) => `<path d="M${i * 63} 217 V244"/>`).join("")}<path d="M0 218 H1000 M0 239 H1000"/></g>
    <path d="M0 335 Q500 317 1000 335 V378 Q500 350 0 378Z" fill="#8bd668" opacity=".23"/><path d="M0 460 Q500 435 1000 460 V520 Q500 482 0 520Z" fill="#a4df7e" opacity=".22"/>
    <g fill="none" stroke="#f4fff0" stroke-width="5" opacity=".9">${fieldLines}${centerRing}</g>${goal}${players}${ball}${targets}
    <circle cx="500" cy="300" r="13" fill="none" stroke="#ffffffb9" stroke-width="2"/><path d="M480 300 H490 M510 300 H520 M500 280 V290 M500 310 V320" stroke="#ffffffb9" stroke-width="2"/></g>`;
}
