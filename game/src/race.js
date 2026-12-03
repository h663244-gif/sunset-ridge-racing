'use strict';
/* Race state. One job: the state machine (menu, countdown, racing,
   finished), laps, positions, boost, smoke and skid marks. */
var SRG = SRG || {};

SRG.CP_FRACTIONS = [0.25, 0.5, 0.75];

SRG.newRace = function (trackDef, carDef, seed, laps) {
  var track = SRG.buildTrack(trackDef, seed);
  var cars = [];
  var defs = [carDef, SRG.CARS[1], SRG.CARS[2], SRG.CARS[0]];
  /* Rivals drive the two cars the player did not pick, plus one extra
     so the field is always four. */
  var rivalDefs = SRG.CARS.filter(function (c) { return c.id !== carDef.id; });
  defs = [carDef, rivalDefs[0], rivalDefs[1], carDef];
  for (var i = 0; i < 4; i++) {
    cars.push(SRG.makeCar(defs[i], SRG.DRIVERS[i], i === 0));
  }
  SRG.placeOnGrid(cars, track);
  var race = {
    track: track, cars: cars, player: cars[0],
    state: 'menu', laps: laps || SRG.LAPS,
    carIndex: SRG.CARS.indexOf(carDef), trackIndex: SRG.TRACKS.indexOf(trackDef),
    raceTime: 0, countdown: 0, finishTime: 0, finishOrder: [],
    particles: [], marks: [], animT: 0, frozen: false,
    bestLap: 0, message: '', messageT: 0, seed: seed,
    results: null
  };
  /* Rank once now so the menu HUD shows a real position (4th, from
     the back of the grid) instead of 0th before the first update. */
  SRG.rankCars(race);
  return race;
};

SRG.playerProgress = function (race) {
  return race.player.maxDist;
};

SRG.rankCars = function (race) {
  var order = race.cars.slice().sort(function (a, b) {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.maxDist - a.maxDist;
  });
  order.forEach(function (c, i) { c.place = i + 1; });
  return order;
};

/* Checkpoint + lap bookkeeping for one car. Returns a message for the
   player when a lap or the finish happens. */
SRG.noteProgress = function (race, car, dt) {
  var L = race.track.length;
  var base = (car.lap - 1) * L;
  var cp = SRG.CP_FRACTIONS[car.nextCp];
  if (cp !== undefined && car.maxDist >= base + cp * L) car.nextCp++;
  if (car.maxDist >= base + L) {
    var lapTime = race.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap++;
    car.lapStart = race.raceTime;
    car.nextCp = 0;
    if (car.lap > race.laps && !car.finished) {
      car.finished = true;
      car.finishTime = race.raceTime;
      race.finishOrder.push(car);
      if (car.isPlayer) {
        race.finishTime = race.raceTime;
        race.bestLap = car.bestLap;
        return 'finish';
      }
      return 'lap';
    }
    return 'lap';
  }
  return null;
};

SRG.startRace = function (race) {
  race.state = 'countdown';
  race.countdown = 3.4;
  race.raceTime = 0;
  race.message = '';
  race.cars.forEach(function (c) {
    c.vx = 0; c.vy = 0; c.speed = 0; c.meter = 0; c.boost = 0;
    c.lap = 1; c.nextCp = 0; c.lapStart = 0; c.lapTimes = [];
    c.bestLap = 0; c.finished = false; c.finishTime = 0;
  });
  SRG.placeOnGrid(race.cars, race.track);
};

SRG.restartRace = function (race) {
  var trackDef = SRG.TRACKS[race.trackIndex];
  var carDef = SRG.CARS[race.carIndex];
  var fresh = SRG.newRace(trackDef, carDef, race.seed + 1, race.laps);
  Object.keys(fresh).forEach(function (k) { race[k] = fresh[k]; });
  SRG.startRace(race);
};

