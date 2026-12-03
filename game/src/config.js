// NEON SUNSET GP — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pseudo-3D road geometry. */
export const ROAD = {
  segmentLength: 200,
  rumbleLength: 3,
  lanes: 3,
  roadWidth: 2100,
  cameraHeight: 1050,
  /** 1 / tan(fov / 2): the wider the view, the smaller this number. */
  cameraDepth: 0.84,
  /** How many segments ahead the renderer draws. */
  drawDistance: 170,
  playerZ: 0, // filled in at boot: cameraHeight * cameraDepth
};
ROAD.playerZ = ROAD.cameraHeight * ROAD.cameraDepth;

/** The race itself. */
export const RACE = {
  laps: 3,
  totalCars: 8, // the player plus 7 rivals
  /** Units per second at full throttle on a straight. */
  maxSpeed: 12000,
  /** Off the road the car can only crawl this fast. */
  offRoadMax: 6000,
  /** How hard a curve throws the car outward. */
  centrifugal: 0.18,
  /** Steering rate, in road-half-widths per second at full speed. */
  steerRate: 2.4,
  /** Drift (hold Space while steering) trims speed this much while charging. */
  driftSpeedTrim: 0.95,
  /** Steering is this much sharper while drifting. */
  driftSteer: 1.7,
  /** Drift charge per second; stage borders sit at 1, 2 and 3. */
  driftChargeRate: 2.0,
  /** Nitro seconds per drift stage on release: stage * this. */
  nitroPerStage: 0.9,
  /** Top speed multiplier while nitro burns. */
  nitroBoost: 1.38,
  /** Speed lost when the car clips a rival. */
  bumpSlow: 0.55,
};

/** Points. */
export const SCORE = {
  overtake: 100,
  driftPerSecond: 25,
  winBonus: 1000,
};

/** Three visual zones along one lap, as fractions of the track. */
export const ZONES = [
  { name: 'city', from: 0.0, to: 0.34 },
  { name: 'tunnel', from: 0.34, to: 0.67 },
  { name: 'seaside', from: 0.67, to: 1.0 },
];

export const PALETTE = {
  backdrop: '#0b0620',
  // Sky bands, top to bottom, per zone.
  sky: {
    city: ['#2b1055', '#7597de', '#ff7e5f', '#feb47b'],
    tunnel: ['#12082e', '#3b1d5e', '#c94b7c', '#ff9a5a'],
    seaside: ['#1a0533', '#7b2d8b', '#ff6b6b', '#ffd166'],
  },
  sun: { city: '#ffd166', tunnel: '#ff9a5a', seaside: '#fff3b0' },
  // Road and ground, alternating light/dark per rumble strip.
  road: {
    city: { light: '#3a3f4d', dark: '#343945', groundLight: '#241a3f', groundDark: '#20173a', rumbleLight: '#ff2e88', rumbleDark: '#f5f0e6', lane: '#ffe66d' },
    tunnel: { light: '#2e2a3a', dark: '#2a2636', groundLight: '#160f26', groundDark: '#130d21', rumbleLight: '#00e5ff', rumbleDark: '#f5f0e6', lane: '#7df9ff' },
    seaside: { light: '#3d3a4a', dark: '#37343f', groundLight: '#1c2a4a', groundDark: '#182441', rumbleLight: '#ff5e3a', rumbleDark: '#f5f0e6', lane: '#ffe66d' },
  },
  fog: { city: 'rgba(43,16,85,', tunnel: 'rgba(18,8,46,', seaside: 'rgba(26,5,51,' },
  hud: {
    panel: 'rgba(10,6,28,0.72)',
    panelEdge: '#ff2e88',
    text: '#f5f0e6',
    muted: '#b9a8d9',
    gold: '#ffd166',
    nitroBlue: '#35c4ff',
    nitroOrange: '#ff9a3c',
    nitroPurple: '#c26bff',
  },
  // Confetti colours for the finish celebration.
  confetti: ['#ff2e88', '#ffd166', '#35c4ff', '#3dff8e', '#c26bff', '#ff6b35'],
};

/** The eight cars on the grid: the player first, then the seven rivals. */
export const CARS = [
  { name: 'REI', color: '#ff2e88', accent: '#ffd166', pace: 1.0, player: true },
  { name: 'VOLT', color: '#35c4ff', accent: '#e8fbff', pace: 0.95 },
  { name: 'MIRA', color: '#ffd166', accent: '#7a4d00', pace: 0.94 },
  { name: 'KAZE', color: '#3dff8e', accent: '#062b16', pace: 0.93 },
  { name: 'NOVA', color: '#c26bff', accent: '#ffffff', pace: 0.92 },
  { name: 'JUNO', color: '#ff6b35', accent: '#fff3e0', pace: 0.91 },
  { name: 'PICO', color: '#f5f0e6', accent: '#ff2e88', pace: 0.9 },
  { name: 'ORCA', color: '#2b2d42', accent: '#35c4ff', pace: 0.89 },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'neon-sunset-gp.best';
