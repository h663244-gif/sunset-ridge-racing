'use strict';
/* Cars. One job: how a car moves (arcade physics with real drift) and
   how it looks (a silhouette per car, wheels that steer). */
var SRG = SRG || {};

SRG.makeCar = function (def, driver, isPlayer) {
  return {
    def: def, driver: driver, isPlayer: !!isPlayer,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    trackS: 0, dist: 0, maxDist: 0, lap: 1, nextCp: 0,
    lapStart: 0, lapTimes: [], bestLap: 0, finished: false, finishTime: 0,
    meter: 0, boost: 0, drifting: false, offTrack: false,
    steerVis: 0, smoke: 0, place: 0
  };
};

SRG.placeOnGrid = function (cars, track) {
  /* Grid slots behind the start line, two abreast, player at the back
     so the field is ahead at the green light. */
  var order = cars.slice();
  var i;
  for (i = 0; i < order.length; i++) {
    var row = Math.floor(i / 2), col = i % 2;
    var back = 26 + row * 34;
    var side = col === 0 ? -26 : 26;
    var p = SRG.trackPointAt(track, track.length - back);
    var nx = Math.cos(p.angle + Math.PI / 2), ny = Math.sin(p.angle + Math.PI / 2);
    order[i].x = p.x + nx * side; order[i].y = p.y + ny * side;
    order[i].angle = p.angle;
    order[i].trackS = track.length - back; order[i].dist = -back;
    order[i].maxDist = -back;
  }
  /* Player starts last: the chase is the game. */
  var player = null;
  cars.forEach(function (c) { if (c.isPlayer) player = c; });
  if (player) {
    var tail = order[order.length - 1];
    if (tail !== player) {
      var tmpX = player.x, tmpY = player.y, tmpS = player.trackS;
      var tmpD = player.dist, tmpM = player.maxDist;
      player.x = tail.x; player.y = tail.y; player.trackS = tail.trackS;
      player.dist = tail.dist; player.maxDist = tail.maxDist;
      tail.x = tmpX; tail.y = tmpY; tail.trackS = tmpS;
      tail.dist = tmpD; tail.maxDist = tmpM;
    }
  }
};

SRG.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };

