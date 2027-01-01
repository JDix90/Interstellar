import { RESISTANCE_WARNING_MS,
  BASE_FLEET, BATTLE_LOSSES, CHARACTERS, CHARACTER_IDS, DILEMMA_MS, FRAGMENTS, FREE_SHIPS, FREE_SYSTEMS, GIFT_COST, GREAT_CITY, HAVEN_RADIUS, MAX_DEFENCE, MOST_FLEET, PARTS, PART_MS, POPULATIONS, PUBLISH_RENOWN, MOST_CREW, MOST_RIGGERS, RIGGER_CREDITS, RAID_WARNING_MS, PLEA_WARNING_MS, RELICS, RELOCATE_COST,
  SIGNAL_MS, SPARE, STOCKPILE_MS, SYSTEMS_EACH, WATCH_CYCLE_MS, WATCH_WINDOW_MS, hasGreatCity, RESOURCES, inBelt, inTheSun, DUST_SIGHT, type Ending, type FieldUnit, type Ground,
} from '@galaxy/shared';
import { runsLow } from './dangers.ts';
import { formatSpan } from './format.ts';
import type { GameStore } from './store.ts';

// Everything there is to know about the game, a topic at a time. Each is shown
// once as a short card when it first comes up, and can be looked up in full in
// the handbook.

/** What the page is showing, for telling what has come up. */
export interface Sight {
  store: GameStore;
  /** The system selected on the map, and the one in view, or null. */
  selected: string | null;
  inside: string | null;
  /** What there is to hide in and behind there, if this player is in it. */
  ground?: Ground | null;
}

export const GROUPS = ['Getting about', 'Fighting', 'Your empire', 'Other pilots', 'The galaxy'] as const;

export interface Topic {
  id: string;
  group: (typeof GROUPS)[number];
  title: string;
  /** What its card says, in two or three sentences. Without one it is only in the handbook. */
  card?: string;
  /** The same for fingers, where it is about keys. */
  touch?: string;
  /** What the handbook says. `pace` is how much slower than the quick game the server runs, and `after` how the season before this one ended. */
  text: (pace: number, after: Ending | null) => string;
  /** Whether it has come up. */
  met?: (sight: Sight) => boolean;
  /** Whether its card is for the galaxy map or for the view of a system. */
  view?: 'map' | 'system';
  /** Whether it cannot wait its turn. */
  urgent?: boolean;
  /** Whether its card is only about what is going on, and goes with it. */
  passing?: boolean;
  /** The control it is about. */
  spot?: string;
  /** Only in a game with seasons. */
  seasons?: boolean;
}

const mineIn = ({ store, inside }: Sight): boolean => inside !== null && store.myShips.some((ship) => store.isAt(ship, inside));
/** This player's ships in the field in view, out beyond the haven. */
const outThere = ({ store, inside }: Sight): FieldUnit[] =>
  store.field && store.field.system === inside && store.field.over === null ? [...store.field.units.values()].filter((unit) => unit.owner === store.you && store.ships.has(unit.id) && Math.hypot(unit.x, unit.y) > HAVEN_RADIUS) : [];
/** How near ships are to a place when it is worth saying what it is for. */
const PLACE_NEAR = 60;
const nearPlace = (sight: Sight, kind: 'dust' | 'wreck'): boolean => {
  const places = sight.ground?.places.filter((place) => place.kind === kind) ?? [];
  return places.length > 0 && outThere(sight).some((unit) => places.some((place) => Math.hypot(place.x - unit.x, place.y - unit.y) < PLACE_NEAR));
};
const own = (store: GameStore): string[] => [...store.holdings].filter(([, owner]) => owner === store.you).map(([system]) => system);
const works = (store: GameStore) => own(store).map((system) => store.worksAt(system));

