# The Long Tide: product design and tracker

What this stage of the game is for, what was there before it, what was decided, and how far it has got. The rules themselves are in the [README](../README.md); the decisions that stand are in [CLAUDE.md](../CLAUDE.md). How to play-test it is in [PLAYTEST.md](PLAYTEST.md).

## What it is for

A player should go from *my ship*, to *my foothold*, to *my empire*, to *our galaxy*, and have a reason to come back at each. What makes this game its own is that the same person flies the ships, runs the empire, and shares a galaxy that goes on without them. The Tide is what gives all of it a point: it is why there is something to defend.

Principles for this stage:

1. **Preparing matters more than being there.** Nobody should need an alarm clock. Nobody is untouchable either.
2. **Only real events.** Nothing is staged for one player. If it is offered, it is happening, and someone else can get there first.
3. **Abilities, not percentages.** Something new should let a player do something they could not do.
4. **No new currency.** Credits, resources, trust and Renown already say what matters.
5. **One card, one voice.** What is dangerous comes first, then what is worth doing, then housekeeping.

## Baseline

As of `main` at `bef11e8`.

| Area | State | Notes |
|---|---|---|
| First steps, explanations, handbook, next goal | Built | Six steps, one card. After them it offers a single next goal at a time, and mostly "take another system" |
| Flying and fighting by hand, "Let them fight" with odds | Built | Sound; not touched here |
| Signals, derelicts, relics, scans, distance from home | Built | |
| Peoples: trust, gifts, alliances, joining, uprisings | Built, but ends early | Four gifts (160 credits) make any neutral people an ally, and after that there is nothing left but to annex them |
| Mines, farms, freighters, Riggers, stations, upkeep | Built | |
| Raids on freighters and on what is built | Built | Only the owner is told, so nobody else has a reason to help |
| Standing orders, batteries, watch, sieges | Built | The watch comes round every 144 seconds in the quick game, which is no help to someone asleep |
| The Tide, wild systems, wrecks, Renown | Built | Its panel is one paragraph of text. Before the tremor it says nothing about whether you are ready |
| Chronicle: "Everyone" and "Yours" | Built | "Yours" is filtered from the public history, so raids, builds and trade are not in it |
| "While you were away" | Partly | A flat list of the last 20 kinds of news, told once. Refreshing the page before reading it loses it, nothing in it can be clicked, and it does not say what to do |
| Great works | Built | Gate, lighthouse, great yard |
| Story, the Heart, seasons | Built, off by design | `GALAXY_SEASONS`; stays off |
| Computer pilots, admin controls, pause | Built | Play only while a person does |

The separate fixes from the consultant's play test (directions at signals, covered buttons, lost camera, build previews, combat readouts, guide order, chronicle tabs) are all merged. They were checked again here and not redone.

### What happens to someone who is away

Measured, not guessed: an empire of eight systems, left for 48 hours of game time at the quick pace with the usual slow Tide (`npm run away`).

| | Before | |
|---|---|---|
| | Prepared: two batteries a system, eight ships on Relieve | Exposed: no batteries, eight ships on Guard at home |
| Systems kept | 8 of 8 | 7 of 8 |
| Ships lost | 0 to 1 | 0 |
| Works out of action at the end | 0 | 3 to 4 |
| Credits | 150 → **5,000** | 150 → **5,000** |

What protects them already: a Tide strikes at most a third of what a pilot holds; raiders damage but never destroy; raids on works come a third as often; unrest and governors wait; computer pilots leave them alone; being away uses nothing up; the clock stops with the server; orders to Relieve go on working.

Gaps found:

1. **A person can take everything in minutes.** A siege lasts until the next watch: 12 to 156 seconds in the quick game. Cutting the supply line is quicker still: 20 seconds later the system is dark, and falls like a free one.
2. **Being away pays in full.** Income stops at half a store, but the bounties for raiders that batteries shoot down do not, so everyone comes back to 5,000 credits.
3. **Freighters are robbed as often as ever**, about 27 times an hour, which is only noise to someone who is not there.

