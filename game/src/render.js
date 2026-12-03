// Everything the player sees: the track, the cars, the HUD and the screens.
// The camera follows the player's car; the interface stays off the road.
import { CANVAS, TRACK, CARS } from './config.js';
import { CENTRELINE, TRACK_LENGTH, pointAt, curvatureAt } from './track.js';
import { PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED, positions, playerPosition } from './race.js';
import { makeButton } from './input.js';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtTime(t) {
  if (!t || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/** The grass: a dark green field with a scatter of lighter tufts. */
function drawGrass(ctx, cam, seedDots) {
  ctx.fillStyle = '#2c5a2e';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = '#356b35';
  for (const dot of seedDots) {
    const sx = (dot[0] - cam.x) * cam.z + CANVAS.width / 2;
    const sy = (dot[1] - cam.y) * cam.z + CANVAS.height / 2;
    if (sx < -10 || sx > CANVAS.width + 10 || sy < -10 || sy > CANVAS.height + 10) continue;
    ctx.fillRect(sx, sy, 3 * cam.z, 3 * cam.z);
  }
}

/** The road: asphalt, edge lines, red-white kerbs on the bends, start line. */
function drawTrack(ctx, cam) {
  const z = cam.z;
  const toScreen = (x, y) => [(x - cam.x) * z + CANVAS.width / 2, (y - cam.y) * z + CANVAS.height / 2];
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Verge: a darker shoulder under the asphalt.
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = (TRACK.halfWidth * 2 + 14) * z;
  ctx.beginPath();
  for (let i = 0; i <= CENTRELINE.length; i += 1) {
    const p = CENTRELINE[i % CENTRELINE.length];
    const [sx, sy] = toScreen(p[0], p[1]);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.stroke();

  // Asphalt.
  ctx.strokeStyle = '#4a4a52';
  ctx.lineWidth = TRACK.halfWidth * 2 * z;
  ctx.stroke();

  // Centre dashes.
  ctx.strokeStyle = '#d8d8d8';
  ctx.lineWidth = 2 * z;
  ctx.setLineDash([18 * z, 26 * z]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Kerbs on the bends: red and white blocks along the outer edge.
  const step = 26;
  for (let s = 0; s < TRACK_LENGTH; s += step) {
    const bend = curvatureAt(s);
    if (Math.abs(bend) < 0.008) continue;
    const spot = pointAt(s);
    const side = bend > 0 ? 1 : -1;
    const nx = -Math.sin(spot.angle) * side;
    const ny = Math.cos(spot.angle) * side;
    const cx = spot.x + nx * (TRACK.halfWidth + 4);
    const cy = spot.y + ny * (TRACK.halfWidth + 4);
    const [sx, sy] = toScreen(cx, cy);
    ctx.fillStyle = Math.floor(s / step) % 2 === 0 ? '#d23b2e' : '#f2f2f2';
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(spot.angle);
    ctx.fillRect(-13 * z, -7 * z, 26 * z, 14 * z);
    ctx.restore();
  }

  // Start / finish: a checkered band across the road at s = 0.
  const start = pointAt(0);
  const nx = -Math.sin(start.angle);
  const ny = Math.cos(start.angle);
  for (let row = -2; row < 2; row += 1) {
    for (let col = -TRACK.halfWidth; col < TRACK.halfWidth; col += 12) {
      const px = start.x + Math.cos(start.angle) * row * 6 + nx * (col + 6);
      const py = start.y + Math.sin(start.angle) * row * 6 + ny * (col + 6);
      const [sx, sy] = toScreen(px, py);
      ctx.fillStyle = (row + Math.floor(col / 12)) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(sx - 6 * z, sy - 6 * z, 12 * z, 12 * z);
    }
  }
}

/** One car: a body by silhouette, a roof, a windshield and its number. */
function drawCar(ctx, cam, car) {
  const z = cam.z;
  const sx = (car.x - cam.x) * z + CANVAS.width / 2;
  const sy = (car.y - cam.y) * z + CANVAS.height / 2;
  if (sx < -60 || sx > CANVAS.width + 60 || sy < -60 || sy > CANVAS.height + 60) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(car.angle);
  const L = 34 * z;
  const W = 18 * z;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -L / 2 + 3 * z, -W / 2 + 4 * z, L, W, 6 * z);
  ctx.fill();
  // Body: a dart is long-nosed, a wedge is blunt-nosed.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  if (car.shape === 'dart') {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 10 * z, -W / 2);
    ctx.lineTo(-L / 2 + 4 * z, -W / 2);
    ctx.lineTo(-L / 2, 0);
    ctx.lineTo(-L / 2 + 4 * z, W / 2);
    ctx.lineTo(L / 2 - 10 * z, W / 2);
  } else {
    ctx.moveTo(L / 2 - 4 * z, -W / 2);
    ctx.lineTo(L / 2, -W / 2 + 4 * z);
    ctx.lineTo(L / 2, W / 2 - 4 * z);
    ctx.lineTo(L / 2 - 4 * z, W / 2);
    ctx.lineTo(-L / 2, W / 2 - 3 * z);
    ctx.lineTo(-L / 2, -W / 2 + 3 * z);
  }
  ctx.closePath();
  ctx.fill();
  // Roof and windshield.
  ctx.fillStyle = car.dark;
  roundRect(ctx, -6 * z, -W / 2 + 3 * z, 12 * z, W - 6 * z, 3 * z);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  ctx.fillRect(6 * z, -W / 2 + 3 * z, 5 * z, W - 6 * z);
  // Headlights.
  ctx.fillStyle = '#fff8c0';
  ctx.fillRect(L / 2 - 3 * z, -W / 2 + 2 * z, 3 * z, 4 * z);
  ctx.fillRect(L / 2 - 3 * z, W / 2 - 6 * z, 3 * z, 4 * z);
  ctx.restore();
  // Name tag above the car.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const label = car.name;
  ctx.font = `bold ${Math.max(11, 12 * z)}px sans-serif`;
  const tw = ctx.measureText(label).width;
  ctx.fillRect(sx - tw / 2 - 4, sy - 34 * z - 10, tw + 8, 16);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, sx, sy - 34 * z - 2);
}

/** The race HUD: lap, speed, position, times, and a minimap of the ridge. */
function drawHud(ctx, race) {
  const player = race.player;
  const pos = playerPosition(race);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Top-left: lap and position.
  ctx.fillStyle = 'rgba(10,12,16,0.72)';
  roundRect(ctx, 16, 14, 250, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TRACK.laps)}/${TRACK.laps}`, 30, 44);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffd94a' : '#ffffff';
  ctx.fillText(`${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} / 4`, 30, 68);

  // Top-right: speed, big enough to read at a glance.
  ctx.fillStyle = 'rgba(10,12,16,0.72)';
  roundRect(ctx, CANVAS.width - 216, 14, 200, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${player.speedKmh}`, CANVAS.width - 62, 52);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#b8c0cc';
  ctx.fillText('km/h', CANVAS.width - 30, 52);
  ctx.textAlign = 'left';

  // Top-centre: current lap time and best.
  const lapTime = race.phase === PHASE_RACING ? race.time - player.lapStart : 0;
  ctx.fillStyle = 'rgba(10,12,16,0.72)';
  roundRect(ctx, CANVAS.width / 2 - 130, 14, 260, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmtTime(lapTime), CANVAS.width / 2, 42);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#b8c0cc';
  ctx.fillText(`BEST ${fmtTime(player.bestLap)}`, CANVAS.width / 2, 66);
  ctx.textAlign = 'left';

  if (race.lapFlash > 0) {
    ctx.fillStyle = `rgba(255,217,74,${Math.min(1, race.lapFlash)})`;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LAP ' + Math.min(player.lap, TRACK.laps), CANVAS.width / 2, 110);
    ctx.textAlign = 'left';
  }

  // Minimap: the ridge in miniature, dots for the four cars.
  const mw = 190;
  const mh = 130;
  const mx = CANVAS.width - mw - 16;
  const my = CANVAS.height - mh - 16;
  ctx.fillStyle = 'rgba(10,12,16,0.72)';
  roundRect(ctx, mx - 8, my - 8, mw + 16, mh + 16, 10);
  ctx.fill();
  const scale = Math.min(mw / 1650, mh / 1450);
  const cx = mx + mw / 2;
  const cy = my + mh / 2;
  ctx.strokeStyle = '#8a8f98';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i <= CENTRELINE.length; i += 1) {
    const p = CENTRELINE[i % CENTRELINE.length];
    const px = cx + p[0] * scale;
    const py = cy + p[1] * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(cx + car.x * scale, cy + car.y * scale, car.index === 0 ? 6 : 4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** Countdown lamps over the road: three red, then green. */
function drawCountdown(ctx, race) {
  const cx = CANVAS.width / 2;
  const cy = 150;
  ctx.fillStyle = 'rgba(10,12,16,0.8)';
  roundRect(ctx, cx - 120, cy - 34, 240, 68, 12);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const lit = race.lights > i;
    ctx.fillStyle = lit ? '#ff2e2e' : '#4a2020';
    ctx.beginPath();
    ctx.arc(cx - 70 + i * 70, cy, 22, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (race.phase === PHASE_RACING && race.time - race.goAt < 1) {
    ctx.fillStyle = '#37e05a';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', cx, cy + 110);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, race, buttons) {
  ctx.fillStyle = 'rgba(8,10,14,0.55)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('EMBER RIDGE GP', CANVAS.width / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('3 laps. 4 cars. One ridge. No brakes on the straight.', CANVAS.width / 2, 270);
  ctx.font = '19px sans-serif';
  ctx.fillStyle = '#c8d0dc';
  ctx.fillText('Drive: Arrow keys or WASD  •  Brake: Down / S  •  R: race again', CANVAS.width / 2, 320);
  ctx.fillText('Corners reward braking early. The grass does not forgive.', CANVAS.width / 2, 348);
  // The grid, lined up behind the line.
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#ffffff';
  race.cars.forEach((car, i) => {
    ctx.fillStyle = car.color;
    ctx.fillRect(CANVAS.width / 2 - 190, 400 + i * 34, 22, 22);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.name}`, CANVAS.width / 2 - 158, 417 + i * 34);
    ctx.textAlign = 'center';
  });
  const button = buttons.start;
  ctx.fillStyle = '#e8442e';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(button.label, CANVAS.width / 2, button.y + 38);
  ctx.textAlign = 'left';
}

function drawResults(ctx, race, buttons) {
  ctx.fillStyle = 'rgba(8,10,14,0.72)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('RACE OVER', CANVAS.width / 2, 150);
  const winner = race.results[0];
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`${winner.name} takes the ridge in ${fmtTime(winner.total)}`, CANVAS.width / 2, 196);
  const rows = race.results;
  const x0 = CANVAS.width / 2 - 320;
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'left';
  rows.forEach((row, i) => {
    const y = 260 + i * 46;
    ctx.fillStyle = row.name === 'YOU' ? 'rgba(232,68,46,0.35)' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, x0, y - 28, 640, 38, 8);
    ctx.fill();
    ctx.fillStyle = row.color;
    ctx.fillRect(x0 + 14, y - 20, 20, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${row.place}.  ${row.name}`, x0 + 48, y);
    ctx.fillText(fmtTime(row.total), x0 + 300, y);
    ctx.fillStyle = '#b8c0cc';
    ctx.font = '17px sans-serif';
    ctx.fillText(`best ${fmtTime(row.best)}`, x0 + 470, y);
    ctx.font = 'bold 21px sans-serif';
  });
  ctx.textAlign = 'center';
  const button = buttons.again;
  ctx.fillStyle = '#e8442e';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(button.label, CANVAS.width / 2, button.y + 38);
  ctx.textAlign = 'left';
}

export function makeRenderer(canvas, dots) {
  const ctx = canvas.getContext('2d');
  const buttons = {
    start: makeButton(CANVAS.width / 2 - 130, 560, 260, 56, 'START RACE'),
    again: makeButton(CANVAS.width / 2 - 130, 500, 260, 56, 'RACE AGAIN'),
  };
  return {
    buttons,
    draw(race) {
      const player = race.player;
      const cam = { x: player.x, y: player.y, z: 0.85 };
      drawGrass(ctx, cam, dots);
      drawTrack(ctx, cam);
      // Rivals first, the player on top.
      const ordered = [...race.cars].sort((a, b) => (a.index === 0 ? 1 : 0) - (b.index === 0 ? 1 : 0));
      for (const car of ordered) drawCar(ctx, cam, car);
      if (race.phase === PHASE_COUNTDOWN) drawCountdown(ctx, race);
      if (race.phase === PHASE_RACING) drawHud(ctx, race);
      if (race.phase === PHASE_TITLE) drawTitle(ctx, race, buttons);
      if (race.phase === PHASE_FINISHED) drawResults(ctx, race, buttons);
    },
  };
}

export { fmtTime, positions };
