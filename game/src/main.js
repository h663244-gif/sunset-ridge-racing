'use strict';
/* Boot + main loop. One job: own the canvas, the clock and the keys,
   and hand each frame to the race update and the renderer. */
var SRG = SRG || {};

SRG.boot = function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  var seedText = params.get('seed') || '1';
  var seed = SRG.seedFromString('sunset-ridge-gp:' + seedText);
  var race;
  if (shot) {
    race = SRG.stageShot(shot, seedText);
  } else {
    race = SRG.newRace(SRG.TRACKS[0], SRG.CARS[0], SRG.SEED_DEFAULT, SRG.LAPS);
  }
  window.__srg = { race: race, version: 1 };

  SRG.bindInput(canvas, function (code, down) {
    if (!down) return;
    if (code === 'Enter') {
      if (race.state === 'menu') {
        var trackDef = SRG.TRACKS[race.trackIndex];
        var carDef = SRG.CARS[race.carIndex];
        var fresh = SRG.newRace(trackDef, carDef, race.seed, race.laps);
        Object.keys(fresh).forEach(function (k) { race[k] = fresh[k]; });
        SRG.startRace(race);
      } else if (race.state === 'finished') {
        SRG.restartRace(race);
      }
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (race.state === 'racing') race.state = 'paused';
      else if (race.state === 'paused') race.state = 'racing';
    }
    if (code === 'KeyR') {
      if (race.state === 'racing' || race.state === 'finished' || race.state === 'paused') {
        SRG.restartRace(race);
      }
    }
  });

  var last = 0;
  function frame(t) {
    var dt = last ? (t - last) / 1000 : 0.016;
    last = t;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    if (!race.frozen && race.state !== 'paused') {
      SRG.updateRace(race, SRG.input, dt);
    }
    SRG.render(ctx, race);
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', SRG.boot);
} else {
  SRG.boot();
}
