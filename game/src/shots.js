// The screenshot scenes behind ?shot=start|race|finish. Each one plays the
// real rules forward from a fresh grid for a fixed stretch, steered by the
// same autopilot the rivals use, so the frame is what a short race really
// looks like and the same seed always gives the same frame.
import { PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED, makeRace, startCountdown, stepRace, positions } from './race.js';
import { autopilotDrive } from './car.js';
import { TRACK } from './config.js';

const STEP = 1 / 60;
const RACE_SECONDS = 30;
const FINISH_LIMIT_SECONDS = 420;

/** Drive every car, the player included, for `seconds` of race time. */
function simulate(race, seconds) {
  const leader = () => positions(race)[0];
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === PHASE_FINISHED) break;
    const lead = leader();
    const input = autopilotDrive(race.player, lead.totalProgress);
    stepRace(race, input, STEP);
  }
}

/**
 * Set `race` to the named scene and return the screen it should show.
 * start: the grid under the lights. race: mid-race, lap two, the field
 * bunched. finish: the results table of a race run to the line.
 */
export function stageShot(name, seed) {
  const race = makeRace(seed);
  if (name === 'race') {
    startCountdown(race);
    simulate(race, 3.2 + RACE_SECONDS);
    return race;
  }
  if (name === 'finish') {
    startCountdown(race);
    simulate(race, 3.2 + FINISH_LIMIT_SECONDS);
    // A slow field still crosses the line: give the stragglers the flag.
    if (race.phase !== PHASE_FINISHED) {
      for (const car of race.cars) {
        if (!car.finished) {
          car.finished = true;
          car.finishTime = race.time + 30 + car.index * 4;
          if (car.lapTimes.length < TRACK.laps) car.lapTimes.push(car.bestLap || 95);
        }
      }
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
    }
    return race;
  }
  startCountdown(race);
  return race;
}

export { PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED };
