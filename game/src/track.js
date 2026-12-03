// The track: a closed Catmull-Rom loop through the control points, resampled
// into a dense centreline with a distance table, so any car can ask where it
// is on the lap, how far along it is, and which way the road bends next.
import { TRACK_POINTS, TRACK } from './config.js';

/** One Catmull-Rom step between p1 and p2, eased by p0 and p3. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the dense centreline: points every few world units, with tangents. */
function buildCentreline() {
  const raw = [];
  const n = TRACK_POINTS.length;
  const per = 24;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let k = 0; k < per; k += 1) raw.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  // Resample to even spacing so distance along the track is honest.
  const spaced = [raw[0]];
  let carry = 0;
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    let seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (seg + carry >= 8) {
      const need = 8 - carry;
      const t = need / seg;
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      spaced.push(p);
      seg -= need;
      carry = 0;
      raw[i - 1] = p;
    }
    carry += seg;
  }
  const points = spaced;
  const count = points.length;
  const dist = new Float64Array(count + 1);
  for (let i = 1; i <= count; i += 1) {
    const a = points[i - 1];
    const b = points[i % count];
    dist[i] = dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return { points, count, dist, length: dist[count] };
}

const line = buildCentreline();

/** Distance from `s` along the track to the point `ahead` further on. */
export function pointAt(s) {
  const wrapped = ((s % line.length) + line.length) % line.length;
  let lo = 0;
  let hi = line.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (line.dist[mid + 1] < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const i = lo % line.count;
  const j = (i + 1) % line.count;
  const span = line.dist[i + 1] - line.dist[i] || 1;
  const t = (wrapped - line.dist[i]) / span;
  const a = line.points[i];
  const b = line.points[j];
  const x = a[0] + (b[0] - a[0]) * t;
  const y = a[1] + (b[1] - a[1]) * t;
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return { x, y, angle, index: i };
}

/** Signed curvature at distance `s`: positive bends left, negative right. */
export function curvatureAt(s) {
  const a = pointAt(s - 30);
  const b = pointAt(s + 30);
  let turn = b.angle - a.angle;
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  return turn / 60;
}

/**
 * Where a car is against the centreline: the nearest point's distance along
 * the lap, how far off the middle it sits, and how far from the road it is.
 * Searches near the last known index so it stays cheap and never jumps.
 */
export function locate(x, y, hint) {
  const count = line.count;
  let best = hint ?? 0;
  let bestD = Infinity;
  for (let k = -40; k <= 40; k += 1) {
    const i = (best + k + count) % count;
    const p = line.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // Widen the search only if the car is far from the road (a spin, a cut).
  if (bestD > TRACK.halfWidth * TRACK.halfWidth * 4) {
    for (let i = 0; i < count; i += 4) {
      const p = line.points[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  const a = line.points[best];
  const b = line.points[(best + 1) % count];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (len * len)));
  const s = line.dist[best] + t * (line.dist[best + 1] - line.dist[best]);
  const nx = -dy / len;
  const ny = dx / len;
  const lateral = (x - (a[0] + dx * t)) * nx + (y - (a[1] + dy * t)) * ny;
  return { s, lateral, index: best, distance: Math.sqrt(bestD) };
}

export const TRACK_LENGTH = line.length;
export const CENTRELINE = line.points;
export const CENTRELINE_DIST = line.dist;
