// The race itself: the grid, the countdown, laps, timing and the finish.
// One race is 3 laps of Ember Ridge, four cars, the player against three
// rivals who stay in the fight until the line.
import { CARS, TRACK, COUNTDOWN_STEP, GO_HOLD } from './config.js';
import { makeCar, placeOnGrid, stepCar, aiDrive } from './car.js';
import { TRACK_LENGTH } from './track.js';
import { makeRandom, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

const CHECKPOINTS = [0.25, 0.5, 0.75];

export function makeRace(seed) {
  const random = makeRandom(seed);
  const cars = CARS.map((spec, i) => {
    const car = makeCar(spec, i);
    car.lane = [-16, 16, -30, 30][i];
    return car;
  });
  // Grid order is shuffled by seed; the player starts at the back of it.
  const order = [1, 2, 3, 0].sort(() => random() - 0.5);
  order.forEach((carIndex, slot) => placeOnGrid(cars[carIndex], slot));
  return {
    seed,
    cars,
    player: cars[0],
    phase: PHASE_TITLE,
    time: 0,
    countdown: 0,
    lights: 0,
    goAt: 0,
    results: null,
    message: '',
    bestLapEver: 0,
    lapFlash: 0,
  };
}

/** Back to the grid with the same seed: a rematch, not a new race. */
export function resetRace(race) {
  const fresh = makeRace(race.seed);
  Object.assign(race, fresh);
}

export function startCountdown(race) {
  race.phase = PHASE_COUNTDOWN;
  race.countdown = 0;
  race.lights = 0;
  race.message = '';
}

/** The lap a car is on from its distance along the lap and checkpoints. */
function advanceLap(car, race) {
  const frac = car.s / TRACK_LENGTH;
  const next = CHECKPOINTS[car.checkpoints];
  if (next !== undefined && frac >= next - 0.02 && frac < next + 0.25) {
    car.checkpoints += 1;
  }
  // The line is crossed when s wraps from the end of the lap to the start.
  const wrapped = car.prevS !== undefined && car.prevS > TRACK_LENGTH * 0.9 && car.s < TRACK_LENGTH * 0.1;
  car.prevS = car.s;
  if (wrapped && car.checkpoints >= CHECKPOINTS.length) {
    const lapTime = race.time - car.lapStart;
    car.lapTimes.push(lapTime);
    if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.checkpoints = 0;
    car.lapStart = race.time;
    if (car.index === 0) race.lapFlash = 1.2;
    if (car.lap > TRACK.laps && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
    }
  }
  car.totalProgress = (car.lap - 1) * TRACK_LENGTH + car.s;
}

/** Running order, best first, by total progress down the road. */
export function positions(race) {
  return [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
}

export function playerPosition(race) {
  return positions(race).indexOf(race.player) + 1;
}

/**
 * One tick of the race. `input` is the player's { throttle, steer }.
 * During the countdown the cars hold; once green, everyone drives.
 */
export function stepRace(race, input, dt) {
  race.time += dt;
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown += dt;
    race.lights = Math.min(3, Math.floor(race.countdown / COUNTDOWN_STEP) + 1);
    if (race.countdown >= COUNTDOWN_STEP * 3 + GO_HOLD) {
      race.phase = PHASE_RACING;
      for (const car of race.cars) car.lapStart = race.time;
      race.goAt = race.time;
    }
    return;
  }
  if (race.phase !== PHASE_RACING) return;

  const leader = positions(race)[0];
  for (const car of race.cars) {
    if (car.finished) continue;
    const drive = car.index === 0 ? input : aiDrive(car, [0.97, 0.94, 1.0][car.index - 1], leader.totalProgress, dt);
    stepCar(car, drive, dt);
    advanceLap(car, race);
  }
  race.lapFlash = Math.max(0, race.lapFlash - dt);

  if (race.cars.every((car) => car.finished)) {
    race.phase = PHASE_FINISHED;
    const order = positions(race);
    race.results = order.map((car, i) => ({
      place: i + 1,
      name: car.name,
      color: car.color,
      total: car.finishTime - race.goAt,
      best: car.bestLap,
      laps: car.lapTimes,
    }));
    const best = Math.min(...race.cars.map((car) => car.bestLap || Infinity));
    if (best < Infinity) race.bestLapEver = best;
  }
}

/** A fresh race with a new shuffled grid, for the title screen's demo lap. */
export function demoRace(seed) {
  const race = makeRace(seed);
  race.phase = PHASE_RACING;
  race.goAt = 0;
  for (const car of race.cars) car.lapStart = 0;
  return race;
}

export { range };
