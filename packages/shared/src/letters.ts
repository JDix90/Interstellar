import type { CharacterId, Memory } from './characters.ts';
import { relicKind } from './relics.ts';

// What the characters among the computer's pilots write, and how seldom. Every
// letter is about something that has just happened and that its writer could
// know of. Some ask something, with two answers at most; not answering costs
// nothing. Letters are kept to be read later and never get in the way.

export type Topic =
  | 'helped' | 'freighter' | 'done' | 'read' // thanks
  | 'warning' // somebody's ships on their way
  | 'tide' | 'den' | 'study' // requests
  | 'alliance' | 'cost' // offers
  | 'system' | 'relic' | 'paid' | 'broke' | 'cruel' // complaints
  | 'attack' | 'raiders' | 'take' // what somebody with a grudge means to do
  | 'over' | 'failed' | 'setout' | 'won' | 'lapsed'; // news

/** Which are sent first, when several could be: what somebody has to know before what is nice to. */
export const TOPIC_RANK: Record<Topic, number> = {
  attack: 9, raiders: 9, take: 9, warning: 8, tide: 7, system: 6, relic: 6, paid: 6, broke: 6, cruel: 5, alliance: 5, over: 4, lapsed: 4, den: 4, study: 4, cost: 4, helped: 3, done: 3, read: 3, failed: 3, freighter: 2, setout: 2, won: 1,
};

/** The two answers there are, the one that agrees first. Null where there is nothing to answer. */
export const ANSWERS: Partial<Record<Topic, readonly [string, string]>> = {
  tide: ['I’ll come', 'Not now'],
  den: ['I’ll come', 'Not now'],
  study: ['Let them', 'Not now'],
  alliance: ['Agree', 'No'],
  cost: ['Agree', 'No'],
  system: ['Make it right', 'Leave it'],
  relic: ['Make it right', 'Leave it'],
  paid: ['Make it right', 'Leave it'],
  broke: ['Make it right', 'Leave it'],
  attack: ['Make it right', 'Leave it'],
  raiders: ['Make it right', 'Leave it'],
  take: ['Make it right', 'Leave it'],
};

/** What is asked for in credits by whoever agrees. */
export const COSTS: ReadonlySet<Topic> = new Set<Topic>(['cost', 'system', 'relic', 'paid', 'broke', 'attack', 'raiders', 'take']);
/** What says what its writer means to do about something, rather than only that they mind. */
export const THREATS: ReadonlySet<Topic> = new Set<Topic>(['attack', 'raiders', 'take']);

/** One letter, as it is kept and as whoever it is for is sent it. */
export interface Letter {
  /** Counts up from 1 for each player. */
  id: number;
  /** The character who wrote it, by the id of their pilot, and the name they had. */
  from: string;
  name: string;
  at: number;
  topic: Topic;
  text: string;
  system: string | null;
  /** What agreeing costs, in credits. */
  price?: number;
  /** Until when it can be answered, if there is anything to answer. */
  until: number | null;
  /** What was answered: 0 agreed, 1 did not. */
  answer: 0 | 1 | null;
  /** What its writer said to that. */
  reply?: string;
  /** Set where somebody has said they would come: whether they have. */
  promise?: 'open' | 'kept' | 'failed' | 'void';
  read: boolean;
}

/** How many a player has kept for them. */
export const LETTERS_KEPT = 20;
/** No letter comes this soon after another, and no more than so many in an evening. */
export const LETTER_GAP_MS = 45 * 60_000;
export const LETTERS_AN_EVENING = 2;
export const EVENING_MS = 6 * 3_600_000;
/** Nobody new is written to for this long. */
export const LETTERS_FROM_MS = 30 * 60_000;
/** What happened longer ago than this is not written about any more. */
export const LETTER_STALE_MS = 30 * 60_000;
/** How long there is to answer, unless what is asked is over sooner. */
export const ANSWER_MS = 24 * 3_600_000;
/** How long somebody who has said they will come to a den has to do it. */
export const PROMISE_MS = 45 * 60_000;

/** How many steps at most a den is from something of whoever is asked to go for it. */
export const DEN_ERRAND = 4;

/** Whether there is something to answer about a letter, still. */
export const canAnswer = ({ topic, answer, until }: Letter, now: number): boolean => ANSWERS[topic] !== undefined && answer === null && (until === null || until > now);

/** Whether a player can be written to now, going by when they last were. */
export function mayWrite(sent: readonly number[], createdAt: number, now: number): boolean {
  if (now - createdAt < LETTERS_FROM_MS) return false;
  const evening = sent.filter((at) => now - at < EVENING_MS);
  return evening.length < LETTERS_AN_EVENING && evening.every((at) => now - at >= LETTER_GAP_MS);
}

/** For this long after a letter, the last one of the evening is left for what happens, and not used up on what could as well wait. */
export const KEPT_BACK_MS = 2 * 3_600_000;
/** Whether what a character could ask or offer is worth the last letter of an evening all the same. */
export const pressing = (topic: Topic): boolean => TOPIC_RANK[topic] >= TOPIC_RANK.alliance;

/** What a grudge is about, as the end of "For ...". */
export function grievance({ deed, system, relic }: Memory, place: (system: string) => string): string {
  const where = system === null ? 'my system' : place(system);
  switch (deed) {
    case 'system': return `taking ${where}`;
    case 'relic': return `taking ${relic ? lower(relicKind(relic).name) : 'what I had carried home'}`;
    case 'paid': return `the raiders you paid to come to ${where}`;
    case 'broke': return 'breaking our alliance';
    case 'ship': return `my ships at ${where}`;
    case 'cruel': return 'what your governor does to people';
    case 'turned': return `what you did at ${where}`;
    case 'failed': return 'saying you would come, and not coming';
    default: return 'what you have done';
  }
}
const lower = (name: string) => name.replace(/^The /, 'the ');

type Lines = Partial<Record<Topic, readonly string[]>> & { yes: readonly string[]; no: readonly string[] };

