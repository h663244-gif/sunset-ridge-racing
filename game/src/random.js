'use strict';
/* Seeded randomness. One job: deterministic numbers from a seed, so a
   staged screenshot and a replayed race always look the same. */
var SRG = SRG || {};

/* Mulberry32: small, fast, good enough for decoration and AI jitter. */
SRG.makeRng = function (seed) {
  var a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

SRG.rngRange = function (rng, lo, hi) {
  return lo + rng() * (hi - lo);
};

SRG.rngPick = function (rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
};

/* A stable seed from a short string, for ?shot=&seed= staging. */
SRG.seedFromString = function (str) {
  var h = 2166136261;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
