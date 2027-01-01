import { type Reply, HUSH_WORDS, risenId, systemDetail, unrestWord, GREAT_INFO, PARTS, isFinished, starvers, isStation, isLaden, stockWords, inAction, CRAFT_GIFT, WARDENS, fleetText, inWords, wardenKindOf, wardenNames, type StarSystem } from '@galaxy/shared';
import { openingSteps, spareGoals } from './building.ts';
import { patrolText, sackText } from './dangers.ts';
import { formatCountdown } from './format.ts';
import { whoseFreighter } from './freight.ts';
import { pirateMission } from './pirates.ts';
import { relicGoal } from './relics.ts';
import type { GameStore } from './store.ts';
import { hungerGoal, hungerLine } from './deals.ts';
import { dimmed } from './omens.ts';
import { breakersText, defendersText, doomAt, threatTo, type Friendly } from './tide.ts';

// What there is for this player to do at the system in view, as a title, a
// line and a few steps that are ticked off: worked out from the store alone.

export interface Goal {
  text: string;
  /** How much of it is left, in a few words. */
  value: string;
  /** Done, what to do now, what comes after it, or something that can be done but need not be. */
  state: 'done' | 'now' | 'next' | 'extra';
}

export interface Mission {
  title: string;
  line: string;
  tone: 'calm' | 'good' | 'danger';
  goals: Goal[];
  /** What has been said to this player here, by whom. */
  said?: { who: string; text: string }[];
  /** What they can answer, or do. */
  replies?: Reply[];
}

/** Steps in the order they are taken: those with nothing left are done, and the first of the others is the one to do now. */
function inOrder(steps: { text: string; value: string; done: boolean }[]): Goal[] {
  const now = steps.findIndex((step) => !step.done);
  return steps.map(({ text, value, done }, i) => ({ text, value: done ? '' : value, state: done ? 'done' : i === now ? 'now' : 'next' }));
}

const many = (count: number, one: string): string => `${count} ${one}${count === 1 ? '' : 's'}`;