SRG.burstSmoke = function (race, car, n, color) {
  for (var i = 0; i < n; i++) {
    var a = Math.random() * Math.PI * 2;
    race.particles.push({
      x: car.x - Math.cos(car.angle) * 20 + (Math.random() - 0.5) * 14,
      y: car.y - Math.sin(car.angle) * 20 + (Math.random() - 0.5) * 14,
      vx: Math.cos(a) * 26, vy: Math.sin(a) * 26,
      life: 0, maxLife: 0.7 + Math.random() * 0.5,
      size: 7 + Math.random() * 9, color: color || 'smoke'
    });
  }
};

SRG.updateRace = function (race, input, dt) {
  race.animT += dt;
  if (race.state === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.state = 'racing';
      race.message = 'GO!';
      race.messageT = 0.9;
      race.cars.forEach(function (c) { c.lapStart = 0; });
    }
    return;
  }
  if (race.state !== 'racing' && race.state !== 'finished') return;
  if (race.state === 'racing') race.raceTime += dt;
  if (race.messageT > 0) race.messageT -= dt;

  var player = race.player;
  var prog = SRG.playerProgress(race);
  race.cars.forEach(function (car) {
    var inp;
    if (car.isPlayer) {
      inp = {
        throttle: (input.up ? 1 : 0), brake: (input.down ? 1 : 0),
        steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
        drift: !!input.drift, boost: !!input.boost
      };
      if (race.state !== 'racing') inp = { throttle: 0, brake: 0, steer: 0, drift: false, boost: false };
    } else {
      inp = SRG.aiDrive(car, race.track, prog, dt);
    }
    /* Boost: spend a full meter for a burst. */
    if (car.isPlayer && inp.boost && car.meter >= 100 && car.boost <= 0) {
      car.boost = 1.25;
      car.meter = 0;
      race.message = 'BOOST!';
      race.messageT = 0.7;
      SRG.burstSmoke(race, car, 8, 'flame');
    }
    var before = { x: car.x, y: car.y };
    SRG.stepCar(car, inp, dt, race.track);
    /* Drift fills the meter; sliding on grass does not. */
    if (car.isPlayer) {
      if (car.drifting) {
        car.meter = Math.min(100, car.meter + dt * 30);
        if (Math.random() < 0.75) SRG.burstSmoke(race, car, 1, 'smoke');
        race.marks.push({
          x1: before.x, y1: before.y, x2: car.x, y2: car.y, life: 5
        });
      } else {
        car.meter = Math.max(0, car.meter - dt * 3);
      }
      if (car.boost > 0 && Math.random() < 0.8) SRG.burstSmoke(race, car, 1, 'flame');
    }
    if (car.offTrack && car.speed > 120 && Math.random() < 0.4) {
      SRG.burstSmoke(race, car, 1, 'dirt');
    }
    var note = SRG.noteProgress(race, car, dt);
    if (car.isPlayer && note === 'lap' && car.lap <= race.laps) {
      race.message = 'LAP ' + car.lap;
      race.messageT = 1.1;
    }
    if (car.isPlayer && note === 'finish') {
      race.state = 'finished';
      race.message = '';
      SRG.rankCars(race);
      race.results = SRG.rankCars(race).map(function (c) {
        return { driver: c.driver, time: c.finishTime || 0, best: c.bestLap || 0, place: c.place };
      });
      for (var k = 0; k < 26; k++) {
        race.particles.push({
          x: car.x + (Math.random() - 0.5) * 260,
          y: car.y + (Math.random() - 0.5) * 160,
          vx: (Math.random() - 0.5) * 60, vy: 30 + Math.random() * 60,
          life: 0, maxLife: 1.4 + Math.random(),
          size: 4 + Math.random() * 5, color: 'confetti'
        });
      }
    }
  });
  SRG.collideCars(race.cars);
  SRG.rankCars(race);
  /* Marks fade; particles age. */
  race.marks = race.marks.filter(function (mk) { mk.life -= dt; return mk.life > 0; });
  race.particles = race.particles.filter(function (p) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    return p.life < p.maxLife;
  });
  /* After the player finishes, let the field settle, then stop. */
  if (race.state === 'finished' && race.raceTime > race.finishTime + 9) {
    race.frozen = true;
  }
};