## Decisions

| | Decision | Why |
|---|---|---|
| 1 | Nobody can take a supplied system from a pilot who is away in less than a day of game time (`AWAY_NOTICE_MS`), and reserves last as long | A day covers everyone's evening, whatever the time zone, with nothing to set. It is a notice, not a shield: ships and batteries there can still be destroyed, and the system falls when the day is up |
| 2 | It starts 10 minutes after they leave, and is settled as a siege begins: one already under way is not touched, and coming back does not shorten one | Logging off never gets anyone out of a fight, and nobody is worse off for looking in |
| 3 | Bounties earned by defences while away stop where income does, at half a store | Otherwise being away is the best way to earn |
| 4 | The captain's log replaces "While you were away". It is kept by the server and stays unread until it has been read | A refresh must not lose the news, and a second device must not repeat it |
| 5 | Deeds are counted, and known for what they are: five callings, none exclusive, that change nothing but how a pilot is known | Recognition without a grind. Renown stays what it was |
| 6 | Dispatches are worked out from the live game each time, by the page, from what the server already tells everyone. There are no quests, stored or otherwise, and nothing to claim: the server pays for what is done, once, as it always did | They cannot go stale, be claimed twice or outlive what they are about |
| 7 | Peoples can be raided too, and ask for help | A real event with a loser, which gives diplomacy and protection something to do |
| 8 | Traders you have protected can become partners: a trust that gifts cannot buy. Their own freighter then flies to your capital | One tangible step past "ally" that is not annexing them |
| 9 | Prototypes are off unless `GALAXY_PROTOTYPES=on` | They have to earn their place |

## Milestones

Each can be tried by itself.

### A. Who we are, and what the Tide is

*Problem.* A new pilot is dropped on a map with a card that says "Fly your ship". The Tide is one paragraph.

*Done when:* a new pilot sees where they are and why it matters in under half a minute, can skip it with one press, and can see it again from the handbook; nobody returning is shown it. The Tide panel says which phase it is and for how long, how much of what you hold would stand by itself, what you can do about it, and afterwards what it left behind; what is a guess is called one. It gives away nothing about the story.

### B. The first fifteen minutes

*Problem.* The six steps are sound, but end on "The galaxy is yours to take", and then on whatever is next in the list.

*Done when:* the steps are told in three acts, each ending with what the pilot can now do; the last ends with what they have done, in real figures, and three different ways to go on; the next goal can be swapped for one of another kind; nothing it suggests contradicts the state of the game.

### C. An empire worth coming back to

*Problem.* See the gaps above.

*Done when:* the 48-hour comparison shows a difference that comes from preparing; a rival cannot take a supplied system from someone away in under a day; leaving during a siege changes nothing; coming back shows what changed, what is at stake and what to do, each with a way there; refreshing neither loses nor repeats it; an ordinary evening shows what it achieved.

### D1. Dispatches

*Done when:* freighters in trouble, signals, and raiders on their way to somewhere near can be found in one place, each saying where, what, how long and what for; each comes from a real event, ends when it does, whoever ends it, and pays once.

### D2. Partners

*Done when:* one people can be brought from wary, to ally, to partner by protecting them; partners send a freighter anyone can see and rob; attacking them, or failing them, says beforehand what it costs.

### E. The galaxy over time (prototypes, off by default)

- **E1.** Something to be recovered from where a Tide has been, that makes a loss a decision without making it a profit.
- **E2.** One great work that several people have a reason to share.
- **E3.** The story, the Heart and seasons played through by themselves, with what was found written down.

## Tracker

| Item | State |
|---|---|
| Baseline and this document | Done |
| A | Built, tested, played through at desktop and phone size |
| B | Built, tested, played start to finish by three scripted pilots |
| C | Built, tested, compared over 48 hours |
| D1 | Built, tested, played at desktop and phone size. Playing it by hand found that wardens won alone while a parked ship took the thanks: they now fight only beside somebody |
| D2 | Built, tested, seen on screen from ally to partner |
| E1, E2, E3 | Not started |