export const TOPICS: readonly Topic[] = [
  {
    id: 'map', group: 'Getting about', title: 'The map',
    text: () => 'Move round the map with W, A, S and D, turn it with Q and E or by dragging with the right button, and scroll to zoom. On a phone, drag and pinch. A ring in your colour marks a system you hold, and the double ring is your capital. Search at the top right finds any system by name.',
  },
  {
    id: 'account', group: 'Getting about', title: 'Playing on another device',
    text: () => 'Until you save your pilot, only the browser you started in can open them. Press your credits at the top, then "Save your pilot", and choose a name and password. Sign in with those on any computer or phone to carry on with the same pilot, on several at once if you like. You are given a recovery code too: keep it, as it is the only way back in if you forget your password.',
  },
  {
    id: 'ships', group: 'Getting about', title: 'Sending ships',
    text: () => 'Choose who goes in the dock along the bottom: press the name of a place for all the ships there, or a ship to add it or leave it out. On the map, click ships or drag a box round them (on a phone, hold a finger down before you drag). Then select a system and press Send, or right-click it. Ships that leave from the same place fly together, and follow the lanes where they can. You can change your mind on the way.',
  },
  {
    id: 'flying', group: 'Getting about', title: 'Flying a system',
    text: () => 'Click where to fly, or use W, A, S and D; on a phone, the round thumb control. The arrow keys, or the mouse against an edge of the window, look round and leave your ships where they are; on a phone, drag with one finger. Follow goes back to them. Inside the dotted ring you are safe from raiders in any system that is held or guarded. The keyboard button at the top lists every control.',
  },
  {
    id: 'outskirts', group: 'Getting about', title: 'The outskirts',
    card: 'Out here you see only what is near your ships. Ripples off a ship, and a faint beam on the radar, point to what you have not found yet. Wrecks pay when you stay beside them.',
    text: () => 'Beyond the dotted ring you see only what is near your ships: wrecks to strip, beacons, drydocks, and raider dens with guns. Ripples off a ship, and a faint beam on the radar, point to what you have not found. When only one raider is left, it comes looking for you.',
    view: 'system',
    met: (sight) => mineIn(sight) && sight.store.field?.system === sight.inside && sight.store.field.hidden > 0 && [...sight.store.field.units.values()].some((unit) => unit.owner === sight.store.you && Math.hypot(unit.x, unit.y) > HAVEN_RADIUS),
  },
  {
    id: 'signals', group: 'Getting about', title: 'Signals',
    card: 'A violet light on the map is something in empty space, and it fades after a while. Press it to send ships there. It may be a dead fleet, settlers, or a trap.',
    text: (pace) => `Now and then something is picked up from empty space: a violet light on the map, there for ${formatSpan(SIGNAL_MS * pace)}. Press it and send some ships, then "Enter" once they arrive, to look for it by hand. It may be a dead fleet to strip, a lost ship to bring home, settlers for one of your cities, or a trap. Raiders like a good find too: they may follow you in, or be lying in wait, more often far from home. Beat them all for a prize, or press "Leave". A sensor array nearby warns you. The first to get it has it.`,
    view: 'map',
    met: ({ store }) => [...store.signals.values()].some(({ id }) => id !== store.season?.heart?.signal),
  },
  {
    id: 'far', group: 'Getting about', title: 'Far from home',
    card: 'You are looking beyond your home space. Out there wardens are tougher, raiders are of higher levels, more peoples are hostile, and patrols may stop your ships.',
    text: () => 'Faint rings on the map show how far from home you are. Near your capital there are raiders, foes and friends side by side. Further out most peoples are hostile, their wardens are tougher, raiders are of higher levels, and neighbours send ships to help a people you attack. Go far with a real fleet, or hold systems out there: round what you hold is home too.',
    view: 'map',
    met: ({ store, selected }) => selected !== null && store.reachOf(selected) > 0 && !store.holdings.has(selected),
  },
  {
    id: 'fighting', group: 'Fighting', title: 'Aiming and specials',
    card: 'Your guns fire by themselves. Click an enemy, or press T for the nearest, to go for it first. Space sets off your ships\' specials: a Cutter fires twice as hard for a while.',
    touch: 'Your guns fire by themselves. Tap an enemy to go for it first. The button at the bottom left sets off your ships\' specials: a Cutter fires twice as hard for a while.',
    text: () => 'Your ships fire by themselves on whatever comes in range. Click an enemy, or press T for the nearest, and the ships chosen go after it. Each kind of ship has a special, set off with Space or the Specials button: a Cutter fires twice as hard for a while, a Runner surges ahead, a Lance pierces, a Bulwark braces, and a Tender mends all beside it at once. A red circle is where a heavy shot is about to land: move out of it.',
    view: 'system', urgent: true,
    met: (sight) => mineIn(sight) && sight.store.wardensAt(sight.inside!) > 0 && !sight.store.holdings.has(sight.inside!) && sight.store.peopleAt(sight.inside!)?.stance !== 'ally',
  },
  {
    id: 'dust', group: 'Fighting', title: 'Dust clouds',
    card: 'Ships in a dust cloud cannot be seen until something is almost on top of them. The same goes for raiders, so look before you fly in.',
    text: () => `Nothing outside a dust cloud sees into it from further than ${DUST_SIGHT} units: not you, not other pilots, not raiders. Send ships into one and whoever is after them loses them, and goes to look where they last were. Your ships hold their fire in there until you send them at something, or something is on to them. Firing shows where they are for a few seconds. Only Breakers cannot hide, and nothing is hidden from you by your own ships being in it: they see what comes close.`,
    view: 'system',
    met: (sight) => nearPlace(sight, 'dust'),
  },
  {
    id: 'wrecks', group: 'Fighting', title: 'Great wrecks',
    card: 'Shots do not get through a great wreck, but ships fly over it. Keep it between you and a den, or a Sniper.',
    text: () => `The wrecks of great old ships stop every shot, from either side, and the shells of Breakers as well. Ships pass over them. Put one between you and a den or a Sniper to come close or to mend, and mind that raiders do the same. A battle that costs ${BATTLE_LOSSES} ships or more leaves a wreck of its own, which stays: fly near it to read who fought there and when.`,
    view: 'system',
    met: (sight) => nearPlace(sight, 'wreck'),
  },
  {
    id: 'sun', group: 'Fighting', title: 'Out of the sun',
    card: 'The sun is right behind your ships. Raiders on their rounds do not see you coming from there until you are close.',
    text: () => 'Raiders going their rounds do not notice ships that come at them with the sun right behind them, until they are close enough to fire. The line above your ships says "Sun behind you" while it holds. Once they are on to you it is no help.',
    view: 'system',
    met: (sight) => {
      const ships = outThere(sight);
      return ships.length > 0 && [...sight.store.field!.units.values()].some((unit) => unit.owner === null && unit.craft !== undefined && unit.aim === null && ships.every((ship) => inTheSun(sight.ground?.sun ?? null, unit, ship)));
    },
  },
  {
    id: 'rocks', group: 'Fighting', title: 'Asteroid belts',
    card: 'Ships that keep still among these rocks are as hard to see as in dust. Flying on through wears them down.',
    text: () => 'Ships that keep still in an asteroid belt are as hard to see as in dust: send them to a spot in it and they stop among the rocks. Moving gives them away, and flying through at speed wears them down, Runners and Lances most. Bulwarks take no harm.',
    view: 'system',
    met: (sight) => !!sight.ground?.belt && outThere(sight).some((unit) => inBelt(sight.ground!.belt!, unit)),
  },
  {
    id: 'taking', group: 'Fighting', title: 'Taking a system',
    text: () => `Most free systems have a people, guarded by wardens: ${POPULATIONS[0]!.wardens} where few live, ${POPULATIONS.at(-1)!.wardens} where most do. A hostile warden wakes when you come inside its red ring; neutral peoples leave you alone until you press "Attack them". Once the wardens are gone the raiders in the outskirts come in for the system. Destroy those too, and their den if they have one, and it is yours. If you lose or leave, the raiders keep it. Raiders come in five levels, with as many dots under them: the further from home, the higher. A large squadron draws more of them in, and better ones.`,
  },
  {
    id: 'dens', group: 'Fighting', title: 'Raider dens',
    card: 'Raiders have a den here, with guns of its own. Fire on it and more of them come out, a few at a time. Bring four ships or more.',
    text: () => 'A den has guns, and raiders inside who come out a few at a time once it is hit. While it stands the raiders you destroy are replaced. What raiders steal is kept there, for whoever destroys it. Bring four ships or more. Or do without a fight: from a ship of yours there, pay them to leave you alone for a while. Where the people do not mind you, as many ships as there are raiders, waiting in the haven, starve them out one by one, and the den in the end.',
    view: 'system',
    met: (sight) => mineIn(sight) && sight.store.field?.system === sight.inside && sight.store.field.sites.some((site) => site.kind === 'den' && !site.spent),
  },
  {
    id: 'risings', group: 'Fighting', title: 'Systems that rise',
    card: 'Its ships come a few at a time, and give up with the last of its worlds. What is built there suffers, but can be mended.',
    text: () => 'Not everyone comes quietly. A people you ask to join may refuse, and one whose wardens you destroyed may fight on. Their settled worlds then send out ships, a few at a time, and fire on whatever comes inside their red rings. Besiege each world until it sues for peace, which wrecks some of what is built there. A system taken by force also stays restless. It gets worse while you build nothing there, and in the end it may rise and break away: you are warned a minute before. Two or three things finished there win its people over for good. Your capital never rises, and nothing gets worse while you are away.',
    view: 'system', urgent: true, passing: true,
    met: (sight) => mineIn(sight) && sight.store.risenAt(sight.inside!) !== null,
  },
  {
    id: 'fits', group: 'Fighting', title: 'Kinds of ship',
    card: 'Your shipyard can build more than it does now. Enter your capital and click the shipyard to add an armory for Lances, a foundry for Bulwarks, or a repair works for Tenders.',
    text: () => 'A Cutter does a bit of everything and takes credits alone. A Runner is quick, a Lance hits hard from afar, a Bulwark draws fire away from the others, and a Tender mends them. Any shipyard builds the first two. For the others it needs something added: an armory for Lances, a foundry for Bulwarks, a repair works for Tenders. A city of level 2 on the main world makes room for one, and level 3 for another. The right kind of system on your supply line makes them cheaper. A mixed group does better than one kind alone.',
    view: 'map',
    met: ({ store }) => store.worksAt(store.me?.capital ?? '').some((work) => work.kind === 'city' && work.level >= 2),
  },
  {
    id: 'warlords', group: 'Fighting', title: 'Warlords',
    card: 'A warlord holds this system, with tougher wardens and a fortress. They deal with nobody. Leave it until you have a large fleet: whoever wins keeps the fortress.',
    text: () => 'Now and then a system belongs to a warlord: more wardens, twice as tough as others, and a fortress whose guns reach further than any battery. They deal with nobody. Whoever takes the system keeps the fortress.',
    view: 'map',
    met: ({ store, selected }) => selected !== null && store.isWarlords(selected),
  },
  {
    id: 'meeting', group: 'Fighting', title: 'Meeting enemies',
    text: () => 'When your ships reach a system held against them, you choose. "Take command" opens the system, where you fly them yourself. "Let them fight" settles it at once by numbers, fits and damage. Until you choose they wait out of reach. Enemies that meet on the way settle it at once too, so send ships together: a group that loses half its ships turns back. Left to themselves in a system, ships that are losing fall back to your nearest safe system in the same way. One on its own fights to the end. Lost ships are gone for good, and you build new ones. A pilot with no ships and nowhere to build is given one.',
  },
  {
    id: 'building', group: 'Your empire', title: 'Building on worlds',
    text: () => `Enter a system of yours and click a world. All but the main one have to be scanned by a Cutter first. Farms make food, mines ore, and skimmers fuel. Each needs a worker, and cities bring more of them, along with credits and room for ships (${BASE_FLEET} without any, ${MOST_FLEET} at most). A Rigger does the building, or the people of a city on its own world.`,
  },
  {
    id: 'scans', group: 'Your empire', title: 'Scanning worlds',
    card: 'Nothing new can be built on a world before a Cutter has scanned it. One press sends yours round all of them.',
    text: () => 'Only the main world of a system is known from the start. Have a Cutter scan the others before you build there: press "Scan" on one, or have it go round them all. Some ground is rich, and doubles whatever is made on it. Some worlds hide a cache somebody left, and some hide raiders. The first pilot to scan a world gets what is hidden there. You can scan any system your Cutter is in, so look before you take one.',
    view: 'system',
    met: ({ store, inside }) => inside !== null && own(store).includes(inside) && inside !== store.me?.capital && store.myShips.some((ship) => store.isAt(ship, inside) && ship.fit === 'cutter') && (store.scans.get(inside)?.bodies.length ?? 0) === 0,
    spot: '#sysScanAll',
  },
  {
    id: 'riggers', group: 'Your empire', title: 'Riggers',
    card: 'Your Rigger is building this. You start with one, and it waits by the shipyard. A second, built there, halves the time.',
    text: () => `Where nobody lives, it takes a Rigger to build. You start with one. You never fly it: order something, and the nearest free Rigger goes there and starts. Press one to see what it is doing, or to choose which one builds next. One alone is slow, and up to ${MOST_CREW} can work together. Each does one job, so with more of them you can build several things at once. Cities build on their own world without one, faster at each level. Raiders go for Riggers at work when nobody guards them. Build more at a shipyard for ${RIGGER_CREDITS} credits each: you can have 2, and one more for every 3 systems, ${MOST_RIGGERS} at most. They take no room in your fleet.`,
    view: 'system',
    met: ({ store }) => works(store).some((list) => list.some((work) => work.site?.by === 'riggers')),
  },
  {
    id: 'upkeep', group: 'Your empire', title: 'Running short',
    card: 'Everything you have uses something up. An amber number at the top will soon run out, and a red one has. Nothing breaks, but what needs it slows down.',
    text: () => `Mines burn fuel, farms and skimmers wear out ore, cities eat, stations take credits, and so does every ship past your first ${FREE_SHIPS}, with food besides. Past your first ${FREE_SYSTEMS} systems, each one more costs a little to run too, so build them up. The bar at the top shows what is left over each minute, amber for a store that will soon run dry and red for one that has. Running out breaks nothing, but slows what needs it. More credits come from fighting and exploring than from sitting still.`,
    view: 'map', spot: '#barStock',
    met: ({ store }) => (store.me?.short?.length ?? 0) > 0 || RESOURCES.some((resource) => runsLow(store.myStock[resource], store.myMaking[resource], store.pace)),
  },
  {
    id: 'supply', group: 'Your empire', title: 'Supply lines',
    card: 'A system pays only while a chain of your systems links it to your capital. This one is off the chain. It has reserves for a while, and then goes dark. Take what lies between.',
    text: (pace) => `A system pays only while a chain of your systems links it to your capital, each a lane or a short jump from the next. The dashes flowing out from your capital show the chain. A system off it has a broken ring: it runs on reserves for ${formatSpan(STOCKPILE_MS * pace)}, then goes dark. A dark system earns nothing, cannot build, loses its defences and is taken as fast as a free one. What each system lives by works for the whole chain: shipbuilding makes ships cheaper, trade raises what you earn, farming makes reserves last longer. You can move your capital for ${RELOCATE_COST} credits, or abandon a system at the bottom of its card.`,
    view: 'map',
    met: ({ store }) => own(store).some((system) => store.supplyOf(system) !== 'supplied'),
  },
  {
    id: 'freight', group: 'Your empire', title: 'Freighters',
    card: 'Raiders have stopped your freighter. Get ships there and drive them off before they empty it, or win the cargo back from their den.',
    text: () => 'What a system makes has to be carried to your capital. A freighter does it by itself, along your supply line. Press one on the map to see what it carries. Now and then raiders stop one: drive them off, by hand or with ships ordered to "Relieve", or they carry the cargo to their den, where you can win it back. The "Escort" order sends your ships along with one. Rivals\' freighters can be robbed: choose ships, press the freighter, and send them to meet it.',
    view: 'map', urgent: true,
    met: ({ store }) => store.raided().some((freighter) => freighter.owner === store.you),
  },
  {
    id: 'raids', group: 'Your empire', title: 'Raids',
    card: 'Raiders are coming for something you have built. A few ships or a battery there turn them away or fight them off. What they break mends by itself.',
    text: (pace) => `Raiders come for farms, mines and cities now and then, where little guards them. You have ${formatSpan(RAID_WARNING_MS * pace)}' warning. Batteries or a few ships left there keep most away. The more you hold, and the more dens are near, the more of them come and the more they fly: quick Darters, Snipers that fire from afar, Brutes in heavy plate, and a Captain with a price on their head at the front of the largest. What they break into is out of action until it mends, and what they take is in their den.`,
    view: 'map', urgent: true,
    met: ({ store }) => store.me?.raid !== undefined,
  },
  {
    id: 'dispatches', group: 'The galaxy', title: 'Dispatches',
    card: 'Somebody near you needs help. Dispatches, in the bar at the top, lists all that is going on within your reach, and how long there is.',
    text: (pace) => `Dispatches list what is really happening near you: freighters being robbed, raids, signals, and peoples who ask for help. Each ends when it ends, whoever sees to it. Raiders go for the stores of free peoples, traders most of all, and are seen ${formatSpan(PLEA_WARNING_MS * pace)} ahead. Get ships there and the wardens fight beside you. The people trust you more for it. Traders you have kept safe become partners, which no gift can buy: a freighter of theirs brings you what you have least of. Fail to come when they count on you and they trust you less.`,
    view: 'map', spot: '#dispatchBtn', passing: true,
    met: ({ store }) => store.dispatches && [...store.pleas.values()].some((plea) => (store.peopleAt(plea.system)?.stance ?? 'enemy') !== 'enemy' && store.offHome(store.placeOf(plea.system)!) < 300),
  },
  {
    id: 'defences', group: 'Your empire', title: 'Defences',
    card: 'You hold enough to be worth robbing. Select a system of yours and press "Add defences": each level is a battery that fires on enemies by itself.',
    text: () => `Each defence level is a battery, with guns and a hull of its own. While one stands, enemy ships can neither besiege the system nor cut your supply there. One battery beats any one ship, but not most pairs. A system takes up to ${MAX_DEFENCE}, shown as pips under its ring, hollow when damaged: they do not mend by themselves, so repair them.`,
    view: 'map', spot: '#pFortify',
    met: ({ store }) => own(store).length >= 3 && store.defences.size === 0,
  },
  {
    id: 'orders', group: 'Your empire', title: 'Standing orders',
    card: 'The game goes on while you are away. Ships told to "Relieve" fly to your sieges and robbed freighters by themselves, and "Patrol" goes back and forth between two systems.',
    text: () => '"Guard" stays where it is sent. "Relieve" flies by itself to sieges, Tide attacks and robbed freighters, yours or an ally\'s, if those in one place are a match for what is there. "Patrol" shuttles between where the ship is and the system you have selected, fighting what it meets and stopping to claim anything free. "Escort" flies with the freighter of a system of yours. The buttons are in the dock, and go to all the ships you have chosen. While you are away you earn a quarter as much, until your stores are half full, and use nothing up.',
    view: 'map', spot: '#dockOrders',
    met: ({ store }) => store.myShips.length >= 3,
  },
  {
    id: 'roles', group: 'Your empire', title: 'Letting others run it',
    card: 'You need not build everything yourself. Select a system other than your capital and give it a role: it then builds by itself with what you have to spare.',
    text: (pace) => `Select a system other than your capital and give it a role, under "Who runs it": it then builds mines, farms, skimmers or batteries by itself, once you have ${SPARE.credits} credits and ${SPARE.ore} of each resource to spare. For every ${SYSTEMS_EACH} systems you hold you can also appoint a governor to one with a city. Each has a strength that only they bring, and now and then one asks you to decide something. Answer within ${formatSpan(DILEMMA_MS * pace)}: choices they agree with make them loyal, and one with no loyalty left takes the system with them.`,
    view: 'map',
    met: ({ store }) => own(store).length >= SYSTEMS_EACH,
  },
  {
    id: 'tyrants', group: 'Your empire', title: 'Ruling by fear',
    card: 'This governor rules by fear. The system does more for you, but its people grow to hate you. Dismiss them before it goes too far.',
    text: (pace) => `One of those who offer to run a system would rule it by fear. A taskmaster doubles what it makes, and its cities eat twice as much. A press-ganger brings you a free Cutter every so often, while its cities cannot grow and pay half. Under both its people grow angrier, whatever you build. In the end they form a resistance, and free neighbours send ships to help it. You see them coming for ${formatSpan(RESISTANCE_WARNING_MS * pace)}. Dismiss the governor in time and they turn back. Beat them and it is quiet for a while, until more come. Lose, and the system breaks away. An enforcer keeps a restless system from ever rising, but you cannot see how angry it is, and it all comes out when they leave. None of them does anything for you while you are away, or would do for a capital.`,
    view: 'map',
    met: ({ store }) => own(store).some((system) => store.rulerAt(system) !== null),
  },
  {
    id: 'orbit', group: 'Your empire', title: 'Stations in orbit',
    card: 'A city of yours has grown enough for a station in orbit. Enter its system and press Orbit in the list of worlds.',
    text: () => 'Each level of a system\'s largest city makes room for one station above it: a relay, a fortress, a sensor array or a drydock. A shipyard takes no room, but needs a city on the main world: it is fixed to the spaceport there, and builds ships. Your capital always has one. Each does something nothing else can. You can fly past them, defend them, and have them raided.',
    view: 'map',
    met: ({ store }) => works(store).some((list) => list.some((work) => work.kind === 'city' && work.level >= 2)),
  },
  {
    id: 'great', group: 'Your empire', title: 'Great works',
    card: `A city of yours is large enough for a great work: a gate between far systems, a lighthouse that turns the Tide aside, or a yard that builds a flagship. You can have one.`,
    text: (pace) => `Once a system of yours has a city of level ${GREAT_CITY}, select it on the map to begin a great work there. You can have one. A gate lets ships cross between two far systems in moments. A lighthouse turns the Tide aside from every system near it. A great yard builds a flagship, a match for four ordinary ships. Each rises in ${PARTS} parts of at least ${formatSpan(PART_MS * pace)}, with materials that freighters bring. Everyone sees it on the map, and whoever takes the system takes the work.`,
    view: 'map',
    met: ({ store }) => works(store).some(hasGreatCity),
  },
  {
    id: 'peoples', group: 'Other pilots', title: 'Peoples you can win over',
    card: 'These people are neutral. Gifts and clearing the raiders round them win their trust, and at full trust they become allies who build and fight for you. Or press "Attack them".',
    text: () => `You need not fight everyone. Gifts of ${GIFT_COST} credits earn trust, and so does clearing raiders from a people's outskirts, which can even turn an enemy. At full trust they are your allies: they build ships for you, mend them, carry your supply, and their wardens fight beside you. Traders also pay you, shipwrights build for less, and wayfarers chart what is hidden near them. With the raiders there gone you can ask them to join you, at a price, or for nothing if you destroyed the raiders' den yourself. Now and then they refuse, and rise. Enemies can be starved out: keep as many ships waiting at the edge as they have wardens, and at least two.`,
    view: 'system',
    met: (sight) => mineIn(sight) && !sight.store.holdings.has(sight.inside!) && sight.store.peopleAt(sight.inside!)?.stance === 'neutral',
  },
  {
    id: 'allies', group: 'Other pilots', title: 'Allies, and breaking with them',
    card: 'You share this galaxy. Pilots, in the bar at the top, lists the others: press "Ally" beside one to offer an alliance. Allies do not fight, and share supply lines.',
    text: () => 'Pilots, in the bar along the top, lists the others. Those marked Computer are played by the game itself: some keep to themselves, and some attack others. Press "Ally" beside one to offer an alliance; it starts when they accept. Allies do not fight, block or take from each other, and supply runs through an ally\'s systems as if they were yours. Either side can break it, but not everywhere at once: the break starts at one system the breaker holds or has a ship at, and spreads from there at ship speed. Where it has not arrived, you are still allies.',
    view: 'map', spot: '#pilotsBtn',
    met: ({ store }) => [...store.players.values()].some((player) => player.id !== store.you && player.online),
  },
  {
    id: 'characters', group: 'Other pilots', title: 'Pilots who write',
    card: 'One of the computer\'s pilots has written to you. Their letters are under Pilots, in the bar at the top. You need not answer.',
    text: () => `Six of the pilots the computer plays have a character of their own: ${CHARACTER_IDS.map((id) => CHARACTERS[id].name).join(', ').replace(/, (\w+)$/, ' and $1')}. They remember what you do to them and for them, and Pilots says how each feels about you and why. They think better of you for holding a system against the Tide with them, saving their freighters, or seeing to a den they wrote about, and worse for taking their systems, destroying their ships, breaking an alliance or sending raiders. A friend may offer an alliance, and an ally comes to help when your systems are attacked. One with a grudge writes first and says what they mean to do; make it right, or be ready for it. They act on it once, and then it is over. Two letters at most come in an evening, and not answering costs you nothing.`,
    view: 'map', spot: '#pilotsBtn',
    met: ({ store }) => store.letters.size > 0,
  },
  {
    id: 'sieges', group: 'Other pilots', title: 'Sieges and your watch',
    card: 'Another pilot is taking a system of yours. It lasts until your next watch is over, so there is time: get a ship there and fight theirs.',
    text: (pace) => `Another pilot's ship takes a supplied system from you by siege: a ring in their colour tightening round it. A siege lasts until your next watch is over. A watch comes round every ${formatSpan(WATCH_CYCLE_MS * pace)} and lasts ${formatSpan(WATCH_WINDOW_MS * pace)}; when it opens, the ring turns solid. That is your last chance to break the siege, by getting a ship there to fight the besieger. Set your watch for when you will be playing: press your credits at the top, then "Start now". While you are away a siege lasts a whole day, so looking in once a day is enough to see it coming. A system that has gone dark gets no such grace. If your capital falls, plant a new one at any system you still hold.`,
    view: 'map', urgent: true,
    met: ({ store }) => [...store.ships.values()].some((ship) => ship.claim !== null && ship.owner !== store.you && !ship.journey && store.holdings.get(ship.at) === store.you),
  },
  {
    id: 'blockades', group: 'Other pilots', title: 'Blockades',
    text: () => 'A docked ship blockades its system against enemy ships flying through, and enemies that meet head-on in a lane fight. A docked enemy also stops supply passing: a barred ring marks one sitting on your chain, and everything beyond it is cut off.',
  },
  {
    id: 'patrols', group: 'Other pilots', title: 'Patrols',
    card: 'A patrol has stopped your ships on their way. Pay what they ask, turn back, or fight them.',
    text: () => 'Away from home, patrols of the powers out there may stop your ships on the way. Pay what they ask, turn back, or fight. Having paid, or beaten one, you pass freely for a while.',
    view: 'map', urgent: true,
    met: ({ store }) => store.me?.patrol !== undefined,
  },
  {
    id: 'pirates', group: 'Other pilots', title: 'Turning pirate',
    text: () => 'If you lose your last system you can start again, or turn pirate: live from a raiders\' den, rob freighters, and store what you take there. Other pilots can put a bounty on your den. Taking a system by force brings you back among the powers.',
  },
  {
    id: 'relics', group: 'The galaxy', title: 'Relics',
    card: 'A relic rests at this system. Hold the system, supplied, and its power is yours: enter the system and click it to read about it.',
    text: () => `The gold signs on the map are relics: ${RELICS.length} of them, each resting at a system. Hold that system, supplied, and you wield the relic. Each has a story in five parts: go and see it, read what is written on it, and listen for the rest elsewhere. An ally of whoever holds it can read it too. Know the whole of it, and you can wake the relic you wield: once in a while it does something nothing else can. What you have learnt is under Relics in the chronicle. A docked ship can take a relic aboard and set it down at another system. It does nothing while it is carried, and if the ship is lost it falls where that happened.`,
    view: 'map',
    met: ({ store, selected }) => selected !== null && store.relicAt(selected) !== null,
  },
  {
    id: 'tide', group: 'The galaxy', title: 'The Tide',
    card: 'The Tide is coming. The map shows every system it will strike. Move ships there, build defences, or give a system up: one that holds is kept just as it was, and earns you Renown.',
    text: (_pace, after) => after === 'break' ? 'There is no Tide in this galaxy: its Heart was broken in the season before. Raiders are the bolder for it, and come for what you have built more often.' : 'Every so often a Tide comes for what pilots have built. Its clock runs while somebody is playing, and the button at the top says what is left. A tremor gives it away well ahead: the map shows where it comes from and every system it will strike, never more than a third of what you hold. Its Breakers gather in the outskirts, more of them the more you hold, and after a while they come in. Fight them by hand, or leave it to your ships and batteries: an alert says whether they would hold. A system that holds is kept just as it was and earns you Renown, which is never lost and is what the standings rank by. One that falls turns wild, and what the Tide carried off lies in its outskirts for whoever recovers it. Helping an ally hold a system earns you half its Renown. It also takes a few free worlds on its way, which go dark until somebody takes them back. That costs you nothing, but destroy the Breakers at one in time and you save it, for Renown and the trust of its people. Before any of that, one Breaker may find you by itself. A Cutter is a match for it, and all it can take is something you built.',
    view: 'map', spot: '#tideBtn', urgent: true,
    met: ({ store }) => store.tide?.strikes.some((strike) => strike.outcome === null && store.holdings.get(strike.system) === store.you) ?? false,
  },
  {
    id: 'story', group: 'The galaxy', title: 'The story', seasons: true,
    card: 'You have found part of a story: why the Tide keeps coming. It is under Story in the chronicle. Keep it, give copies away, or publish it for everyone.',
    text: () => `Why does the Tide keep coming? The answer is in ${FRAGMENTS} fragments, which turn up in what you do anyway: stripping derelicts, scanning worlds, reading beacons, answering signals. With others about nobody can find them all, so give copies away, or publish one for everyone and earn ${PUBLISH_RENOWN} Renown. Once all are public the Heart of the Tide opens, and everybody has a say in what is done with it. That ends the season, and shapes the next galaxy.`,
    view: 'map', spot: '#chronicleBtn',
    met: ({ store }) => store.found.size > 0,
  },
  {
    id: 'chronicle', group: 'The galaxy', title: 'The chronicle',
    text: () => 'Everything that matters is written down: each Tide and who earned the most in it, capitals taken, alliances made and broken, and what becomes of the relics. "Yours" shows only what is about you, your allies and your systems. Its button at the top shows a dot when there is something new.',
  },
];

/** Those there are in this game. */
export const topicsOf = (store: GameStore): Topic[] => TOPICS.filter((topic) => !topic.seasons || store.season !== null);

/** Everything that has come up already, for someone who has played before. */
export const metAlready = (sight: Sight): string[] => topicsOf(sight.store).filter((topic) => topic.met?.(sight)).map(({ id }) => id);

/** The next to explain where the player is looking, if any: those that cannot wait before the others. */
export function nextTopic(sight: Sight, seen: ReadonlySet<string>, urgentOnly = false): Topic | null {
  const view = sight.inside === null ? 'map' : 'system';
  const open = topicsOf(sight.store).filter((topic) => topic.card !== undefined && topic.view === view && !seen.has(topic.id) && (topic.urgent || !urgentOnly));
  return [...open.filter(({ urgent }) => urgent), ...open.filter(({ urgent }) => !urgent)].find((topic) => topic.met!(sight)) ?? null;
}
