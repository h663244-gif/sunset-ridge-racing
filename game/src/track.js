'use strict';
/* Track geometry. One job: turn control points into a drivable loop —
   sampled centerline, distances, curvature, start line and scenery. */
var SRG = SRG || {};

function catmullRom(p0, p1, p2, p3, t) {
  var t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

SRG.buildTrack = function (def, seed) {
  var pts = [];
  var ctrl = def.points;
  var n = ctrl.length;
  var SAMPLES = 18;
  var i, j;
  for (i = 0; i < n; i++) {
    var p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i];
    var p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
    for (j = 0; j < SAMPLES; j++) {
      var t = j / SAMPLES;
      pts.push({
        x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        y: catmullRom(p0[1], p1[1], p2[1], p3[1], t)
      });
    }
  }
  var m = pts.length;
  var cum = [0];
  for (i = 1; i <= m; i++) {
    var a = pts[i - 1], b = pts[i % m];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  var length = cum[m];
  /* Curvature per sample: absolute turn angle between neighbours,
     smoothed over a small window so AI braking is calm. */
  var raw = [];
  for (i = 0; i < m; i++) {
    var pPrev = pts[(i - 1 + m) % m], pCur = pts[i], pNext = pts[(i + 1) % m];
    var a1 = Math.atan2(pCur.y - pPrev.y, pCur.x - pPrev.x);
    var a2 = Math.atan2(pNext.y - pCur.y, pNext.x - pCur.x);
    var d = a2 - a1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    raw.push(Math.abs(d));
  }
  var curv = [];
  for (i = 0; i < m; i++) {
    var s = 0;
    for (j = -2; j <= 2; j++) s += raw[(i + j + m) % m];
    curv.push(s / 5);
  }
  /* Scenery: trees and rocks seeded outside the asphalt. */
  var rng = SRG.makeRng(seed ^ 0x9e3779b9);
  var decorations = [];
  var tries = 0;
  while (decorations.length < 46 && tries < 600) {
    tries++;
    var x = SRG.rngRange(rng, 60, 1440), y = SRG.rngRange(rng, 60, 920);
    var near = SRG.nearestTrack({ pts: pts, cum: cum, length: length }, x, y);
    if (near.dist < def.halfW + 52) continue;
    var kind = rng() < 0.72 ? 'tree' : 'rock';
    decorations.push({
      x: x, y: y, kind: kind,
      r: kind === 'tree' ? SRG.rngRange(rng, 14, 24) : SRG.rngRange(rng, 7, 13),
      wob: rng() * Math.PI * 2
    });
  }
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  pts.forEach(function (p) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  });
  return {
    def: def, pts: pts, cum: cum, length: length, curv: curv,
    halfW: def.halfW, decorations: decorations,
    bounds: { minX: minX - 70, minY: minY - 70, maxX: maxX + 70, maxY: maxY + 70 }
  };
};

/* Point + tangent at arc distance s (wrapped). */
SRG.trackPointAt = function (track, s) {
  var L = track.length;
  s = ((s % L) + L) % L;
  var pts = track.pts, cum = track.cum, m = pts.length;
  var lo = 0, hi = m;
  while (lo < hi) {
    var mid = (lo + hi) >> 1;
    if (cum[mid + 1] < s) lo = mid + 1; else hi = mid;
  }
  var i = Math.min(lo, m - 1);
  var segLen = cum[i + 1] - cum[i] || 1;
  var f = (s - cum[i]) / segLen;
  var a = pts[i], b = pts[(i + 1) % m];
  return {
    x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
    angle: Math.atan2(b.y - a.y, b.x - a.x), index: i
  };
};

/* Closest centerline sample to (x, y), refined on its segment. */
SRG.nearestTrack = function (track, x, y) {
  var pts = track.pts, m = pts.length;
  var best = -1, bestD2 = Infinity, i;
  for (i = 0; i < m; i++) {
    var dx = pts[i].x - x, dy = pts[i].y - y, d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  var a = pts[best], b = pts[(best + 1) % m];
  var abx = b.x - a.x, aby = b.y - a.y;
  var len2 = abx * abx + aby * aby || 1;
  var t = ((x - a.x) * abx + (y - a.y) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  var px = a.x + abx * t, py = a.y + aby * t;
  var s = track.cum[best] + Math.sqrt(len2) * t;
  return { dist: Math.hypot(x - px, y - py), s: s, x: px, y: py, index: best };
};

/* Curvature a little ahead of arc distance s: what the AI brakes for. */
SRG.curvAhead = function (track, s, ahead) {
  var L = track.length;
  var idx = Math.floor((((s + ahead) % L) + L) % L / L * track.pts.length);
  return track.curv[idx % track.pts.length];
};

SRG.maxCurvBetween = function (track, s0, s1) {
  var L = track.length, worst = 0;
  for (var d = 0; d <= s1 - s0; d += 24) {
    var c = SRG.curvAhead(track, s0 + d, 0);
    if (c > worst) worst = c;
  }
  return worst;
};

/* Draw the loop: verge, asphalt, edge lines, curbs on hard corners,
   centre dashes and the checkered start line. */
SRG.drawTrack = function (ctx, track, view) {
  var pts = track.pts, m = pts.length, i;
  function path() {
    ctx.beginPath();
    ctx.moveTo(view.x(pts[0].x), view.y(pts[0].y));
    for (i = 1; i < m; i++) ctx.lineTo(view.x(pts[i].x), view.y(pts[i].y));
    ctx.closePath();
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  /* Verge: a dirt halo wider than the road. */
  ctx.strokeStyle = track.def.dirt; ctx.lineWidth = (track.halfW + 26) * view.scale;
  path(); ctx.stroke();
  /* Asphalt. */
  ctx.strokeStyle = '#3d3d44'; ctx.lineWidth = track.halfW * 2 * view.scale;
  path(); ctx.stroke();
  ctx.strokeStyle = '#46464e'; ctx.lineWidth = (track.halfW * 2 - 10) * view.scale;
  path(); ctx.stroke();
  /* Edge lines. */
  ctx.strokeStyle = '#f2f2e8'; ctx.lineWidth = 3 * view.scale;
  ctx.setLineDash([]);
  path(); ctx.stroke();
  /* Centre dashes. */
  ctx.strokeStyle = 'rgba(242,242,232,0.55)'; ctx.lineWidth = 3 * view.scale;
  ctx.setLineDash([18 * view.scale, 22 * view.scale]);
  path(); ctx.stroke();
  ctx.setLineDash([]);
  /* Curbs: red/white blocks where the road bends hardest. */
  for (i = 0; i < m; i += 2) {
    if (track.curv[i] < 0.052) continue;
    var p = pts[i], q = pts[(i + 1) % m];
    var ang = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
    var turn = (track.curv[i] > 0.075) ? 1 : 0;
    var side = (i % 8 < 4) ? 1 : -1;
    var cx = p.x + Math.cos(ang) * side * (track.halfW - 4);
    var cy = p.y + Math.sin(ang) * side * (track.halfW - 4);
    ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? '#d33f2e' : '#f2f2e8';
    ctx.fillRect(view.x(cx) - 5 * view.scale, view.y(cy) - 5 * view.scale,
      10 * view.scale, 10 * view.scale);
    void turn;
  }
  /* Checkered start/finish band across the road at s = 0. */
  var st = SRG.trackPointAt(track, 0);
  var nx = Math.cos(st.angle + Math.PI / 2), ny = Math.sin(st.angle + Math.PI / 2);
  var rows = 2, cols = 8, cell = (track.halfW * 2) / cols;
  for (var r = 0; r < rows; r++) {
    for (var c = 0; c < cols; c++) {
      var along = (r - 0.5) * 9;
      var across = -track.halfW + c * cell;
      var bx = st.x + Math.cos(st.angle) * along + nx * across;
      var by = st.y + Math.sin(st.angle) * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111114' : '#f2f2e8';
      ctx.save();
      ctx.translate(view.x(bx), view.y(by));
      ctx.rotate(st.angle);
      ctx.fillRect(0, -cell / 2 * view.scale, 9 * view.scale, cell * view.scale);
      ctx.restore();
    }
  }
};
