// Fits: what a ship is equipped for. Every ship is built with one, and any
// yard can change it later for a fee. They all cost the same, because each
// gives something up for what it is good at: hull times damage comes out
// about level for the three that are built to fight, so none beats the rest
// one against one by much, and what wins is having the right ones together.
//
// What a fit changes: how a ship flies and fights in the space round a system
// (see field.ts), how far it sees in the outskirts, and how long its journeys
// between systems take. Ships that only meet in passing, in a lane or at a
// blockade, still destroy each other whatever their fits.

/** How something flies: top speed, main engine and thruster power (units per second, per second), and how fast it turns (radians per second). */
export interface Handling {
  speed: number;
  engine: number;
  thrusters: number;
  turn: number;
}

export type Fit = 'cutter' | 'runner' | 'lance' | 'bulwark' | 'tender' | 'rigger' | 'flagship';

export interface FitInfo {
  name: string;
  /** What it is for, in one or two short sentences. */
  text: string;
  hull: number;
  /** Damage dealt each second it has a target in range. */
  damage: number;
  range: number;
  /** Sent at an enemy it is firing at, it holds this far off while that enemy lives. */
  standoff: number;
  handling: Handling;
  /** How far it sees in the outskirts. */
  sensors: number;
  /** How long its journeys between systems take, as a share of a cutter's. */
  travel: number;
}

export const FITS: Record<Fit, FitInfo> = {
  cutter: {
    name: 'Cutter',
    text: 'Good at everything, best at nothing.',
    hull: 100,
    damage: 10,
    range: 24,
    standoff: 16,
    handling: { speed: 14, engine: 7, thrusters: 4, turn: 2.2 },
    sensors: 45,
    travel: 1,
  },
  runner: {
    name: 'Runner',
    text: 'Quick between systems and within them, and sees far in the outskirts. Outruns what it cannot fight.',
    hull: 70,
    damage: 8,
    range: 22,
    standoff: 15,
    handling: { speed: 20, engine: 11, thrusters: 6, turn: 3 },
    sensors: 70,
    travel: 0.7,
  },
  lance: {
    name: 'Lance',
    text: 'Hits hardest, from furthest off, and breaks easily. Keep something in front of it.',
    hull: 60,
    damage: 15,
    range: 30,
    standoff: 20,
    handling: { speed: 11, engine: 5, thrusters: 3.5, turn: 1.7 },
    sensors: 45,
    travel: 1,
  },
  bulwark: {
    name: 'Bulwark',
    text: 'Twice the hull, and draws the fire of up to two enemies in range. Slow, with light guns.',
    hull: 200,
    damage: 5,
    range: 22,
    standoff: 12,
    handling: { speed: 10, engine: 4.5, thrusters: 3.5, turn: 1.6 },
    sensors: 45,
    travel: 1.25,
  },
  tender: {
    name: 'Tender',
    text: 'Mends the ship beside it that needs it most, at half the pace under fire, and gets twice as much from a derelict. Barely armed.',
    hull: 80,
    damage: 4,
    range: 21,
    standoff: 18,
    handling: { speed: 13, engine: 6.5, thrusters: 4, turn: 2 },
    sensors: 45,
    travel: 1,
  },
  rigger: {
    name: 'Rigger',
    text: 'Builds on worlds where nobody lives. Unarmed, flies there by itself, and takes no room in your fleet.',
    hull: 120,
    damage: 0,
    range: 0,
    standoff: 0,
    handling: { speed: 12, engine: 6, thrusters: 4, turn: 2 },
    sensors: 45,
    travel: 1,
  },
  flagship: {
    name: 'Flagship',
    text: 'Worth a small fleet, and slow. Mends the ship beside it that needs it most, and does twice the damage to whatever stands still.',
    hull: 480,
    damage: 26,
    range: 32,
    standoff: 22,
    handling: { speed: 8, engine: 3.2, thrusters: 2.8, turn: 1 },
    sensors: 60,
    travel: 1.5,
  },
};

/** What a ship can be built or refitted as at any yard. A flagship takes a great yard, and is never anything else: see greatworks.ts. Nor is a Rigger, which no pilot flies: see riggers.ts. */
export const FIT_IDS = (Object.keys(FITS) as Fit[]).filter((fit) => fit !== 'flagship' && fit !== 'rigger');
/** How many ships one counts for, towards the most a pilot can have and what their fleet costs to keep. */
export const FLAGSHIP_WORTH = 4;
export const shipsWorth = (fits: readonly { fit: Fit }[]): number => fits.reduce((sum, { fit }) => sum + (fit === 'flagship' ? FLAGSHIP_WORTH : fit === 'rigger' ? 0 : 1), 0);
/** How much harder one hits batteries, fortresses, dens, depots and great works. */
export const SIEGE_DAMAGE = 2;
/** Whether a ship mends others beside it. */
export const mends = (fit: string): boolean => fit === 'tender' || fit === 'flagship';
export const isFit = (value: unknown): value is Fit => typeof value === 'string' && Object.hasOwn(FITS, value);

/** What changing a ship's fit costs. */
export const REFIT_COST = 25;
/** Hull a tender mends each second on one other ship, or on one that has just been hit, and how near that must be. It does nothing for itself beyond what every ship does. */
export const TENDER_RATE = 6;
export const TENDER_UNDER_FIRE = 3;
export const TENDER_RANGE = 24;
/** How many enemies a bulwark draws the fire of at once. The rest go for whatever is nearest. */
export const SCREENS = 2;
/** How many times over a derelict pays if a tender is among the ships stripping it. */
export const TENDER_SALVAGE = 2;