export function missionOf(store: GameStore, system: StarSystem, friendly: Friendly, seed = store.seed): Mission {
  const { id } = system;
  const kind = wardenKindOf(system);
  const docked = [...store.ships.values()].filter((ship) => !ship.journey && ship.at === id);
  const mine = docked.filter((ship) => ship.owner === store.you);
  const enemies = docked.filter((ship) => !friendly(ship.owner, id));
  const holder = store.players.get(store.holdings.get(id) ?? '') ?? null;
  const people = store.peopleAt(id);
  const guards = store.wardensAt(id);
  const coming = store.helpComing.get(id) ?? 0;
  const { left: raiders, den } = store.raidersOf(id);
  const wild = store.isWild(id);
  const warlord = store.isWarlords(id);
  const theirFort = store.warlordsFort(id);
  const yieldsAt = store.yields.get(id);
  const worth = store.wild.get(id)?.worth ?? 0;
  const field = store.field?.system === id ? store.field : null;
  const foes = inWords([...new Set(enemies.map((ship) => store.players.get(ship.owner)?.name ?? 'another pilot'))]);

  /** Things to do here that nobody has to. */
  const extras: Goal[] = [];
  if (worth > 0) extras.push({ text: 'Recover the tidewreck', value: `${worth} credits`, state: 'extra' });
  if (store.wild.get(id)?.survivors) extras.push({ text: 'Fetch the survivors', value: 'for a city of yours', state: 'extra' });

  const story = relicGoal(store, id);
  if (story && mine.length > 0) extras.push({ ...story, state: 'extra' });

  const great = store.greats.get(id);
  if (great && holder && !great.hurt) {
    const name = GREAT_INFO[great.kind].name.toLowerCase();
    if (!friendly(holder.id, id)) {
      if (mine.length > 0) extras.push({ text: `Put the ${name} out of action`, value: 'click it', state: 'extra' });
    } else if (!isFinished(great)) extras.push({ text: `Part ${great.parts + 1} of ${PARTS} of the ${name}`, value: great.doneAt !== null ? formatCountdown(Math.max(0, great.doneAt - store.now())) : 'needs materials', state: 'extra' });
  }

  const pirate = pirateMission(store, system, friendly, extras);
  if (pirate) return pirate;

  const threat = threatTo(store, id, friendly);
  if (threat && threat.stage !== 'coming' && (holder?.id === store.you || (mine.length > 0 && friendly(holder!.id, id)))) {
    const { breakers, stage, left, wouldHold } = threat;
    const alone = defendersText(threat) === null ? 'Nothing defends this system.' : wouldHold ? 'What is here would hold without you.' : 'What is here would not hold without you.';
    return {
      title: threat.strike.from ? (stage === 'in' ? 'The Breaker is attacking' : 'A Breaker has come') : stage === 'in' ? 'The Tide is attacking' : 'The Tide is gathering',
      line: `${stage === 'in' ? '' : `It attacks in ${formatCountdown(left)}. `}${alone}`,
      tone: 'danger',
      goals: [{ text: breakers === 1 ? 'Destroy the Breaker' : 'Destroy every Breaker', value: breakersText(breakers), state: 'now' }],
    };
  }

  // A patrol has some of this player's ships.
  const held = store.me?.patrol;
  if (held?.system === id) {
    const { title, text } = patrolText(store)!;
    if (!held.fighting) return { title, line: `${many(held.left, 'ship')} strong. It turns yours back in ${formatCountdown(Math.max(0, held.until - store.now()))} unless you choose.`, tone: 'danger', goals: [] };
    return { title, line: text, tone: 'danger', goals: [{ text: 'Destroy the patrol', value: `${held.left} left`, state: 'now' }] };
  }

  // Raiders after something this player has built here.
  const sack = store.me?.raid;
  if (sack?.system === id && enemies.length === 0) {
    const { title, text } = sackText(store, sack);
    // In view they shoot until it breaks, so there is no saying when they are done.
    const line = sack.here ? (sack.rebels ? 'They fire on the city until it falls, and the system with it.' : 'They fire on it until it breaks. Destroy them first.') : `${text}${mine.length === 0 ? ' Send ships here from the galaxy map.' : ''}`;
    return { title, line, tone: 'danger', goals: [{ text: sack.here ? (sack.rebels ? 'Beat the rebels' : 'Destroy the raiders') : 'Be ready for them', value: `${sack.left} ${sack.here ? 'left' : 'coming'}`, state: 'now' }] };
  }

  // Raiders who were hiding on a world, and are after whoever found them.
  const woken = store.wokenAt(id);
  if (woken > 0 && enemies.length === 0) {
    return { title: 'Raiders were hiding here', line: 'Your scan has woken them, and they come for your ships wherever they are.', tone: 'danger', goals: [{ text: 'Destroy them', value: `${woken} left`, state: 'now' }, ...extras] };
  }

  // A friend's freighter that raiders have stopped here, unless there is a worse fight to be had.
  const raid = store.raided(id).find((freighter) => friendly(freighter.owner, id));
  if (raid && enemies.length === 0 && (!holder || friendly(holder.id, id))) {
    return {
      title: `Save ${whoseFreighter(store, raid)}`,
      line: `Raiders take its ${stockWords(raid.cargo)} in ${formatCountdown(Math.max(0, raid.until - store.now()))}.${mine.length === 0 ? ' Send ships here from the galaxy map.' : ''}`,
      tone: 'danger',
      goals: [{ text: 'Destroy the raiders', value: `${raid.raid!.left} left`, state: 'now' }, ...extras],
    };
  }

  // A free world that the Tide is taking, which anyone can save.
  const doom = enemies.length === 0 ? doomAt(store, id) : null;
  if (doom && doom.breakers !== null) {
    return {
      title: 'The Tide is taking this world',
      line: `It falls in ${formatCountdown(doom.left)}.${mine.length === 0 ? ' Send ships here from the galaxy map.' : ''}`,
      tone: 'danger',
      goals: [{ text: doom.breakers === 1 ? 'Destroy the Breaker' : 'Destroy every Breaker', value: breakersText(doom.breakers), state: 'now' }, ...extras],
    };
  }
  if (doom) extras.push({ text: 'Save it from the Tide', value: `falls in ${formatCountdown(doom.left)}`, state: 'extra' });

  // A people who have put out their lamps. What that is for is not said anywhere.
  if (people && dimmed(store, id) && enemies.length === 0 && ![...(field?.units.values() ?? [])].some((unit) => /^w\d+$/.test(unit.id) && unit.aim !== null)) {
    return { title: 'Nobody answers', line: `Every lamp at ${system.name} is out.`, tone: 'calm', goals: [...(mine.some((ship) => ship.fit === 'cutter') ? [{ text: 'Look closer', value: 'scan the main world', state: 'extra' as const }] : []), ...(doom ? [{ text: 'Save it from the Tide', value: `falls in ${formatCountdown(doom.left)}`, state: 'extra' as const }] : [])] };
  }

  // Raiders after what a people have, which anyone they do not count as an enemy can stop.
  const plea = store.pleas.get(id);
  if (plea && people && people.stance !== 'enemy' && enemies.length === 0) {
    const now = store.now();
    return {
      title: plea.here ? `Protect the ${people.craft}` : `The ${people.craft} ask for help`,
      line: plea.here ? (mine.length > 0 ? 'Destroy the raiders. Their wardens fight beside you.' : `Raiders have their stores in ${formatCountdown(Math.max(0, plea.until - now))}. Send ships here from the galaxy map.`) : `Raiders get here in ${formatCountdown(Math.max(0, plea.comesAt - now))}.${mine.length === 0 ? ' Send ships here from the galaxy map.' : ''}`,
      tone: 'danger',
      goals: [{ text: plea.here ? 'Destroy the raiders' : 'Be ready for them', value: `${plea.band.length} ${plea.here ? 'left' : 'coming'}`, state: 'now' }, ...extras],
    };
  }

  // Worlds that have risen have to be besieged, whoever they rose against.
  const risen = store.risenAt(id);
  if (risen && enemies.length === 0) {
    const { bodies } = systemDetail(seed, system);
    const hullOf = (body: number, hull: number) => Math.ceil(field?.units.get(risenId(body))?.hull ?? hull);
    return {
      title: `${system.name} has risen`,
      line: mine.length > 0 ? 'Fire on its worlds until they sue for peace. They send out ships.' : 'It answers to nobody until it is besieged. Send ships here from the galaxy map.',
      tone: 'danger',
      goals: [
        ...inOrder([
          ...risen.map(({ body, hull }) => ({ text: `Besiege ${bodies[body]!.name}`, value: `${hullOf(body, hull)} left`, done: false })),
          ...(raiders > 0 || den ? [{ text: 'Then beat the raiders who come', value: `${raiders} left`, done: false }] : []),
        ]),
        ...extras,
      ],
    };
  }

  /** A system of this player's with nobody in it to fight: what to build. */
  const own = (line: string): Mission => {
    const unrest = store.unrest.get(id);
    const ruler = store.rulerAt(id);
    if (unrest?.risesAt != null) return { title: 'Its people are about to rise', line: ruler ? `Dismiss ${ruler.name} in time and they will not.` : 'Finish building something here in time and they will not.', tone: 'danger', goals: [{ text: ruler ? 'Dismiss their governor' : 'Finish building something', value: formatCountdown(Math.max(0, unrest.risesAt - store.now())), state: 'now' }, ...extras] };
    if (unrest?.hushed !== undefined) extras.unshift({ text: 'Its people, held down', value: HUSH_WORDS[unrest.hushed]!.toLowerCase(), state: 'extra' });
    else if (unrest) extras.unshift({ text: ruler ? 'Its people hate their governor' : unrest.eases ? 'Its people are calming down' : 'Win its people over: build here', value: unrestWord(unrest.level).toLowerCase(), state: 'extra' });
    const steps = openingSteps(store, seed, system);
    if (steps.length > 0) return { title: 'Build up your home', line: 'Choose a world to build on it.', tone: 'good', goals: [...inOrder(steps), ...extras] };
    return { title: holder?.capital === id ? 'Your capital' : 'Your system', line, tone: 'good', goals: [...spareGoals(store, seed, system).map((goal): Goal => ({ ...goal, state: 'extra' })), ...extras] };
  };

  if (mine.length === 0) {
    const send = 'Send ships here from the galaxy map.';
    if (holder?.id === store.you) return own('None of your ships are here.');
    if (holder) return { title: `${holder.name} holds this system`, line: friendly(holder.id, id) ? 'They are your ally.' : `None of your ships are here. ${send}`, tone: 'calm', goals: extras };
    if (store.raidersHold(id)) return { title: 'Raiders hold this system', line: `Destroy them to take it. ${send}`, tone: 'danger', goals: [...inOrder([{ text: 'Destroy the raiders', value: many(raiders, 'raider'), done: raiders === 0 }, ...(den ? [{ text: 'Destroy their den', value: 'has guns', done: false }] : [])]), ...extras] };
    if (theirFort && guards === 0) return { title: "A warlord's fortress", line: `Bring it down to take this system. ${send}`, tone: 'danger', goals: extras };
    if (guards === 0) return { title: 'Nothing guards this system', line: `The first ship to dock here takes it. ${send}`, tone: 'calm', goals: extras };
    if (people?.stance === 'ally') return { title: `The ${people.craft} are your allies`, line: 'None of your ships are here.', tone: 'good', goals: extras };
    return { title: warlord ? "A warlord's stronghold" : wild ? 'The Tide took this system' : people?.stance === 'enemy' ? `The ${people.craft} are hostile` : `The ${people?.craft ?? 'people'} are neutral`, line: `${many(guards, 'warden')} on guard. ${send}`, tone: wild || people?.stance === 'enemy' ? 'danger' : 'calm', goals: extras };
  }

  const beat = { text: 'Beat the ships here', value: fleetText(enemies.map((ship) => ship.fit)), done: enemies.length === 0 };

  // Somebody else's, and not a friend's: its defences first, and then a siege.
  if (holder && holder.id !== store.you && !friendly(holder.id, id)) {
    const batteries = store.supplyOf(id) === 'dark' ? 0 : store.defences.get(id) ?? 0;
    const posts = store.guardsAt(id);
    const fort = store.stationAt(id, 'fortress');
    const claim = mine.find((ship) => ship.claim)?.claim;
    return {
      title: `Take it from ${holder.name}`,
      line: batteries + posts + enemies.length + Number(fort) > 0 ? 'They fire when you come inside a red ring.' : holder.online || holder.bot ? 'Nothing is left to stop you. Stay until it falls.' : 'Nothing is left to stop you. They are away, so it takes a day.',
      tone: 'danger',
      goals: [
        ...inOrder([
          ...(batteries > 0 ? [{ text: 'Destroy the batteries', value: `${batteries} left`, done: false }] : []),
          ...(fort ? [{ text: 'Destroy the fortress', value: `${Math.ceil(store.fortHull(id))} hull left`, done: false }] : []),
          ...(posts > 0 ? [{ text: "Destroy its cities' wardens", value: `${posts} ${wardenNames(kind, posts)}`, done: false }] : []),
          ...(enemies.length > 0 ? [beat] : []),
          { text: 'Hold on until the siege is won', value: claim ? formatCountdown(claim.doneAt - store.now()) : '', done: false },
        ]),
        ...extras,
        ...(store.worksAt(id).some((work) => inAction(work) && work.kind !== 'fortress') ? [{ text: store.worksAt(id).some((work) => inAction(work) && isStation(work.kind) && work.kind !== 'fortress') ? 'Rob its depots and stations' : 'Rob its depots', value: 'click one', state: 'extra' as const }] : []),
        ...(store.freightersAt(id).some((freighter) => !friendly(freighter.owner, id) && (isLaden(freighter) || freighter.home === id)) ? [{ text: 'Rob the freighter here', value: 'click it', state: 'extra' as const }] : []),
      ],
    };
  }

  if (enemies.length > 0) {
    const siding = people !== null && people.stance !== 'enemy' && field?.roused === true;
    return {
      title: holder?.id === store.you ? 'Defend your system' : `Fight ${foes}`,
      line: siding ? 'The wardens have taken their side.' : holder?.id === store.you ? `${foes} ${foes.includes(' and ') ? 'are' : 'is'} here.` : 'Nobody can take this system while enemies share it.',
      tone: 'danger',
      goals: [...inOrder([beat]), ...extras],
    };
  }

  // Free, and hostile, wild or in raiders' hands: wardens, then raiders, then their den.
  if (!holder && (people?.stance === 'enemy' || (wild && guards > 0) || guards === 0)) {
    if (guards === 0 && raiders === 0 && !den && !theirFort) return { title: 'This system is yours to take', line: 'Nothing guards it any more.', tone: 'good', goals: extras };
    const seen = field ? [...field.units.values()].filter((unit) => /^w\d+$/.test(unit.id)).length : guards;
    const fighting = field !== null && [...field.units.values()].some((unit) => /^w\d+$/.test(unit.id) && unit.aim !== null);
    const hidden = field !== null && WARDENS[kind].hides !== null && seen < guards;
    return {
      title: 'Take this system',
      line: guards === 0 ? (theirFort ? 'Its fortress still stands.' : 'The wardens are gone, and raiders want it.') : fighting ? 'They are awake, and firing on you.' : yieldsAt !== undefined ? `Your blockade is working: another warden gives up in ${formatCountdown(Math.max(0, yieldsAt - store.now()))}.` : warlord ? 'A warlord deals with nobody. Win, and the fortress is yours.' : wild ? 'The Tide turned its wardens: they are tougher.' : 'They wake when you come close.',
      tone: 'danger',
      goals: [
        ...inOrder([
          { text: 'Destroy the wardens', value: `${guards} ${wardenNames(kind, guards)}${hidden ? ', hidden' : ''}${coming > 0 ? `, ${coming} more coming` : ''}`, done: guards === 0 },
          { text: guards > 0 ? 'Then beat the raiders who come' : 'Beat the raiders', value: `${raiders} left`, done: raiders === 0 },
          ...(den ? [{ text: 'Destroy their den', value: 'has guns', done: false }] : []),
          ...(theirFort ? [{ text: 'Destroy the fortress', value: `${Math.ceil(store.fortHull(id))} hull left`, done: false }] : []),
        ]),
        // Starving them out needs only ships that wait where they are.
        ...(guards > 0 && mine.length < starvers(guards) ? [{ text: 'Or starve them out from the edge', value: `takes ${starvers(guards)} ships`, state: 'extra' as const }] : guards > 0 && yieldsAt === undefined ? [{ text: 'Or wait at the edge to starve them out', value: '', state: 'extra' as const }] : []),
        ...extras,
      ],
    };
  }

  // Nobody to fight for it. There may still be raiders to hunt, and worlds to settle.
  if ((raiders > 0 || den) && store.quietFor(id) === 0) extras.push({ text: den ? 'Clear out the raiders and their den' : 'Clear out the raiders', value: raiders > 0 ? `${raiders} left` : 'the den', state: 'extra' });
  const hunger = hungerGoal(store, id, mine.length);
  if (hunger) extras.push(hunger);
  if (field && field.hidden > 0) extras.push({ text: 'Explore the outskirts', value: `${field.hidden} to find`, state: 'extra' });
  if (holder?.id === store.you) {
    return own('All is quiet.');
  }
  if (holder) return { title: `${holder.name} holds this system`, line: 'They are your ally.', tone: 'good', goals: extras };
  if (people?.stance === 'ally') return { title: `The ${people.craft} are your allies`, line: hungerLine(store, id) ?? CRAFT_GIFT[people.craft], tone: 'good', goals: extras };
  return { title: `The ${people!.craft} are neutral`, line: hungerLine(store, id) ?? 'Win their trust, or fight them for the system.', tone: 'calm', goals: extras };
}
