'use strict';
/* Sunset Ridge GP — tuning, cars and tracks. One job: numbers and names. */
var SRG = SRG || {};

SRG.CANVAS_W = 1280;
SRG.CANVAS_H = 720;
SRG.HUD_H = 78;
SRG.LAPS = 3;
SRG.SEED_DEFAULT = 20261203;

/* Cars: three silhouettes that drive differently. accel/top/grip/steer are
   the whole handling model; desc is what the menu card shows. */
SRG.CARS = [
  {
    id: 'falcon', name: 'FALCON GT', color: '#ff7a1a', stripe: '#ffd23f',
    bodyLen: 46, bodyWid: 22, accel: 275, top: 432, grip: 6.2, steer: 2.7,
    desc: 'Balanced coupe. Easy to place, hard to catch.'
  },
  {
    id: 'comet', name: 'COMET S', color: '#2f7bff', stripe: '#8fe3ff',
    bodyLen: 42, bodyWid: 20, accel: 315, top: 404, grip: 6.9, steer: 2.95,
    desc: 'Light hatch. Launches hard, loves tight corners.'
  },
  {
    id: 'bison', name: 'BISON XL', color: '#35c26a', stripe: '#eaffea',
    bodyLen: 50, bodyWid: 24, accel: 242, top: 458, grip: 5.5, steer: 2.35,
    desc: 'Long bruiser. Slow to wake, fastest on the straight.'
  }
];

SRG.DRIVERS = ['YOU', 'MIA', 'KEN', 'ZOE'];

/* Tracks: closed loops of control points. The spline, curbs and
   decorations are all derived from these points in track.js. */
SRG.TRACKS = [
  {
    id: 'ridge', name: 'SUNSET RIDGE', sub: 'Fast sweeps, one hairpin',
    halfW: 52,
    grass: '#4d8a3d', grassDark: '#437a35', dirt: '#8a6a44',
    sky: '#ff9a3d',
    points: [
      [240, 300], [430, 190], [700, 170], [950, 220], [1180, 180],
      [1330, 330], [1290, 520], [1330, 700], [1150, 830], [880, 860],
      [640, 800], [430, 860], [220, 760], [150, 560], [170, 400]
    ]
  },
  {
    id: 'harbor', name: 'HARBOR HAIRPINS', sub: 'Tight corners, short straights',
    halfW: 48,
    grass: '#3f7d5a', grassDark: '#35704e', dirt: '#7d7466',
    sky: '#f7b731',
    points: [
      [300, 260], [620, 200], [900, 260], [1120, 200], [1300, 340],
      [1240, 560], [1010, 640], [1080, 820], [820, 880], [560, 820],
      [330, 880], [170, 700], [210, 480], [180, 360]
    ]
  }
];
