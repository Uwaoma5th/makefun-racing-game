// Ember Ridge GP — the loop: read the wheel, step the race, draw the frame.
// A ?shot=start|race|finish in the URL stages a screenshot scene instead of
// the title screen, and the player car drives itself while it is staged.
import { CANVAS, WORLD } from './config.js';
import { makeRace, resetRace, startCountdown, stepRace, PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED } from './race.js';
import { makeRenderer } from './render.js';
import { makeInput } from './input.js';
import { stageShot } from './shots.js';
import { autopilotDrive } from './car.js';
import { makeRandom, range } from './random.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');

// Any script error surfaces in the title, so a headless run can see it.
window.addEventListener('error', (event) => {
  document.title = `ERR: ${event.message}`;
});

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

// Grass tufts, scattered once from the seed so the field looks the same
// every load.
const dots = (() => {
  const random = makeRandom(20261203);
  const list = [];
  for (let i = 0; i < 900; i += 1) {
    list.push([range(random, WORLD.minX, WORLD.maxX), range(random, WORLD.minY, WORLD.maxY)]);
  }
  return list;
})();

const race = shotName ? stageShot(shotName, seed) : makeRace(seed);
const renderer = makeRenderer(canvas, dots);
const input = makeInput(canvas);
const buttons = renderer.buttons;

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function clickButton(button) {
  if (!input.clicked) return false;
  const hit = button.hit(input.clicked.x, input.clicked.y);
  if (hit) input.clicked = null;
  return hit;
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    if (race.phase === PHASE_TITLE) {
      if (input.pressed.has('Enter') || clickButton(buttons.start)) {
        input.pressed.clear();
        startCountdown(race);
      }
    } else if (race.phase === PHASE_FINISHED) {
      if (input.pressed.has('KeyR') || clickButton(buttons.again)) {
        input.pressed.clear();
        resetRace(race);
        startCountdown(race);
      }
    } else {
      // In a staged shot the player drives itself; otherwise the wheel is yours.
      const drive = shotName
        ? autopilotDrive(race.player, race.cars[0].totalProgress)
        : { throttle: input.throttle, steer: input.steer };
      stepRace(race, drive, STEP);
      if (input.pressed.has('KeyR') && race.phase === PHASE_RACING) {
        input.pressed.clear();
        resetRace(race);
        startCountdown(race);
      }
    }
    input.clicked = null;
  }
  renderer.draw(race);
  if (race.phase === PHASE_RACING) {
    status.textContent = `Lap ${race.player.lap} of 3, ${race.player.speedKmh} kilometres per hour.`;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
