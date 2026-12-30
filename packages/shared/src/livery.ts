// Liveries: how a pilot has their ships painted. Looks only: nothing here
// changes how a ship flies or fights, and what a ship is for can always be told
// from its shape. The colour that says whose a ship is (its running lights,
// engines and name) belongs to the pilot and is not among these choices.

export interface Livery {
  /** The hull: matte paint. */
  hull: string;
  /** The trim: whatever on the hull is lit. */
  trim: string;
  /** What is painted on the hull, in the trim's colour. */
  mark: string;
  /** What is fixed to the hull. */
  fins: string;
}

export interface Paint {
  id: string;
  name: string;
  color: string;
  /** What earns it, if it is not there for everyone. */
  earned?: string;
}

/** Matte and muted, so that a hull never outshines what is lit on it. */
export const HULL_PAINTS: readonly Paint[] = [
  { id: 'survey', name: 'Survey grey', color: '#bfc7d1' },
  { id: 'void', name: 'Void black', color: '#3a3e49' },
  { id: 'bone', name: 'Bone', color: '#ded6bd' },
  { id: 'oxide', name: 'Oxide', color: '#a1543c' },
  { id: 'teal', name: 'Deep teal', color: '#3c8587' },
  { id: 'indigo', name: 'Indigo', color: '#5557a0' },
  { id: 'ember', name: 'Ember', color: '#b8692c' },
  { id: 'plum', name: 'Plum', color: '#84478a' },
];

export const TRIM_PAINTS: readonly Paint[] = [
  { id: 'amber', name: 'Amber', color: '#f5a624' },
  { id: 'gold', name: 'Gold', color: '#ffd65a' },
  { id: 'teal', name: 'Teal', color: '#26e6d9' },
  { id: 'signal', name: 'Signal', color: '#ff2173' },
  { id: 'ice', name: 'Ice', color: '#9edbff' },
  { id: 'lime', name: 'Lime', color: '#8cff73' },
  { id: 'violet', name: 'Violet', color: '#b380ff' },
  { id: 'white', name: 'White hot', color: '#fff7e6' },
  { id: 'tideglass', name: 'Tideglass', color: '#8ff5ff', earned: 'Hold a system against the Tide' },
  { id: 'lamplight', name: 'Lamplight', color: '#ffe6b0', earned: 'Learn the whole story of all five relics' },
  { id: 'storyteller', name: 'Storyteller', color: '#ff9ee0', earned: 'Publish part of a season’s story, and see that season out' },
  { id: 'ashlight', name: 'Ashlight', color: '#ff7f5c', earned: 'Back breaking the Heart when a season ends' },
  { id: 'keeper', name: 'Keeper’s green', color: '#4dffb0', earned: 'Back harnessing the Heart when a season ends' },
  { id: 'stillwater', name: 'Stillwater', color: '#7da2ff', earned: 'Back leaving the Heart be when a season ends' },
];

/** The trim that is there for anyone with Renown, and kept from one season to the next. The other earned ones are given out as a season ends. */
export const TIDE_TRIM = 'tideglass';

export const MARKS = [
  { id: 'plain', name: 'Plain' },
  { id: 'stripe', name: 'Stripe' },
  { id: 'twin', name: 'Twin stripes' },
  { id: 'bands', name: 'Bands' },
  { id: 'tips', name: 'Tips' },
  { id: 'checks', name: 'Checks' },
] as const;

export const FINS = [
  { id: 'none', name: 'None' },
  { id: 'twin', name: 'Twin tail' },
  { id: 'crest', name: 'Crest' },
  { id: 'blades', name: 'Blades' },
] as const;

export const DEFAULT_LIVERY: Readonly<Livery> = { hull: 'survey', trim: 'amber', mark: 'plain', fins: 'none' };

const CHOICES: Record<keyof Livery, readonly { id: string }[]> = { hull: HULL_PAINTS, trim: TRIM_PAINTS, mark: MARKS, fins: FINS };

/** Reads a livery from anywhere. Anything missing or unknown is as it comes from the yard. */
export function readLivery(value: unknown): Livery {
  const given = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const livery = { ...DEFAULT_LIVERY };
  for (const part of Object.keys(CHOICES) as (keyof Livery)[]) if (CHOICES[part].some(({ id }) => id === given[part])) livery[part] = given[part] as string;
  return livery;
}

/** Whether a value is a livery with nothing missing or unknown about it. */
export const isLivery = (value: unknown): value is Livery =>
  typeof value === 'object' && value !== null && (Object.keys(CHOICES) as (keyof Livery)[]).every((part) => CHOICES[part].some(({ id }) => id === (value as Record<string, unknown>)[part]));

/** What a player still has to do to wear a livery, or null if they may. */
export function liveryBar(livery: Livery, player: { renown: number; trims?: readonly string[] }): string | null {
  const earned = TRIM_PAINTS.find((paint) => paint.id === livery.trim)?.earned;
  if (!earned || player.trims?.includes(livery.trim)) return null;
  return livery.trim === TIDE_TRIM && player.renown > 0 ? null : earned;
}
