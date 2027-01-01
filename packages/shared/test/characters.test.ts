import { describe, expect, it } from 'vitest';
import {
  ANSWERS, BOT_KINDS, BOT_NAMES, CHARACTERS, CHARACTER_IDS, COSTS, EVENING_MS, GRUDGE_FROM, HEARD_AGAIN_MS, LETTERS_AN_EVENING, LETTERS_FROM_MS, LETTER_GAP_MS, ONE_FIGHT_MS, REGARD_HALVES_MS, SHIPS_AT_MOST, THREATS, TOPIC_RANK,
  canAnswer, canWrite, everyLine, fadeRegard, feelingOf, grievance, isLivery, letterText, mayWrite, nextCharacter, reasonFor, worthOf,
  type Letter, type Memory, type Topic,
} from '../src/index.ts';

const HOUR = 3_600_000;
const memory = (deed: Memory['deed'], worth: number, more: Partial<Memory> = {}): Memory => ({ deed, worth, at: 0, system: 'here', ...more });
const place = () => 'Karsis';

describe('the characters', () => {
  it('are two of each kind, called what nobody else the computer plays is', () => {
    for (const kind of BOT_KINDS) expect(CHARACTER_IDS.filter((id) => CHARACTERS[id].kind === kind), kind).toHaveLength(2);
    for (const id of CHARACTER_IDS) {
      expect(CHARACTERS[id].id).toBe(id);
      expect(BOT_NAMES).not.toContain(CHARACTERS[id].name);
      expect(isLivery(CHARACTERS[id].livery), id).toBe(true);
    }
  });

  it('come one after the other, and never twice, nor where somebody has their name', () => {
    expect(nextCharacter('settler', [])).toBe('halloran');
    expect(nextCharacter('settler', [{ name: 'Halloran', character: 'halloran' }])).toBe('quill');
    expect(nextCharacter('settler', [{ name: 'Halloran', character: null }, { name: 'Anyone', character: 'quill' }])).toBeNull();
  });

  it('mind some things twice as much as others do, and some that nobody else does', () => {
    expect(worthOf('halloran', 'paid', 0, 'here', [])).toBe(2 * worthOf('ione', 'paid', 0, 'here', []));
    expect(worthOf('quill', 'cruel', 0, null, [])).toBeLessThan(0);
    expect(worthOf('marrow', 'cruel', 0, null, [])).toBe(0);
    // Tamsin thinks better of whoever beats them off.
    expect(worthOf('tamsin', 'stood', 0, 'here', [])).toBeGreaterThan(0);
    expect(worthOf('tamsin', 'stood', 0, 'here', [memory('stood', 10)])).toBe(0);
  });

  it('count the ships of one fight only so far, and good they only hear of once in a while', () => {
    const memories: Memory[] = [];
    for (let i = 0; i < 12; i++) memories.push(memory('ship', worthOf('ione', 'ship', i * 1000, 'here', memories), { at: i * 1000 }));
    expect(memories.reduce((sum, { worth }) => sum + worth, 0)).toBe(SHIPS_AT_MOST);
    expect(worthOf('ione', 'ship', ONE_FIGHT_MS * 2, 'here', memories)).toBeLessThan(0);
    const heard = [memory('carried', 3)];
    expect(worthOf('halloran', 'carried', HEARD_AGAIN_MS - 1, null, heard)).toBe(0);
    expect(worthOf('halloran', 'carried', HEARD_AGAIN_MS, null, heard)).toBeGreaterThan(0);
  });

  it('say how they stand and why, by what weighed most', () => {
    const memories = [memory('freighter', 10), memory('helped', 25), memory('failed', -5)];
    expect(reasonFor('friendly', memories, place)).toBe('You helped hold Karsis.');
    expect(reasonFor('wary', memories, place)).toBe('You said you would come, and did not.');
    expect(reasonFor('neutral', memories, place)).toBeNull();
    expect(feelingOf(GRUDGE_FROM)).toBe('grudge');
    expect(feelingOf(0, true)).toBe('grudge');
    expect(feelingOf(0)).toBe('neutral');
    expect(fadeRegard(80, REGARD_HALVES_MS)).toBeCloseTo(40);
    expect(fadeRegard(-80, 0)).toBe(-80);
  });
});

