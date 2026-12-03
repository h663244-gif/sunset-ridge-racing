'use strict';
/* Staged screenshots. One job: build a fixed, deterministic race state
   for each ?shot= scene so the screenshots are real renders of the
   shipped game code, with nothing left to chance or timing. */
var SRG = SRG || {};

SRG.stageShot = function (shot, seed) {
  var seedNum = SRG.seedFromString('sunset-ridge-gp:' + seed);
  var rng = SRG.makeRng(seedNum);
  var race = SRG.newRace(SRG.TRACKS[0], SRG.CARS[0], seedNum, SRG.LAPS);
  race.frozen = true;
  race.animT = 1.7;
  var L = race.track.length;
  var i, car;

  if (shot === 'start') {
    race.state = 'menu';
    race.carIndex = 0;
    race.trackIndex = 0;
    return race;
  }

  /* Every racing shot shares one staged field: the player mid-pack on
     lap 2, rivals close, engines hot. */
  function stageField() {
    var spots = [0.38, 0.405, 0.36, 0.425];
    for (i = 0; i < race.cars.length; i++) {
      car = race.cars[i];
      var s = spots[i] * L;
      var p = SRG.trackPointAt(race.track, s);
      var side = (i % 2 === 0) ? -20 : 20;
      var nx = Math.cos(p.angle + Math.PI / 2), ny = Math.sin(p.angle + Math.PI / 2);
      car.x = p.x + nx * side;
      car.y = p.y + ny * side;
      car.angle = p.angle + (rng() - 0.5) * 0.1;
      car.trackS = s;
      car.dist = L + s;
      car.maxDist = car.dist;
      car.lap = 2;
      car.nextCp = 2;
      car.lapStart = 0;
      car.speed = 290 + rng() * 40;
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
      car.prevS = s;
    }
    race.state = 'racing';
    race.raceTime = 74.2;
    race.player.bestLap = 49.3;
    SRG.rankCars(race);
  }

  if (shot === 'play') {
    stageField();
    race.player.meter = 46;
    return race;
  }

  if (shot === 'drift') {
    /* Put the player on the hardest corner, mid-slide, smoke out. */
    stageField();
    var worst = 0, worstI = 0;
    for (i = 0; i < race.track.pts.length; i++) {
      if (race.track.curv[i] > worst) { worst = race.track.curv[i]; worstI = i; }
    }
    var sHair = race.track.cum[worstI];
    var hp = SRG.trackPointAt(race.track, sHair);
    var p = race.player;
    p.x = hp.x; p.y = hp.y;
    p.angle = hp.angle + 0.42;
    p.trackS = sHair; p.dist = L + sHair; p.maxDist = p.dist;
    p.speed = 262;
    p.vx = Math.cos(hp.angle) * p.speed; p.vy = Math.sin(hp.angle) * p.speed;
    p.drifting = true;
    p.meter = 88;
    p.prevS = sHair;
    for (i = 0; i < 14; i++) {
      race.particles.push({
        x: p.x - Math.cos(p.angle) * (18 + i * 7) + (rng() - 0.5) * 22,
        y: p.y - Math.sin(p.angle) * (18 + i * 7) + (rng() - 0.5) * 22,
        vx: 0, vy: 0, life: 0.25 + rng() * 0.4, maxLife: 1.1,
        size: 8 + rng() * 9, color: 'smoke'
      });
    }
    for (i = 0; i < 5; i++) {
      race.marks.push({
        x1: p.x - Math.cos(hp.angle) * (10 + i * 12),
        y1: p.y - Math.sin(hp.angle) * (10 + i * 12),
        x2: p.x - Math.cos(hp.angle) * (20 + i * 12),
        y2: p.y - Math.sin(hp.angle) * (20 + i * 12),
        life: 4.5
      });
    }
    race.message = 'DRIFT!';
    race.messageT = 1;
    SRG.rankCars(race);
    return race;
  }

  if (shot === 'end') {
    stageField();
    race.state = 'finished';
    race.raceTime = 158.4;
    race.finishTime = 158.4;
    race.bestLap = 48.9;
    var order = [race.cars[0], race.cars[1], race.cars[2], race.cars[3]];
    var times = [158.4, 161.2, 164.7, 169.1];
    order.forEach(function (c, k) {
      c.finished = true;
      c.finishTime = times[k];
      c.bestLap = 48.9 + k * 1.3;
      c.place = k + 1;
    });
    race.results = order.map(function (c) {
      return { driver: c.driver, time: c.finishTime, best: c.bestLap, place: c.place };
    });
    for (i = 0; i < 26; i++) {
      race.particles.push({
        x: 340 + rng() * 600, y: 180 + rng() * 320,
        vx: (rng() - 0.5) * 60, vy: 30 + rng() * 60,
        life: rng() * 0.9, maxLife: 2.2,
        size: 4 + rng() * 5, color: 'confetti'
      });
    }
    return race;
  }

  /* Unknown shot name: fall back to the menu. */
  race.state = 'menu';
  return race;
};
