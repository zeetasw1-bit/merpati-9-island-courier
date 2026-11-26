// MERPATI-9 Island Courier — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Distances are metres,
// speeds are knots, altitude is metres above the sea.

export const FIELD = { width: 1280, height: 720, seaY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many metres one screen pixel stands for at the plane's altitude band. */
export const SCALE = 1.6;

export const PLANE = {
  /** Knots. Below STALL_SPEED the wing stops lifting and the nose drops. */
  minSpeed: 38,
  cruiseSpeed: 78,
  maxSpeed: 138,
  stallSpeed: 46,
  /** Knots per second gained or lost at full throttle change. */
  throttleAccel: 26,
  drag: 3.2,
  /** Pitch authority in degrees per second at full stick. */
  pitchRate: 46,
  maxPitchUp: 24,
  maxPitchDown: -18,
  /** Lift in m/s^2 at cruise, scaled by (speed/cruise)^2. */
  liftAtCruise: 11.5,
  gravity: 9.8,
  /** Fuel burn per second at full throttle and at idle. */
  fuelBurnFull: 0.85,
  fuelBurnIdle: 0.3,
  fuelTank: 100,
  /** Fuel a ring gives back, and fuel on a clean landing. */
  ringFuel: 9,
  landingFuel: 100,
};

export const LIVES = 3;

export const RING = {
  radius: 30,
  points: 100,
  /** Seconds of bonus time credit per ring, shown as a score bonus. */
  timeBonus: 25,
};

/** One mission: a name, how many rings to fly, how many runways to land on, wind. */
export const MISSIONS = [
  { name: 'Ring Run', rings: 8, landings: 0, wind: 0, rain: false, brief: 'Fly every ring over the islands.' },
  { name: 'Island Hop', rings: 5, landings: 2, wind: 4, rain: false, brief: 'Land on two island strips, then fly the rings.' },
  { name: 'Storm Courier', rings: 8, landings: 1, wind: 11, rain: true, brief: 'Deliver the parcel through the storm. Mind the gusts.' },
];

/** Islands: the terrain generator lays these down in order, then repeats the pattern. */
export const TERRAIN = {
  islandGapMin: 260,
  islandGapMax: 420,
  islandWidthMin: 320,
  islandWidthMax: 640,
  hillHeightMin: 46,
  hillHeightMax: 130,
  runwayLength: 210,
  treeEveryMin: 46,
  treeEveryMax: 110,
};

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6f7',
  skyLow: '#ffe9b8',
  sun: '#ffd66b',
  sea: '#1d7fb8',
  seaDeep: '#0f5b8a',
  sand: '#ecd9a0',
  grass: '#5da85c',
  grassDark: '#478a46',
  hill: '#3f7a44',
  rock: '#8a7f72',
  runway: '#3a3f47',
  runwayLine: '#f5f0dc',
  plane: '#ff5a3c',
  planeDark: '#c23a24',
  ring: '#ffd23e',
  ringGlow: '#ff9d00',
  cloud: '#ffffff',
  panel: '#101820',
  panelEdge: '#2c3a46',
  text: '#f4f7f9',
  muted: '#b9c6cf',
  fuel: '#7ee787',
  fuelLow: '#ff6b5e',
  warn: '#ffb454',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'merpati-9.best';
