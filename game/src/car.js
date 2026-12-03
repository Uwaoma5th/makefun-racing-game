// One car: where it is, how fast it is going, and how it answers the wheel.
// The player and the rivals share this step; only who holds the wheel differs.
import { PHYSICS, TRACK } from './config.js';
import { locate, pointAt, curvatureAt, TRACK_LENGTH } from './track.js';

export function makeCar(spec, index) {
  return {
    name: spec.name,
    color: spec.color,
    dark: spec.dark,
    shape: spec.shape,
    index,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    steer: 0,
    s: 0,
    lateral: 0,
    trackIndex: 0,
    offTrack: false,
    finished: false,
    finishTime: 0,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    checkpoints: 0,
    totalProgress: 0,
    speedKmh: 0,
  };
}

/** Put a car on the grid behind the start line, staggered by its index. */
export function placeOnGrid(car, gridSlot) {
  const back = 30 + Math.floor(gridSlot / 2) * 52;
  const side = gridSlot % 2 === 0 ? -22 : 22;
  const spot = pointAt(-back);
  const nx = -Math.sin(spot.angle);
  const ny = Math.cos(spot.angle);
  car.x = spot.x + nx * side;
  car.y = spot.y + ny * side;
  car.angle = spot.angle;
  car.speed = 0;
  car.s = TRACK_LENGTH - back;
  car.lateral = side;
  car.trackIndex = spot.index;
}

/**
 * One physics step. `drive` is { throttle: -1..1, steer: -1..1 }.
 * The car accelerates along its nose, steers harder the faster it goes (up
 * to a point), bleeds speed to drag, and crawls when it leaves the asphalt.
 */
export function stepCar(car, drive, dt) {
  const p = PHYSICS;
  const loc = locate(car.x, car.y, car.trackIndex);
  car.trackIndex = loc.index;
  car.s = loc.s;
  car.lateral = loc.lateral;
  car.offTrack = Math.abs(loc.lateral) > TRACK.halfWidth;

  let accel = 0;
  if (drive.throttle > 0) accel = p.accel * drive.throttle;
  else if (drive.throttle < 0) {
    accel = car.speed > 5 ? -p.brake : p.reverseAccel * drive.throttle;
  }
  const top = car.offTrack ? p.offTrackMax : p.maxSpeed;
  car.speed += accel * dt;
  car.speed -= car.speed * (car.offTrack ? p.grassDrag : p.drag) * dt;
  if (car.speed > top) car.speed = top;
  if (car.speed < -p.maxReverse) car.speed = -p.maxReverse;
  if (Math.abs(car.speed) < 2 && drive.throttle === 0) car.speed = 0;

  // Steering bites with speed, then washes out so the car stays drivable.
  const steerAuthority = Math.min(1, Math.abs(car.speed) / 140);
  const turn = drive.steer * p.steerRate * steerAuthority * (car.speed >= 0 ? 1 : -1);
  car.angle += turn * dt * Math.min(1, Math.abs(car.speed) / 60 + 0.25);

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // The wall is soft: past the verge the car is shoved back and scrubbed.
  const after = locate(car.x, car.y, car.trackIndex);
  const limit = TRACK.halfWidth + 26;
  if (Math.abs(after.lateral) > limit) {
    const spot = pointAt(after.s);
    const nx = -Math.sin(spot.angle);
    const ny = Math.cos(spot.angle);
    const push = Math.sign(after.lateral) * limit;
    car.x = spot.x + nx * push;
    car.y = spot.y + ny * push;
    car.speed *= 0.55;
    car.trackIndex = after.index;
  }
  car.speedKmh = Math.round(Math.abs(car.speed) * 0.55);
}

/**
 * Rival driving: aim at a point ahead on the centreline, offset to its own
 * lane, and lift for corners. Returns { throttle, steer } like a player.
 */
export function aiDrive(car, skill, leaderS, dt) {
  const look = 70 + Math.abs(car.speed) * 0.35;
  const ahead = pointAt(car.s + look);
  // Off the road, the only job is getting back on it: aim at the middle.
  const lane = car.offTrack ? 0 : (car.lane ?? 0);
  const nx = -Math.sin(ahead.angle);
  const ny = Math.cos(ahead.angle);
  const tx = ahead.x + nx * lane;
  const ty = ahead.y + ny * lane;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Corners ahead set the target speed; brake early for the worst bend
  // coming, so the field stays close instead of one car running wide.
  const bend = Math.max(
    Math.abs(curvatureAt(car.s + 60)),
    Math.abs(curvatureAt(car.s + 130)),
    Math.abs(curvatureAt(car.s + 200)),
  );
  let target = PHYSICS.maxSpeed * skill;
  if (bend > 0.012) target = PHYSICS.maxSpeed * 0.45 * skill;
  else if (bend > 0.006) target = PHYSICS.maxSpeed * 0.68 * skill;
  if (car.offTrack) target = Math.min(target, PHYSICS.offTrackMax + 40);
  const gap = leaderS - car.s;
  if (gap > 260) target *= 1 + Math.min(0.07, gap / 6000);
  if (gap < -260) target *= 0.97;
  const throttle = car.speed < target ? 1 : 0.25;
  return { throttle, steer };
}

/** The same wheel for a staged scene: the player car drives itself. */
export function autopilotDrive(car, leaderS) {
  return aiDrive(car, 0.98, leaderS, 1 / 60);
}
