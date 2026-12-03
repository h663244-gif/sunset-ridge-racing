'use strict';
/* Input. One job: keyboard state, mouse position and clicks, and the
   button registry the menus draw into each frame. */
var SRG = SRG || {};

SRG.input = {
  up: false, down: false, left: false, right: false,
  drift: false, boost: false,
  mouseX: 0, mouseY: 0, clicked: false,
  buttons: []
};

SRG.KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
  KeyB: 'boost', ShiftLeft: 'boost', ShiftRight: 'boost'
};

SRG.bindInput = function (canvas, onKey) {
  window.addEventListener('keydown', function (e) {
    var name = SRG.KEYMAP[e.code];
    if (name) { SRG.input[name] = true; e.preventDefault(); }
    if (onKey) onKey(e.code, true);
  });
  window.addEventListener('keyup', function (e) {
    var name = SRG.KEYMAP[e.code];
    if (name) { SRG.input[name] = false; e.preventDefault(); }
    if (onKey) onKey(e.code, false);
  });
  canvas.addEventListener('mousemove', function (e) {
    var r = canvas.getBoundingClientRect();
    SRG.input.mouseX = (e.clientX - r.left) * (SRG.CANVAS_W / r.width);
    SRG.input.mouseY = (e.clientY - r.top) * (SRG.CANVAS_H / r.height);
  });
  canvas.addEventListener('mousedown', function (e) {
    var r = canvas.getBoundingClientRect();
    SRG.input.mouseX = (e.clientX - r.left) * (SRG.CANVAS_W / r.width);
    SRG.input.mouseY = (e.clientY - r.top) * (SRG.CANVAS_H / r.height);
    SRG.input.clicked = true;
  });
  window.addEventListener('blur', function () {
    SRG.input.up = SRG.input.down = SRG.input.left = false;
    SRG.input.right = SRG.input.drift = SRG.input.boost = false;
  });
};

/* A button drawn this frame. Returns true while hovered. */
SRG.button = function (x, y, w, h, action) {
  SRG.input.buttons.push({ x: x, y: y, w: w, h: h, action: action });
  var mx = SRG.input.mouseX, my = SRG.input.mouseY;
  return mx >= x && mx <= x + w && my >= y && my <= y + h;
};

/* Fire at most one clicked button per frame, then clear the click. */
SRG.consumeClick = function () {
  if (!SRG.input.clicked) return;
  SRG.input.clicked = false;
  var mx = SRG.input.mouseX, my = SRG.input.mouseY;
  for (var i = 0; i < SRG.input.buttons.length; i++) {
    var b = SRG.input.buttons[i];
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      b.action();
      return;
    }
  }
};

SRG.resetButtons = function () {
  SRG.input.buttons.length = 0;
};