describe('letters', () => {
  const gaps: Partial<Record<Topic | 'yes' | 'no', readonly string[]>> = {
    warning: ['who', 'place'], alliance: [], relic: ['relic', 'price'], broke: ['price'], attack: ['why', 'price'], raiders: ['why', 'price'], take: ['why', 'relic', 'price'],
    over: [], lapsed: [], yes: [], no: [], study: ['relic'], read: ['relic', 'part'], setout: ['place', 'relic'], won: ['who', 'place', 'relic'], cost: ['place', 'price'], system: ['place', 'price'], paid: ['place', 'price'],
  };

  it('have no gap that nothing is known to fill, and are short', () => {
    for (const { who, topic, text } of everyLine()) {
      const may = gaps[topic as Topic] ?? ['place'];
      for (const [, gap] of text.matchAll(/\{(\w+)\}/g)) expect(may, `${who} on ${topic}: ${text}`).toContain(gap);
      expect(text.length, text).toBeLessThanOrEqual(170);
    }
  });

  it('read as they should once the gaps are filled', () => {
    for (const who of CHARACTER_IDS) {
      for (const topic of [...Object.keys(TOPIC_RANK), 'yes', 'no'] as (Topic | 'yes' | 'no')[]) {
        if (topic !== 'yes' && topic !== 'no' && !canWrite(who, topic)) continue;
        for (let turn = 0; turn < 3; turn++) {
          const text = letterText(who, topic, turn, { place: 'Karsis', who: 'Marrow', relic: 'the Crown', price: 200, why: grievance(memory('system', -30), place), part: 'The Long Watch' });
          expect(text, `${who} ${topic}`).not.toMatch(/\{|\}|undefined| {2}/);
          expect(text, `${who} ${topic}`).not.toMatch(/(^|[.?!] )the /);
        }
      }
    }
  });

  it('can all be written by whoever would have to', () => {
    for (const who of CHARACTER_IDS) {
      for (const topic of ['helped', 'freighter', 'done', 'warning', 'tide', 'den', 'alliance', 'system', 'relic', 'paid', 'broke', 'attack', 'over', 'failed'] as const) expect(canWrite(who, topic), `${who} ${topic}`).toBe(true);
      // Whoever goes after relics says when they set out and when they come for somebody's.
      for (const topic of ['setout', 'take', 'won'] as const) if (CHARACTERS[who].relics) expect(canWrite(who, topic), `${who} ${topic}`).toBe(true);
    }
    expect(canWrite('ione', 'study') && canWrite('ione', 'read') && canWrite('marrow', 'lapsed') && canWrite('marrow', 'cost') && canWrite('quill', 'cruel')).toBe(true);
  });

  it('ask for one thing, with two answers, and say what it costs where it costs something', () => {
    for (const answers of Object.values(ANSWERS)) for (const answer of answers) expect(answer.length).toBeLessThanOrEqual(14);
    for (const topic of [...COSTS, ...THREATS]) expect(ANSWERS[topic], topic).toBeDefined();
    for (const { topic, text } of everyLine()) if (COSTS.has(topic as Topic)) expect(text, text).toContain('{price}');
    const letter: Letter = { id: 1, from: 'p', name: 'Ione', at: 0, topic: 'den', text: '', system: 'here', until: 100, answer: null, read: false };
    expect(canAnswer(letter, 99)).toBe(true);
    expect(canAnswer(letter, 100)).toBe(false);
    expect(canAnswer({ ...letter, answer: 1 }, 0)).toBe(false);
    expect(canAnswer({ ...letter, topic: 'helped' }, 0)).toBe(false);
  });

  it('come seldom: never to somebody new, never close together, and never more than a few in an evening', () => {
    expect(mayWrite([], 0, LETTERS_FROM_MS - 1)).toBe(false);
    expect(mayWrite([], 0, LETTERS_FROM_MS)).toBe(true);
    const now = 100 * HOUR;
    expect(mayWrite([now - LETTER_GAP_MS + 1], 0, now)).toBe(false);
    expect(mayWrite([now - LETTER_GAP_MS], 0, now)).toBe(true);
    const evening = Array.from({ length: LETTERS_AN_EVENING }, (_, i) => now - (i + 1) * LETTER_GAP_MS);
    expect(mayWrite(evening, 0, now)).toBe(false);
    expect(mayWrite(evening, 0, now + EVENING_MS)).toBe(true);
  });
});
