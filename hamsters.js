"use strict";

function drawHamster(canvas, hamster, stride = 0, running = false, boost = false) {
  const ctx = canvas.getContext("2d");
  const { fur, light, belly, outline, bib } = hamster;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / 142, canvas.height / 94);
  const bob = running ? Math.cos(stride * 2) * 2.1 : 0;
  ctx.translate(0, bob);
  const oval = (color, x, y, rx, ry, stroke, angle = 0) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  };
  const path = (color, points, stroke, width = 2.2) => {
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    if (color) {
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  };

  oval("#6a3e3b2e", 69, 83 - bob, 53, 7);
  if (boost && running) {
    const motion = Math.sin(stride) * 4;
    path(null, [[3, 47], [30, 47]], "#fff1a4", 3.6);
    path(null, [[8 + motion, 60], [34 + motion, 60]], "#ffde77", 2.9);
    path("#ffd87a", [[21, 26], [25, 21], [27, 26], [31, 28], [26, 30], [24, 35], [22, 30], [17, 28]]);
  }

  const swing = running ? Math.sin(stride) * 11 : 0;
  const lift = running ? Math.cos(stride) * 3 : 0;
  const paw = (x, y, toe, raised) => {
    path(fur, [[x - 4, y - 6], [x + 4, y - 5], [x + toe + 4, y + 4 - raised],
      [x + toe - 4, y + 4 - raised]], outline, 2);
    oval("#f4c2a5", x + toe, y + 3 - raised, 6, 3.2, outline);
  };
  paw(60, 73, -swing, -lift);
  paw(96, 72, swing, lift);

  oval(fur, 26, 63, 9, 6, outline, 0.29);
  oval(fur, 58, 57, 33, 24, outline, -0.18);
  oval(light, 53, 49, 22, 13, undefined, -0.25);
  oval(belly, 70, 69, 24, 11, undefined, -0.14);
  if (hamster.patch) {
    oval("#ad7350", 46, 44, 14, 8, undefined, -0.27);
    oval("#e3a977", 49, 42, 10, 4, undefined, -0.27);
  }

  oval(fur, 90, 26, 9, 11, outline, 0.38);
  oval("#efb5ad", 92, 27, 4, 6, undefined, 0.38);
  oval(fur, 91, 50, 28, 24, outline, -0.06);
  oval(light, 92, 44, 22, 16, undefined, -0.1);
  oval(belly, 104, 60, 17, 12);
  oval(belly, 114, 55, 11, 8);
  oval(fur, 76, 28, 11, 12, outline, -0.19);
  oval("#e6aaa7", 76, 29, 6, 7, undefined, -0.23);
  oval("#ffc8bc", 75, 27, 3, 3.7, undefined, -0.2);

  oval("#463335", 105, 45, 4.7, 5.8);
  oval("#fff9e9", 106.3, 43.1, 1.65, 1.6);
  oval("#d67777a9", 102, 58, 5.2, 3.2);
  oval("#a45e60", 121, 54, 4.2, 3.2);
  path(null, [[121, 56], [121, 61], [118, 63], [115, 62]], outline, 1.6);
  path(null, [[123, 60], [132, 57]], "#8b6c648f", 1.4);
  path(null, [[124, 63], [134, 64]], "#8b6c648f", 1.4);

  path(bib, [[63, 67], [77, 70], [83, 75], [68, 76]], outline, 1.7);
  path(bib, [[65, 70], [52, 65 - lift], [58, 73], [51, 78 + lift], [68, 75]], outline, 1.7);
  path(null, [[66, 70], [75, 72]], "#fff3cd", 1.6);

  paw(50, 74, swing, lift);
  paw(88, 73, -swing, -lift);
  ctx.restore();
}