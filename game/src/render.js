'use strict';
/* Rendering. One job: turn race state into the picture — the world,
   the HUD that stays off the road, and the menu / countdown / results
   screens the screenshots are taken from. */
var SRG = SRG || {};

SRG.makeView = function (track) {
  var b = track.bounds;
  var availW = SRG.CANVAS_W - 48, availH = SRG.CANVAS_H - SRG.HUD_H - 24;
  var scale = Math.min(availW / (b.maxX - b.minX), availH / (b.maxY - b.minY));
  var ox = 24 + (availW - (b.maxX - b.minX) * scale) / 2 - b.minX * scale;
  var oy = SRG.HUD_H + 12 + (availH - (b.maxY - b.minY) * scale) / 2 - b.minY * scale;
  return {
    scale: scale,
    x: function (wx) { return ox + wx * scale; },
    y: function (wy) { return oy + wy * scale; }
  };
};

SRG.fmtTime = function (t) {
  if (!t || t <= 0) return '--:--.-';
  var m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};

SRG.ordinal = function (n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th';
};

function drawWorld(ctx, race, view) {
  var track = race.track;
  /* Grass. */
  ctx.fillStyle = track.def.grass;
  ctx.fillRect(0, SRG.HUD_H, SRG.CANVAS_W, SRG.CANVAS_H - SRG.HUD_H);
  /* Mown stripes for texture. */
  ctx.fillStyle = track.def.grassDark;
  for (var i = 0; i < 8; i++) {
    if (i % 2) continue;
    ctx.fillRect(0, SRG.HUD_H + i * 82, SRG.CANVAS_W, 40);
  }
  /* Scenery. */
  track.decorations.forEach(function (d) {
    var sx = view.x(d.x), sy = view.y(d.y), r = d.r * view.scale;
    if (d.kind === 'tree') {
      ctx.fillStyle = '#5d4a2f';
      ctx.fillRect(sx - 3 * view.scale, sy - 2 * view.scale, 6 * view.scale, 8 * view.scale);
      ctx.fillStyle = '#2e6b2f';
      ctx.beginPath(); ctx.arc(sx, sy - 8 * view.scale, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f9142';
      ctx.beginPath(); ctx.arc(sx - r * 0.3, sy - 8 * view.scale - r * 0.3, r * 0.55, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#8d8d94';
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a9a9b0';
      ctx.beginPath(); ctx.arc(sx - r * 0.3, sy - r * 0.3, r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
  });
  SRG.drawTrack(ctx, track, view);
  /* Skid marks. */
  race.marks.forEach(function (mk) {
    ctx.strokeStyle = 'rgba(20,20,22,' + (0.35 * mk.life / 5).toFixed(3) + ')';
    ctx.lineWidth = 4 * view.scale;
    ctx.beginPath();
    ctx.moveTo(view.x(mk.x1), view.y(mk.y1));
    ctx.lineTo(view.x(mk.x2), view.y(mk.y2));
    ctx.stroke();
  });
  /* Cars, rivals first so the player draws on top. */
  race.cars.forEach(function (c) { if (!c.isPlayer) SRG.drawCar(ctx, c, view); });
  SRG.drawCar(ctx, race.player, view);
  /* Particles: smoke, dirt, flames, confetti. */
  race.particles.forEach(function (p) {
    var f = p.life / p.maxLife, a = 1 - f;
    var sx = view.x(p.x), sy = view.y(p.y);
    if (p.color === 'smoke') {
      ctx.fillStyle = 'rgba(225,225,225,' + (0.55 * a).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, p.size * view.scale * (0.7 + f), 0, Math.PI * 2); ctx.fill();
    } else if (p.color === 'dirt') {
      ctx.fillStyle = 'rgba(140,110,70,' + (0.6 * a).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, p.size * view.scale, 0, Math.PI * 2); ctx.fill();
    } else if (p.color === 'flame') {
      ctx.fillStyle = f < 0.5 ? 'rgba(255,190,60,' + a.toFixed(3) + ')' : 'rgba(255,90,20,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, p.size * view.scale * (1 - f * 0.5), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = ['#ff5a5a', '#ffd23f', '#2f7bff', '#35c26a'][Math.floor(p.life * 9) % 4];
      ctx.fillRect(sx - 3, sy - 2, 6, 4);
    }
  });
}

function drawHud(ctx, race) {
  var p = race.player;
  ctx.fillStyle = 'rgba(16,16,22,0.92)';
  ctx.fillRect(0, 0, SRG.CANVAS_W, SRG.HUD_H);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(0, SRG.HUD_H - 4, SRG.CANVAS_W, 4);
  ctx.textBaseline = 'alphabetic';
  /* Left: lap + position. */
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('LAP ' + Math.min(p.lap, race.laps) + '/' + race.laps, 24, 34);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = SRG.ordinal(p.place) === '1st' ? '#ffd23f' : '#ffffff';
  ctx.fillText(SRG.ordinal(p.place) + ' / 4', 24, 64);
  /* Centre: time + best lap. */
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cfd2dc';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('TIME  ' + SRG.fmtTime(race.raceTime), SRG.CANVAS_W / 2 - 130, 32);
  ctx.fillText('BEST  ' + SRG.fmtTime(p.bestLap), SRG.CANVAS_W / 2 + 130, 32);
  ctx.fillStyle = '#8f93a3';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(race.track.def.name + '  ·  ' + p.def.name, SRG.CANVAS_W / 2, 62);
  /* Right: speed + boost meter. */
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  var kmh = Math.round(Math.abs(p.speed) * 0.9);
  ctx.fillText(kmh + '', SRG.CANVAS_W - 118, 40);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfd2dc';
  ctx.fillText('km/h', SRG.CANVAS_W - 66, 38);
  var bw = 150, bx = SRG.CANVAS_W - 226, by = 52;
  ctx.fillStyle = '#2a2a33';
  ctx.fillRect(bx, by, bw, 12);
  ctx.fillStyle = p.meter >= 100 ? '#ffd23f' : '#ff7a1a';
  ctx.fillRect(bx, by, bw * (p.meter / 100), 12);
  ctx.strokeStyle = '#ffffff';
  ctx.strokeRect(bx, by, bw, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(p.meter >= 100 ? 'BOOST READY [B]' : 'BOOST', bx, by - 4);
  /* Centre messages: GO, LAP, BOOST. */
  if (race.messageT > 0 && race.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,' + Math.min(1, race.messageT).toFixed(3) + ')';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 6;
    var my = SRG.HUD_H + 90;
    ctx.strokeText(race.message, SRG.CANVAS_W / 2, my);
    ctx.fillText(race.message, SRG.CANVAS_W / 2, my);
  }
  /* Drift shout + off-track warning. */
  if (race.state === 'racing') {
    ctx.textAlign = 'left';
    ctx.font = 'bold 18px system-ui, sans-serif';
    if (p.drifting) {
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('DRIFT!', 24, SRG.CANVAS_H - 24);
    } else if (p.offTrack) {
      ctx.fillStyle = '#ff5a5a';
      ctx.fillText('OFF TRACK — SLOWING', 24, SRG.CANVAS_H - 24);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Arrows/WASD drive · Space drift · B boost · P pause · R restart', SRG.CANVAS_W - 20, SRG.CANVAS_H - 22);
  }
  /* Speed streaks when the player is flying. */
  if (race.state === 'racing' && Math.abs(p.speed) > 330) {
    var rng = SRG.makeRng(Math.floor(race.animT * 24) + 7);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (var i = 0; i < 10; i++) {
      var ex = rng() < 0.5 ? SRG.rngRange(rng, 0, 90) : SRG.rngRange(rng, SRG.CANVAS_W - 90, SRG.CANVAS_W);
      var ey = SRG.rngRange(rng, SRG.HUD_H + 20, SRG.CANVAS_H - 20);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + (ex < SRG.CANVAS_W / 2 ? 60 : -60), ey);
      ctx.stroke();
    }
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(14,14,20,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ff7a1a';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawMenu(ctx, race) {
  ctx.fillStyle = 'rgba(10,10,16,0.62)';
  ctx.fillRect(0, SRG.HUD_H, SRG.CANVAS_W, SRG.CANVAS_H - SRG.HUD_H);
  var cx = SRG.CANVAS_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb35a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('A  R O U N D  T H E  B E N D', cx, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('SUNSET RIDGE GP', cx, 196);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Four cars. Three laps. One drift meter. Finish first.', cx, 228);
  /* How to play. */
  panel(ctx, 120, 252, 480, 190);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', 144, 284);
  ctx.fillStyle = '#e8e8ee';
  ctx.font = '17px system-ui, sans-serif';
  var lines = [
    'Drive: Arrow keys or WASD. Steer early —',
    'corners reward braking before the bend.',
    'Drift: hold SPACE in a corner to slide and',
    'charge the BOOST meter. Smoke means it works.',
    'Boost: press B with a full meter for a burst.',
    'Finish 3 laps first. Grass is slow. Good luck.'
  ];
  lines.forEach(function (ln, i) { ctx.fillText(ln, 144, 312 + i * 22); });
  /* Car select. */
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PICK YOUR CAR', 640, 284);
  SRG.CARS.forEach(function (car, i) {
    var bx = 640, by = 296 + i * 50, bw = 520, bh = 42;
    var hov = SRG.button(bx, by, bw, bh, function () { race.carIndex = i; });
    var sel = race.carIndex === i;
    ctx.fillStyle = sel ? 'rgba(255,122,26,0.30)' : (hov ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.05)');
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd23f' : '#55555f';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.roundRect(bx + 12, by + 11, 34, 20, 6); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(car.name, bx + 58, by + 27);
    ctx.fillStyle = '#cfd2dc';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(car.desc, bx + 190, by + 26);
  });
  /* Track select. */
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PICK YOUR TRACK', 640, 472);
  SRG.TRACKS.forEach(function (tr, i) {
    var bx = 640 + i * 266, by = 482, bw = 254, bh = 44;
    var hov = SRG.button(bx, by, bw, bh, function () { race.trackIndex = i; });
    var sel = race.trackIndex === i;
    ctx.fillStyle = sel ? 'rgba(255,210,63,0.25)' : (hov ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.05)');
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd23f' : '#55555f';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tr.name, bx + bw / 2, by + 27);
  });
  /* Start button. */
  var sbx = cx - 170, sby = 560, sbw = 340, sbh = 62;
  var shov = SRG.button(sbx, sby, sbw, sbh, function () {
    var trackDef = SRG.TRACKS[race.trackIndex];
    var carDef = SRG.CARS[race.carIndex];
    var fresh = SRG.newRace(trackDef, carDef, race.seed, race.laps);
    Object.keys(fresh).forEach(function (k) { race[k] = fresh[k]; });
    SRG.startRace(race);
  });
  ctx.fillStyle = shov ? '#ff8c2e' : '#ff7a1a';
  ctx.beginPath(); ctx.roundRect(sbx, sby, sbw, sbh, 12); ctx.fill();
  ctx.fillStyle = '#181820';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  START RACE', cx, sby + 41);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Click START, or press Enter. Mouse + keyboard both work.', cx, 652);
}

function drawCountdown(ctx, race) {
  var n = Math.ceil(race.countdown - 0.4);
  ctx.fillStyle = 'rgba(10,10,16,0.35)';
  ctx.fillRect(0, SRG.HUD_H, SRG.CANVAS_W, SRG.CANVAS_H - SRG.HUD_H);
  /* Start lights. */
  for (var i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(SRG.CANVAS_W / 2 - 50 + i * 50, 150, 20, 0, Math.PI * 2);
    ctx.fillStyle = (3 - n > i) ? '#ff2e2e' : '#3a3a42';
    ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.fillText(n > 0 ? String(n) : 'READY', SRG.CANVAS_W / 2, 330);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('Hold nothing — launch on GO, then chase the pack.', SRG.CANVAS_W / 2, 380);
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(10,10,16,0.55)';
  ctx.fillRect(0, SRG.HUD_H, SRG.CANVAS_W, SRG.CANVAS_H - SRG.HUD_H);
  var cx = SRG.CANVAS_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('RACE COMPLETE', cx, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  var place = race.player.place;
  ctx.fillText('YOU FINISHED ' + SRG.ordinal(place).toUpperCase() + '!', cx, 222);
  panel(ctx, cx - 330, 250, 660, 230);
  ctx.font = '19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  race.results.forEach(function (r, i) {
    var y = 292 + i * 40;
    ctx.fillStyle = r.driver === 'YOU' ? '#ffd23f' : '#e8e8ee';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(SRG.ordinal(r.place), cx - 300, y);
    ctx.fillText(r.driver, cx - 220, y);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('TIME  ' + SRG.fmtTime(r.time), cx - 40, y);
    ctx.fillText('BEST  ' + SRG.fmtTime(r.best), cx + 170, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cfd2dc';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Your best lap: ' + SRG.fmtTime(race.bestLap) + '  ·  Total: ' + SRG.fmtTime(race.finishTime), cx, 462);
  /* Buttons. */
  var b1x = cx - 330, b2x = cx + 20, by = 512, bw = 310, bh = 56;
  var h1 = SRG.button(b1x, by, bw, bh, function () { SRG.restartRace(race); });
  var h2 = SRG.button(b2x, by, bw, bh, function () { race.state = 'menu'; });
  ctx.fillStyle = h1 ? '#ff8c2e' : '#ff7a1a';
  ctx.beginPath(); ctx.roundRect(b1x, by, bw, bh, 10); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(b2x, by, bw, bh, 10); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.fillStyle = '#181820';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('RACE AGAIN', b1x + bw / 2, by + 36);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CHANGE SETUP', b2x + bw / 2, by + 36);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,10,16,0.6)';
  ctx.fillRect(0, SRG.HUD_H, SRG.CANVAS_W, SRG.CANVAS_H - SRG.HUD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 60px system-ui, sans-serif';
  ctx.fillText('PAUSED', SRG.CANVAS_W / 2, 340);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('Press P to resume · R to restart', SRG.CANVAS_W / 2, 384);
}

SRG.render = function (ctx, race) {
  SRG.resetButtons();
  var view = SRG.makeView(race.track);
  ctx.clearRect(0, 0, SRG.CANVAS_W, SRG.CANVAS_H);
  ctx.fillStyle = '#101016';
  ctx.fillRect(0, 0, SRG.CANVAS_W, SRG.CANVAS_H);
  drawWorld(ctx, race, view);
  drawHud(ctx, race);
  if (race.state === 'menu') drawMenu(ctx, race);
  else if (race.state === 'countdown') drawCountdown(ctx, race);
  else if (race.state === 'finished') drawResults(ctx, race);
  else if (race.state === 'paused') drawPaused(ctx);
  SRG.consumeClick();
};