const LINES: Record<CharacterId, Lines> = {
  halloran: {
    helped: [
      'I have the count from {place}: what came, what was lost, what was not. Without you the last column would be empty. It is written down.',
      '{place} is still on my books tonight. That is your doing. I keep a page for people like you. It is a short page.',
    ],
    freighter: [
      'My freighter came in late to {place}, and full. The crew say your ships were there. I have written it down. I write everything down.',
      'Somebody lost a cargo near {place} today, and it was the raiders. Thank you. The crew want to paint your name on the hold.',
    ],
    done: ['The den at {place} is gone. My crews slept last night, all of them, first time since spring. Entered, in ink.'],
    warning: [
      '{who} has ships on the way to {place}. My freighters passed them. I thought you would want to know before they got there.',
      'One of my crews counted {who}’s ships going by, and they were heading for {place}. They count everything. I taught them.',
    ],
    tide: [
      'The Tide has {place} on its list. I have moved what I can. I cannot move the people. Would you come?',
      'They say it is coming to {place}. I have the sums in front of me and they do not work without your ships.',
    ],
    den: [
      'There is a den at {place}, and my freighters go right by it. I know to the crate what is in them. Would you see to it?',
      'I build, I do not fight. But somebody has to do something about the den at {place}, and you are good at it.',
    ],
    alliance: [
      'I have gone back through the book and I cannot find a line against you. That is rare. Shall we put it on paper?',
      'Your ships and mine keep meeting on the same lanes. I would rather we were on the same side of the page.',
    ],
    system: [
      'You have {place} now. I built that city from the ground. {price} credits would not cover it, but it would say you know what you took.',
      'I have had to cross out {place}. I do not like crossing things out. {price} credits, and I will call it a sale.',
    ],
    relic: ['You took {relic}. I never knew what it was worth, so I cannot tell you what you owe. Let us say {price} credits.'],
    paid: [
      'One of the raiders at {place} talked. Your money, my people. I have it written down with the date. {price} credits, or it stays there.',
      'I know who paid for {place}. I have paid for many things, but never for that. {price} credits would be a start.',
    ],
    broke: ['We had it on paper. I have the paper here. {price} credits, and I will put it away and not look at it again.'],
    attack: [
      'For {why}. I have added it up and you are behind. I will collect from one of your outer systems. {price} credits and we are square instead.',
      'I do not do this often. For {why}, I am taking something back from one of your outer systems. Or {price} credits, and I close the book.',
    ],
    over: ['That is that. The page is balanced. I would rather not open it again.'],
    failed: [
      'You said you would come to {place}. I had written it down.',
      'I kept a berth open for you at {place}. It is still open. It does not matter now.',
    ],
    won: ['{who} has {relic} at {place} now. Everyone on the lanes is talking about it. I thought you would rather hear it from me.'],
    yes: ['Good. I have written it down.', 'Entered. Thank you.'],
    no: ['I understand. It costs nothing to ask.', 'Noted. No hard feelings.'],
  },
  ione: {
    helped: [
      'I was not ready for what came to {place}, and you were there. I keep thinking about how quiet it went afterwards. Thank you.',
      '{place} still stands, and so do my notes. I would have gone back in for them. You saved me finding out if that was wise.',
    ],
    freighter: [
      'My freighter says you drove the raiders off at {place}. There were four boxes of readings aboard under the ore. You have no idea.',
      'Thank you for {place}. They would have thrown my instruments out of the lock to make room.',
    ],
    done: ['You cleared the den at {place}. I went in after. They had been sleeping next to something older than the whole lane and hung washing on it.'],
    read: [
      'I have read {relic}, every mark I could find. Here is one thing you did not have: “{part}”. I do not like how it fits with the rest.',
      'Three hours with {relic}, and I was told to go home twice. This part is for you: “{part}”. Read it somewhere with the lights on.',
    ],
    warning: [
      'I watch the lanes at night. {who}’s ships are going toward {place}, and they have not got their lamps on.',
      'This is not about relics, for once. {who} is on the way to {place}. I thought somebody should say.',
    ],
    tide: [
      'The tremor points at {place}. I have read enough to know I cannot stop it by reading. Will you come?',
      'It is coming to {place}. I want to see it up close and I do not want to be alone when I do.',
    ],
    den: [
      'There is a den at {place} and there is something I need to look at behind it. I am better with lamps than with guns. Could you?',
      'Raiders at {place}. They shoot at my Cutters before we can say what we are there for. Would you have a word with them?',
    ],
    study: [
      'You have {relic}. I only want to read it. I will bring my own light and I will not touch the lever, if there is one.',
      'I know where {relic} is, and I know it is yours. An hour with it. I will tell you what I find.',
    ],
    alliance: [
      'I trust about four people, and two of those are instruments. I would like to add you. An alliance, if you will have it.',
      'You ask the same questions I do. I would rather we asked them together. Will you ally with me?',
    ],
    system: [
      'You took {place}. My whole survey was there. {price} credits buys a new set of instruments. It does not buy the readings.',
      '{place} was not much, but it was where I listened from. {price} credits, and I will listen from somewhere else.',
    ],
    relic: [
      'You took {relic}. I was halfway through it. {price} credits if you like, but it is the other half I want.',
      'I had {relic} for so short a time. I still hear it. {price} credits, and I will try not to think about who has it.',
    ],
    paid: ['The raiders at {place} said your name. I did not know people really did that. {price} credits, and I will try to forget that I do now.'],
    broke: ['I told you things I have not told anyone, and then you broke with me. {price} credits is only the part that can be counted.'],
    attack: [
      'For {why}. I have never done this before, so I am telling you first. I am coming for one of your outer systems. {price} credits would stop me.',
      'I have thought about {why} for longer than is good for me. I am going to take one of your outer systems. {price} credits, and I will go back to my notes.',
    ],
    take: [
      'For {why}. I am coming to take {relic} back. I am telling you because that is how I would want to be told. {price} credits would buy some time.',
    ],
    over: ['It is done. It did not help. I am going back to work.'],
    failed: [
      'You said you would come to {place}. I left the light on for you longer than was clever.',
      'I waited for you at {place}. There is an entry in my notes that just says the time, eleven times.',
    ],
    setout: [
      'I am going to {place}, where {relic} is. If I do not write, somebody should go and see what it says.',
      'I have found out where {relic} rests. {place}. I leave tonight. Come too, or race me, but do not tell me I am imagining it.',
    ],
    won: ['I have {relic}. It is at {place}, in the next room. It is not humming. I keep going in to check that it is not humming.'],
    yes: ['Thank you. I have already packed.', 'Oh, good. I thought you would say no.'],
    no: ['I understand. I will keep asking, though. I always do.', 'That is fair. I will still wonder about it.'],
  },
  tamsin: {
    helped: [
      'You fought for {place} when you did not have to. I saw it. I do not say thank you often, so read this twice.',
      '{place} held. I have fought beside worse, and most of them wanted paying.',
    ],
    freighter: [
      'You shot raiders off my freighter at {place}. I owe you one. I do not like owing.',
      'Raiders, at {place}, on my freighter. And then you. Good shooting.',
    ],
    done: ['You cleared {place}. I watched some of it. You take your turns wide, but you finish what you start.'],
    warning: [
      '{who} is going for {place}. I would want to be told. So I am telling you.',
      'Get somebody to {place}. {who} is on the way, and has not said so. I hate that.',
    ],
    tide: [
      'The Tide wants {place}. It cannot have it. Come and stand with me.',
      'I have never lost a fight I chose. I did not choose this one. {place}, before it gets there. Will you come?',
    ],
    den: [
      'There is a den at {place}. I could do it myself. I want to see how you do it.',
      'Raiders at {place}, and I am busy. Take the den. The bounty is yours.',
    ],
    alliance: [
      'You hit hard and you keep your word. I would rather have you beside me than in front of me. Allies?',
      'I have been thinking about fighting you, and I decided it would be a waste. Ally with me instead.',
    ],
    system: [
      'You took {place}. It was a good fight, and I still want it back. {price} credits and I will look somewhere else.',
      '{place} was mine this morning. Enjoy it. Or send {price} credits, and enjoy it in peace.',
    ],
    relic: ['You have {relic}. I bled for it. {price} credits, or I come and take it.'],
    paid: ['You paid raiders to go to {place}. If you want to fight me, fight me. {price} credits for the insult.'],
    broke: [
      'You gave me your word and then you took it back. I have left people for dead over less. {price} credits, and I will try to be better than that.',
    ],
    attack: [
      'For {why}. I am coming for one of your outer systems. You have ten minutes more than I would have got. Or {price} credits, now.',
      'I said I would answer {why}, and here it is. One of your outer systems. Be there, or send {price} credits.',
    ],
    take: [
      'For {why}. I am coming for {relic}. Put your best ships in front of it. I want this to be worth it. Or {price} credits.',
    ],
    over: [
      'Done. We are even, and I do not carry things. Your move, if you want one.',
      'That was for before. There is nothing left over. Good evening.',
    ],
    failed: [
      'You said you would be at {place}. You were not. I do not care about the fight. I care that you said it.',
      'I looked for your ships at {place}. Do not tell me you will come unless you will.',
    ],
    setout: [
      'I am going for {relic}, at {place}. I am telling you so that nobody can say I sneaked. Beat me there if you can.',
    ],
    won: ['I have {relic}. It is at {place}, and everybody is welcome to try.'],
    yes: ['Good. I will hold you to it.', 'Right answer.'],
    no: ['As you like. I asked once.', 'Honest, at least.'],
  },
  quill: {
    helped: [
      'The people of {place} watched your ships stay when they could have left. They are going to name something after you. I am sorry in advance. It may be a goat.',
      'You held {place} with us. The children here are playing at being you. You always win.',
    ],
    freighter: [
      'That freighter at {place} was carrying the winter stores. There is a town eating tonight that does not know your name. I have told them.',
      'You saved our freighter at {place}. The pilot cried, and then asked me not to tell you. I am telling you.',
    ],
    done: ['They have opened the windows at {place}. That is all. They had not been opened since the den came. I thought you should know.'],
    warning: [
      'People at the last stop saw {who}’s ships going toward {place}. They asked me to tell you. They like you.',
      '{who} is on the way to {place}. I do not think they mean to visit.',
    ],
    tide: [
      'They say the Tide is coming to {place}. Nobody here will leave. I have asked. Would you come and stand with them?',
      '{place} has stopped singing in the evenings. They know it is coming. It would help them to see your ships.',
    ],
    den: [
      'The raiders at {place} take a little from everyone, every week, and everyone is tired. You could end it. I cannot.',
      'I have friends near {place} who have not had a quiet night in a year. There is a den. Would you?',
    ],
    alliance: [
      'People here talk about you as though you were from here. I think we should make it official. Allies?',
      'I asked around about you, and I liked what I heard. Shall we look after each other?',
    ],
    system: [
      'You took {place}. They had asked to be with me. {price} credits would rebuild the school, and I will tell them it came from you.',
      '{place} did not choose you. I hope you will be good to them. {price} credits would be a beginning.',
    ],
    relic: ['{relic} was not mine, really. It belonged to the people I kept it with. {price} credits would mean something to them.'],
    paid: ['Somebody paid raiders to go to {place}, and somebody said it was you. I told them you would not. {price} credits, and I need not take it back.'],
    broke: ['I had told everyone we were friends. I have had to go round and tell them again. {price} credits, and I will say it was a misunderstanding.'],
    cruel: [
      'They told me about your governor at {place}. I would like to hear it is not true.',
      'A family got out of {place} last night and came here. They told us what your governor does. You could change it with one word.',
    ],
    attack: [
      'For {why}. People here will not let it pass, and neither will I. We are coming to one of your outer systems. {price} credits to those you hurt, and we will stay home.',
    ],
    over: ['It is finished. I did not enjoy it, and I do not think anybody did. Let us not do that again.'],
    failed: [
      'They were watching the sky at {place} for you. I said you must have been held up.',
      'You said you would come to {place}. They had baked.',
    ],
    won: ['{who} has taken {relic} to {place}. People on the way came out of their houses to see it go by. None of them could say why.'],
    yes: ['I will tell them. They will be so glad.', 'Thank you. I knew you would.'],
    no: ['I understand. I will find another way.', 'All right. They will not hear it from me.'],
  },
  vesper: {
    helped: [
      'You stood at {place} until it was over. Most people stand until it looks at them. I know what that costs.',
      '{place} has its lamps on tonight. You cannot imagine what it is to see that from outside. Thank you.',
    ],
    freighter: [
      'My freighter came home from {place}. Things do not always come home. I sat and looked at it for a while.',
      'They tell me you were at {place} when the raiders were. I am glad you were the one who was there.',
    ],
    done: ['The den at {place} is empty. I went to look. They had kept a lamp burning in the back. I do not know who for.'],
    warning: [
      '{who}’s ships are going to {place}. It is only people, this time. But you should know.',
      'Something is moving toward {place}. I was afraid of what it was. It is only {who}.',
    ],
    tide: [
      'It is coming to {place}. I know how it goes: the quiet, then the clicking, then the quiet. Stand with me there?',
      '{place} next. I was not with my own people when it came for them. I will be there this time. Will you?',
    ],
    den: [
      'There are raiders at {place}. They are the small kind of trouble. I keep my ships for the other kind. Could you?',
      'I would like {place} to be safe before the next tremor. There is a den. I cannot be everywhere. I have tried.',
    ],
    alliance: [
      'When it comes for you, I will be there. I would do it anyway. But I would rather do it as your ally.',
      'I had allies once. They are part of it now, I think. I would like to have some again.',
    ],
    system: [
      'You took {place}. I have lost places before, and to worse than you. {price} credits would help the ones who left.',
      '{place} is yours now. Keep its lamps on. Or keep them off. I have never decided which. {price} credits for those who had to go.',
    ],
    relic: ['You have {relic} now. Be careful with it. Something will come looking. {price} credits, and I will not say it was my idea.'],
    paid: ['You sent raiders to {place}. There is enough coming for us all without paying for more. {price} credits. Please.'],
    broke: ['I have been left before. I did not think it would be you. {price} credits, if you want it to be as though it had not happened.'],
    attack: [
      'For {why}. I am coming to one of your outer systems. I am not angry. I have just run out of other things to do about it. {price} credits would be one.',
    ],
    over: ['That is the end of it. I have put it with the other things that are over.'],
    failed: [
      'You said you would come to {place}. I looked for you, in the quiet before. It is a long quiet.',
      'I did not see you at {place}. I am only glad you are not one of the ones I did see.',
    ],
    won: ['{who} has {relic} at {place}. Did you feel it move? I woke up. I think a lot of us did.'],
    yes: ['Good. It is easier with somebody there.', 'Thank you. Keep your lamps low until then.'],
    no: ['I understand. Stay far away from it, then.', 'No. I would say that too, if I could.'],
  },
  marrow: {
    helped: [
      'You helped me at {place} and did not send a bill. Are you feeling all right? I owe you one. Do not wait too long to ask.',
      '{place} is still mine, and that is partly you. Most people would have waited to see who won. I would have.',
    ],
    freighter: [
      'You saved my freighter at {place}. Between us, it was insured. But do not think I did not notice.',
      'My cargo came in from {place} because of you. I will not say what was in it. You would want a share.',
    ],
    done: ['The den at {place} is gone, and I had paid them through to the end of the month. Never mind. It was worth it to watch.'],
    warning: [
      '{who} has ships going to {place}. No charge for that one. The next one, we will see.',
      'I hear things. {who} is on the way to {place}. You did not hear it from me.',
    ],
    tide: [
      'The Tide is coming to {place} and it does not take money. I have tried. Would you come?',
      'I have a problem at {place} that I cannot buy my way out of. You know the one. Come, and I will remember it.',
    ],
    den: [
      'The den at {place} has put its prices up. I do not care for that. Break it, and keep whatever is inside.',
      'I have an arrangement with most dens. Not {place}. Would you explain to them what they are missing?',
    ],
    alliance: [
      'An alliance, until the next Tide. I do not do longer. When it is over we look at it again, like grown people.',
      'You are more use to me friendly than not, and I think it goes both ways. Until the next Tide. Yes?',
    ],
    cost: [
      'I paid the den at {place} not to look my way. Now they look your way. {price} credits, and they look nowhere at all.',
      'The raiders at {place} take money, if one asks nicely. I have asked. Put in {price} credits, and they leave you alone too.',
    ],
    system: [
      'You took {place}. Fine. Business. {price} credits for what was in the stores and there is nothing between us.',
      'I liked {place}. I liked what it paid. {price} credits and I will like something else.',
    ],
    relic: ['You have {relic}. I had a buyer. {price} credits, and I will tell the buyer something nice about you.'],
    paid: [
      'You paid raiders to go to {place}. I respect that. I also know what it costs. {price} credits, and we have both learned something.',
    ],
    broke: ['We had terms. I keep to mine, which surprises people. {price} credits, and I will not tell the next one what happened to the last one.'],
    attack: ['For {why}. Nothing personal. I am taking one of your outer systems to cover it. {price} credits is cheaper.'],
    raiders: [
      'For {why}. I know a den near you that owes me a favour, and I am going to ask for it. {price} credits, and I forget their address.',
      'I have been patient about {why}. Some friends of mine will call on you soon. They are not good guests. {price} credits and they stay home.',
    ],
    take: ['For {why}. I am coming for {relic}. I have thought about what it is worth, and it is worth this. {price} credits and it is not.'],
    over: ['There. Paid in full. I never stay angry, it is bad for trade.'],
    failed: [
      'You said you would come to {place}. I had told people. Now I have to tell them something else, and I am running out of something elses.',
      'A promise is a kind of money, you know. Yours bought a little less today. {place}, if you have forgotten.',
    ],
    setout: ['I am off to {place} for {relic}. I tell you because we are friends, and because you would find out. Do not get any ideas. Or do, and we will talk price.'],
    won: ['I have {relic} now, at {place}. It is not for sale. That is a sentence I have never said before.'],
    lapsed: [
      'There was the Tide, and here we are. That is our alliance done, as agreed. No hard feelings. You were good to have around.',
      'Time is up on our alliance. I said until the Tide, and I keep my terms. We might do it again some time.',
    ],
    yes: ['A pleasure, as always.', 'Done. You have a head for this.'],
    no: ['Worth asking. It is always worth asking.', 'Then the price was wrong. Noted.'],
  },
};

/** What goes in the gaps of a letter. */
export interface Words {
  place?: string;
  who?: string;
  relic?: string;
  price?: number;
  why?: string;
  part?: string;
}

/** Whether a character has anything to say about something. */
export const canWrite = (who: CharacterId, topic: Topic): boolean => LINES[who][topic] !== undefined;

/** The ways a character has of saying something: `turn` counts the letters a player has had, so that they seldom read one twice. */
export function letterText(who: CharacterId, topic: Topic | 'yes' | 'no', turn: number, words: Words = {}): string {
  const lines = LINES[who][topic]!;
  const text = lines[turn % lines.length]!.replace(/\{(\w+)\}/g, (_, key: keyof Words) => String(words[key] ?? ''));
  return text.replace(/(^|[.?!] )the (Lantern|Anvil|Crown|Compass|Anchor)/g, (_, before: string, name: string) => `${before}The ${name}`);
}

/** Every line there is, for checking. */
export const everyLine = (): { who: CharacterId; topic: string; text: string }[] =>
  (Object.entries(LINES) as [CharacterId, Lines][]).flatMap(([who, lines]) => Object.entries(lines).flatMap(([topic, texts]) => texts.map((text) => ({ who, topic, text }))));