SRG.angDiff = function (a, b) {
  var d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/* One physics step. Velocity is split into forward/lateral parts every
   frame: steering turns the nose, grip erases the slide — unless the
   driver is drifting, when grip drops and the slide lives. */
SRG.stepCar = function (car, inp, dt, track) {
  var def = car.def;
  var fx = Math.cos(car.angle), fy = Math.sin(car.angle);
  var vf = car.vx * fx + car.vy * fy;
  var vl = -car.vx * fy + car.vy * fx;
  var drifting = inp.drift && Math.abs(vf) > 55;
  var boosting = car.boost > 0;
  if (inp.throttle > 0) vf += def.accel * inp.throttle * dt * (boosting ? 1.4 : 1);
  if (inp.brake > 0) vf -= (vf > 0 ? 440 : 170) * inp.brake * dt;
  vf -= vf * 0.32 * dt;
  var cap = def.top * (boosting ? 1.3 : 1);
  if (vf > cap) vf = cap;
  if (vf < -120) vf = -120;
  var authority = Math.min(1, Math.abs(vf) / 110);
  var rate = def.steer * authority * (drifting ? 1.6 : 1) * (vf < 0 ? -1 : 1);
  car.angle += inp.steer * rate * dt;
  car.steerVis += (inp.steer - car.steerVis) * Math.min(1, dt * 10);
  var grip = drifting ? 1.15 : def.grip;
  vl *= Math.max(0, 1 - grip * dt);
  var near = SRG.nearestTrack(track, car.x, car.y);
  car.trackS = near.s;
  car.offTrack = near.dist > track.halfW + 4;
  if (car.offTrack) vf *= Math.max(0, 1 - 2.1 * dt);
  var nx = Math.cos(car.angle), ny = Math.sin(car.angle);
  car.vx = nx * vf - ny * vl;
  car.vy = ny * vf + nx * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  car.drifting = drifting && Math.abs(vl) > 42;
  if (car.boost > 0) car.boost -= dt;
  /* Unwrapped progress, immune to reversing over the line. */
  var ds = near.s - (car.prevS === undefined ? near.s : car.prevS);
  if (ds < -track.length / 2) ds += track.length;
  if (ds > track.length / 2) ds -= track.length;
  car.prevS = near.s;
  car.dist += ds;
  if (car.dist > car.maxDist) car.maxDist = car.dist;
  return near;
};

/* Rival brains: chase a point ahead on the line, brake for corners
   early, and lean on the throttle when the player pulls away so the
   field stays close for a whole race. */
SRG.aiDrive = function (car, track, playerProg, dt) {
  var near = SRG.nearestTrack(track, car.x, car.y);
  var look = 72 + Math.min(95, car.speed * 0.24);
  var tp = SRG.trackPointAt(track, near.s + look);
  var want = Math.atan2(tp.y - car.y, tp.x - car.x);
  var steer = SRG.clamp(SRG.angDiff(want, car.angle) * 2.4, -1, 1);
  var bend = SRG.maxCurvBetween(track, near.s + 30, near.s + 190);
  var target = car.def.top * (bend > 0.062 ? 0.44 : bend > 0.034 ? 0.68 : 0.95);
  var gap = playerProg - car.maxDist;
  target *= 1 + SRG.clamp(gap / 2400, -0.05, 0.09);
  var drift = bend > 0.066 && car.speed > 235;
  return {
    throttle: car.speed < target ? 1 : 0,
    brake: car.speed > target * 1.14 ? 1 : 0,
    steer: steer, drift: drift, boost: false
  };
};

/* Resolve car-to-car contact: push apart, scrub speed. */
SRG.collideCars = function (cars) {
  for (var i = 0; i < cars.length; i++) {
    for (var j = i + 1; j < cars.length; j++) {
      var a = cars[i], b = cars[j];
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.hypot(dx, dy), min = 34;
      if (d >= min || d === 0) continue;
      var push = (min - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      a.vx *= 0.92; a.vy *= 0.92; b.vx *= 0.92; b.vy *= 0.92;
    }
  }
};

/* Draw one car: body, stripe, glass, wheels that steer, a name tag,
   and a ring for the player's car. */
SRG.drawCar = function (ctx, car, view) {
  var def = car.def;
  var L = def.bodyLen * view.scale, W = def.bodyWid * view.scale;
  ctx.save();
  ctx.translate(view.x(car.x), view.y(car.y));
  ctx.rotate(car.angle);
  /* Shadow. */
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.roundRect(-L / 2 + 2, -W / 2 + 3, L, W, 7 * view.scale);
  ctx.fill();
  /* Wheels: front pair steers. */
  ctx.fillStyle = '#141416';
  var ww = 9 * view.scale, wh = 5 * view.scale;
  var wy = W / 2 - 1;
  [[-L * 0.28, -wy], [-L * 0.28, wy], [L * 0.28, -wy], [L * 0.28, wy]].forEach(function (p, k) {
    ctx.save();
    ctx.translate(p[0], p[1]);
    if (k >= 2) ctx.rotate(car.steerVis * 0.42);
    ctx.fillRect(-ww / 2, -wh / 2, ww, wh);
    ctx.restore();
  });
  /* Body: rounded nose, flat tail. */
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.moveTo(-L / 2, -W / 2 + 4 * view.scale);
  ctx.lineTo(L * 0.18, -W / 2);
  ctx.quadraticCurveTo(L / 2, -W * 0.32, L / 2, 0);
  ctx.quadraticCurveTo(L / 2, W * 0.32, L * 0.18, W / 2);
  ctx.lineTo(-L / 2, W / 2 - 4 * view.scale);
  ctx.quadraticCurveTo(-L / 2 - 3 * view.scale, 0, -L / 2, -W / 2 + 4 * view.scale);
  ctx.fill();
  /* Centre stripe. */
  ctx.fillStyle = def.stripe;
  ctx.fillRect(-L / 2 + 2, -2.5 * view.scale, L - 4, 5 * view.scale);
  /* Glass. */
  ctx.fillStyle = '#bfe6ff';
  ctx.beginPath();
  ctx.roundRect(L * 0.02, -W * 0.32, L * 0.24, W * 0.64, 4 * view.scale);
  ctx.fill();
  /* Headlights and tail lights. */
  ctx.fillStyle = '#fff8c8';
  ctx.fillRect(L / 2 - 3 * view.scale, -W / 2 + 3 * view.scale, 3 * view.scale, 4 * view.scale);
  ctx.fillRect(L / 2 - 3 * view.scale, W / 2 - 7 * view.scale, 3 * view.scale, 4 * view.scale);
  ctx.fillStyle = '#ff2e2e';
  ctx.fillRect(-L / 2, -W / 2 + 3 * view.scale, 3 * view.scale, 4 * view.scale);
  ctx.fillRect(-L / 2, W / 2 - 7 * view.scale, 3 * view.scale, 4 * view.scale);
  ctx.restore();
  /* Player ring + name tags. */
  if (car.isPlayer) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(view.x(car.x), view.y(car.y), (L / 2 + 7) * 1, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = car.isPlayer ? '#ffffff' : 'rgba(255,255,255,0.85)';
  ctx.fillText(car.driver, view.x(car.x), view.y(car.y) - (W / 2 + 10));
};
