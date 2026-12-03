// Ember Ridge GP — tuning and track shape. One file, every number the game
// plays by, so a track or a car can be retuned without touching the rules.
export const CANVAS = { width: 1280, height: 800 };

// The track is a closed loop through these control points (world units).
// Shape: a long main straight, a fast right kink, a tight hairpin, an
// S-curve through the ridge, then a sweeping left back onto the straight.
export const TRACK_POINTS = [
  [0, -620], [420, -600], [700, -480], [760, -240], [640, -40],
  [720, 220], [560, 420], [260, 470], [40, 340], [-180, 420],
  [-420, 330], [-520, 120], [-680, -40], [-620, -300], [-380, -480],
  [-160, -560],
];
export const TRACK = {
  halfWidth: 46,
  kerbEvery: 3,
  laps: 3,
};

// Cars: the player plus three rivals, each a silhouette and a colour.
export const CARS = [
  { name: 'YOU', color: '#e8442e', dark: '#8f1f12', shape: 'dart' },
  { name: 'NOVA', color: '#2e7de8', dark: '#144a94', shape: 'wedge' },
  { name: 'VESPER', color: '#f2b705', dark: '#8a6a00', shape: 'dart' },
  { name: 'ORIN', color: '#22b573', dark: '#0f6b40', shape: 'wedge' },
];

// Arcade physics, tuned so the car feels quick but corners punish speed.
export const PHYSICS = {
  accel: 300,
  brake: 620,
  reverseAccel: 200,
  maxSpeed: 320,
  maxReverse: 120,
  drag: 0.35,
  grassDrag: 2.4,
  offTrackMax: 130,
  steerRate: 2.6,
  grip: 8.5,
  carLength: 34,
  carWidth: 18,
};

// Rival pace: target speed by the corner ahead, plus a little rubber band.
export const AI = {
  lookAhead: 150,
  cornerSlow: 0.55,
  rubberBand: 0.07,
  skill: [0.97, 0.94, 1.0],
};

// Countdown lights, in seconds between each lamp.
export const COUNTDOWN_STEP = 0.8;
export const GO_HOLD = 0.6;

// World bounds for the grass texture scatter.
export const WORLD = { minX: -900, maxX: 950, minY: -800, maxY: 650 };
