// Sky Courier · 云霄信使 — every tuning number and colour in one place.
// The world is metres: x east, z north (forward), y altitude above the valley floor.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60; // fixed simulation step, seconds

export const PLANE = {
  minSpeed: 38, // m/s, below this the wing stops flying
  maxSpeed: 138, // m/s at full throttle, level flight
  climbRate: 0.62, // max pitch, radians
  rollRate: 1.9, // radians per second toward the banked angle
  maxRoll: 0.95, // radians of bank
  turnRate: 0.62, // radians per second at full bank and cruise speed
  fuelBurnIdle: 0.1, // fuel points per second at closed throttle
  fuelBurnFull: 0.32, // fuel points per second at full throttle
  fuelStart: 100,
  stallSpeed: 52, // below this the nose drops on its own
};

export const RUNWAY = {
  x: 160, // centre line, metres east
  z0: 8800, // threshold (south end)
  z1: 9400, // far end
  halfWidth: 15,
};

/** The home strip the courier takes off from, at the south end of the valley. */
export const HOME_RUNWAY = {
  x: -900,
  z0: 100,
  z1: 700,
  halfWidth: 15,
};

export const WORLD = {
  riverWidth: 26,
  roadX: -420,
  town: { x0: -720, x1: -260, z0: 2400, z1: 3150 },
  mountainX: 1500, // ground starts rising beyond this |x|
  mountainHeight: 520,
  worldEndZ: 10000,
};

// Missions: each has a name, a short brief, and the rings that must be flown.
// Ring = { x, y, z, r } in world metres; the last mission has no rings — land.
export const MISSIONS = [
  {
    id: 'river',
    name: '河谷信环',
    nameEn: 'River Valley Rings',
    brief: '沿河谷飞过 6 个信环，把第一批信件送往上游小镇。',
    briefEn: 'Fly the river valley and thread 6 courier rings.',
    parSeconds: 75,
    rings: [
      { x: 740, y: 210, z: 1200, r: 24 },
      { x: 720, y: 240, z: 1700, r: 24 },
      { x: 700, y: 200, z: 2200, r: 24 },
      { x: 710, y: 250, z: 2700, r: 24 },
      { x: 750, y: 220, z: 3200, r: 24 },
      { x: 810, y: 260, z: 3700, r: 24 },
    ],
  },
  {
    id: 'pass',
    name: '山口回环',
    nameEn: 'Mountain Pass Slalom',
    brief: '穿过山口回环：左右迂回 6 个信环，别撞上两侧的山。',
    briefEn: 'Slalom 6 rings through the mountain pass.',
    parSeconds: 85,
    rings: [
      { x: -320, y: 260, z: 4600, r: 24 },
      { x: 340, y: 300, z: 5100, r: 24 },
      { x: -360, y: 240, z: 5600, r: 24 },
      { x: 380, y: 320, z: 6100, r: 24 },
      { x: -300, y: 280, z: 6600, r: 24 },
      { x: 200, y: 300, z: 7100, r: 24 },
    ],
  },
  {
    id: 'landing',
    name: '岛屿降落',
    nameEn: 'Island Runway Landing',
    brief: '最后一程：对准岛屿跑道，平稳落地，把信件交到收件人手里。',
    briefEn: 'Final leg: line up and land gently on the island runway.',
    parSeconds: 90,
    rings: [],
  },
];

export const SCORE = {
  ring: 100,
  landingBase: 150,
  landingQualityMax: 150, // smooth + centred + slow = full bonus
  timeBonusPerSecond: 2, // per second under par, per mission
};

export const COLORS = {
  skyTop: '#2f6fd0',
  skyMid: '#7db4e8',
  skyLow: '#cfe8f7',
  sun: '#fff3c4',
  cloud: 'rgba(255,255,255,0.92)',
  fieldA: '#5da244',
  fieldB: '#6fb04e',
  fieldC: '#4c8f3a',
  fieldD: '#8aa84f',
  fieldE: '#3f7d33',
  river: '#3f8fd2',
  riverDeep: '#2f6fb0',
  road: '#6b6f75',
  townRoof: '#b0703f',
  townWall: '#d8c9a8',
  rock: '#8a7f74',
  rockFar: '#7d7468',
  snow: '#f2f6fa',
  runway: '#4a4d52',
  runwayMark: '#f5f5e8',
  ringNext: '#ffd23e',
  ringDone: '#58d68d',
  ringTodo: '#39c5e8',
  planeBody: '#e8eef2',
  planeAccent: '#e4572e',
  planeDark: '#2e3a46',
  hudPanel: 'rgba(10, 24, 40, 0.62)',
  hudText: '#eaf6ff',
  hudAmber: '#ffcf3f',
  hudRed: '#ff5a4e',
  hudGreen: '#58d68d',
};
