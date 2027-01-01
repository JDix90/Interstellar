// Pilots played by the computer. An admin adds and removes them, to fill a
// galaxy with few people in it, or to see what a full one is like. They play by
// the rules everyone does, give the same orders and are told no as often. They
// only play while somebody else does. How they think is the server's business:
// see bots.ts there.

/**
 * settler: builds up a few systems well, befriends peoples and attacks no pilot.
 * explorer: goes far for the best systems and after signals, and attacks no pilot.
 * conqueror: keeps a large fleet and takes systems from others.
 */
export const BOT_KINDS = ['settler', 'explorer', 'conqueror'] as const;
export type BotKind = (typeof BOT_KINDS)[number];
export const isBotKind = (value: unknown): value is BotKind => BOT_KINDS.includes(value as BotKind);

export const BOT_INFO: Record<BotKind, { name: string; text: string }> = {
  settler: { name: 'Settler', text: 'Builds, makes friends, and attacks nobody.' },
  explorer: { name: 'Explorer', text: 'Spreads far, follows signals, and attacks nobody.' },
  conqueror: { name: 'Conqueror', text: 'Keeps a large fleet, and takes systems from others.' },
};

/** The most there can be in a galaxy. */
export const MOST_BOTS = 12;

/** What those are called who are nobody in particular. The names of those who are somebody are in characters.ts. */
export const BOT_NAMES = ['Sable', 'Bracken', 'Orrin', 'Calix', 'Juno', 'Wren', 'Thorne', 'Isolde', 'Kestrel', 'Rook', 'Perrin', 'Lark', 'Dorian', 'Maeve'] as const;

/** They leave a person alone who holds fewer systems than this, or who has only just begun. */
export const BOT_WAR_FROM = 4;
/** Among themselves they let each other grow further first, or whoever has a conqueror for a neighbour would never be anybody. */
export const BOT_PREY_FROM = 6;
export const BOT_WAR_AFTER_MS = 45 * 60_000;
