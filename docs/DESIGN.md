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

*What came of it.* A rival with eight ships used to take all eight systems, the capital included, in the first hour and a half. Now the first falls after 25 hours. A prepared empire then keeps 7, 7 and 8 of its 8 systems in three runs, and an exposed one 5, 6 and 6. The figures are in [PLAYTEST.md](PLAYTEST.md). Everyone still comes back to credits (2,500, half a store), but not to a full one.

### D1. Dispatches

*Done when:* freighters in trouble, signals, and raiders on their way to somewhere near can be found in one place, each saying where, what, how long and what for; each comes from a real event, ends when it does, whoever ends it, and pays once.

### D2. Partners

*Done when:* one people can be brought from wary, to ally, to partner by protecting them; partners send a freighter anyone can see and rob; attacking them, or failing them, says beforehand what it costs.

### E. The galaxy over time (prototypes, off by default)

- **E1.** Something to be recovered from where a Tide has been, that makes a loss a decision without making it a profit.
- **E2.** One great work that several people have a reason to share.
- **E3.** The story, the Heart and seasons played through by themselves, with what was found written down.

*E1, as built: survivors.* When the Tide takes a system that has a city, some of its people get away and wait in the outskirts until the next tremor, in plain sight of anyone. Whoever stays beside them for 15 seconds takes them home: a city of theirs grows by a level, and the one that was left loses one. People are moved, never made, so nobody gains by giving a system up, and two friends gain nothing by it together. Taking the system back instead brings them home. So a loss leaves a choice: the people now, or the place, whose wardens are twice as tough. They show in Dispatches, in the Tide panel and in the system.

*E2, as built: the observatory.* A fourth great work. It sees what every signal is, and where the next Tide will come from, from the moment the one before is over. Everyone who brought at least 400 of anything shares the view with whoever holds it, and keeps it if the system changes hands. That is the reason to help with somebody else's, and to help defend it. Alone it can be built in full by one pilot, as the others can. It gives knowledge and no goods, and what it knows is sent only to those who share it.

*Before either is turned on for everyone:* somebody has to have played with them. For survivors, whether anyone goes, and whether 15 seconds beside a wreck's Breakers is a risk worth taking. For the observatory, whether knowing early changes what people do, and whether 400 is a fair share.

### What the audit of the long arc found

A whole season was played on a save of its own: found, shared, published, restarted in the middle, voted on, settled, and turned over into the next galaxy.

- **It works from end to end.** A fragment is published once and pays once. The Heart opens with the last, survives a restart, and takes no votes once it is settled. The next galaxy starts everyone with one ship and nothing held, and keeps names, paint, trims, sign-ins, past chronicles and, new here, what each pilot is known for. The log, pleas, partners, survivors and great works go with the old galaxy.
- **One real fault, now fixed: computer pilots stood in the way.** They counted as people who are about, so parts of the story were set aside for them, which they never pass on. The vote and the next galaxy waited for them too. They now have no part in it.
- **How much play the story takes**, by simulation, in things looked into (derelicts, worlds, beacons, signals, dens and wrecks) until all 24 are told:

| What pilots do | Alone | Two | Four, between them |
|---|---|---|---|
| A bit of everything | 80 | 91 | 102 |
| No fighting | 105 | 118 | 134 |
| Only fighting | 86 | 90 | 104 |
| Only scanning worlds | 237 | 240 | 259 |

  Nobody is shut out for how they play, which is what matters. At one or two a minute, somebody alone could tell all of it in an evening or two, and end the season for everyone who comes at weekends.

*Recommendation: keep it off until friends have played for a few weeks,* and then:

1. Turn it on for a fresh galaxy and never in the middle of one, since it ends in a new map.
2. Set a least length for a season, such as two weeks, before the Heart can open, so that one keen pilot cannot end it in a weekend.
3. Let survivors and partners pass on a fragment now and then. They have a reason to know something, and it would lead people from this stage into the story without a word of explanation.
4. Say in the opening that galaxies end, once they do. It says nothing of it now, on purpose.

## What depends on what

- C's log carries the news of D and E; D's pleas need the trust and raids that were there before. Nothing in A or B needs anything later.
- D1 and D2 can be turned off together with `GALAXY_DISPATCHES=off`. E1 and E2 are off unless `GALAXY_PROTOTYPES=on`. E1 is listed by D1's dispatches, and is in the Tide panel without them.
- Saves gain two tables and two columns by themselves the first time they are opened (`logs`, `pleas`, `accounts.tally`, `wild.survivors`). A save that has been opened by this version should not be opened by an older one.
- `PROTOCOL_VERSION` is 51, so pages that are open reload.

## Afterwards: ruling by fear, and finding the shipyard

Two notes from play testing, built on top of this stage.

- **Problem.** Every governor was purely good, so appointing one was no decision. And a shipyard could be built anywhere with a spaceport, but nothing on the way there said so.
- **Cruel governors** trade something large now for trouble later: twice the resources, free Cutters, or a conquered system that stays quiet. They bring resources and ships, not credits, since credits are to come from exploring and fighting. They do nothing for whoever is away, or the best move would be to appoint one and leave.
- **The resistance** reuses what is there: its ships are a raid (`Raid.rebels`), so they are seen coming, fought by hand or left to fight, and answered by ships on Relieve, as raiders are. Losing to it is the rising there was before.
- **Left for later.** Other pilots helping a resistance.
- **To watch.** Whether 15 minutes before the first resistance is long enough to be worth the price, and whether beating it again and again is a plan rather than a chore. The numbers are first guesses (`CRUEL_GROWS`, `RESISTANCE_FROM`, `RESISTANCE_BROKEN`, `helpersFor`).

## Afterwards: a queue, scans that matter, raiders of five levels, and an entrance

Four more notes from play testing.

- **A queue is a queue.** A yard builds one ship at a time, Riggers included, and the rest wait, marked so. A flagship has a slip of its own.
- **Scanning comes before building.** It was something to do once for a little Renown. Now a world has to be scanned before anything new goes up on it, and a scan can turn up rich ground, a cache, or raiders who were hiding there (`finds.ts`). One press does all of a system, so that it is a decision and a small risk, not a chore. The main world needs none, so a system just taken by force can still be put to use at once.
- **Raiders of five levels.** Five or six Cutters beat eleven raiders because every raider was much the same. There are now five levels of each of the five kinds, seen in their size, spikes and lit bars, and all kinds fly from the start. A large squadron draws in fewer of them than it did, but better ones, and their levels go up with the distance from home and the size of the empire.
- **An entrance, now and then.** A rush of stars for the first three systems, each signal, and the first sight of each relic. Everything else keeps the short fade, since what is seen every time is soon only a delay.

Fighting by hand, by a script that keeps its ships together and uses their specials: the share of systems cleared of their raiders, 40 fights each.

| Ships | | Near home | Frontier | Deep | Far |
|---|---|---|---|---|---|
| 5 Cutters | before | 95% | 88% | 73% | 13% |
| | now | 73% | 43% | 8% | 3% |
| 6 Cutters | before | 90% | 70% | 35% | 13% |
| | now | 80% | 55% | 35% | 8% |
| 8 of mixed kinds | now | 100% | 100% | 90% | 78% |

A person flies better than the script, so the figures are for comparing. What they show is that five Cutters no longer go everywhere, and that a fleet of different ships does.

## Afterwards: the relics, and what is told of them

Asked for: structures far larger and more impressive, a depth of story to discover, and allies able to study each other's. The branch is its own, on top of the one before.

- **Size and place.** They were a third the size and stood at the edge of the haven. They now stand in open space where ships can fly through them: between the Compass's rings, under the Anvil's hammer. Each has parts that move, lights that go about on it, and windows.
- **Five parts to each story**, found in different ways on purpose: seeing it, flying to what is written on it, one part that is told elsewhere, and the names of its keepers, which grow with this galaxy's own history. Reading takes a few seconds each and nothing has to be repeated.
- **What it is for.** Knowing a whole story lets whoever wields the relic wake it, for something nothing else can do. The power to go for one by force is what it was. The story is a second reason, open to someone who explores and never fights.
- **Allies.** Whoever holds the system decides who reads by whom they ally with. That is the gain from a neighbour with a relic.
- **The hint.** The five are the fittings of one harbour. None of the parts says so, or names the Tide. The line that does is only for whoever knows all five. It fits the story that is off by default, and gives away none of it.
- **What was left out:** that waking one should draw the Tide. It would have been the best of all for the mood, but it would fall on neighbours who had no say.

## Afterwards: the Tide arrives

The first Tide used to strike after 33 hours of the game running, and then every 37. Someone who plays an hour or two in the evening could go three weeks without seeing what the game is named after.

- **A clock that runs while somebody plays.** About three hours to a Tide. A shorter clock on the wall would have had Tides strike people who were asleep. With nobody there it stands still, and the notice a pilot who is away gets for a siege has its like here: struck once a day at most, and never more than three systems at a time. A galaxy that is always on can keep the old rhythm (`GALAXY_TIDE=clock`).
- **"Playing" means pressing, clicking or typing**, not a page left open. The page says so once a minute at most. The server decides everything else.
- **One Breaker first.** A new pilot meets one by itself, which a Cutter can beat, before the whole Tide comes. It can take something they built, so that it counts, but no system.
- **Seen before it is read.** The horn sounds two minutes before any message. Lamps go out, stars go out from one side, and the suns are covered. It has worked if somebody says "it's coming" before the game does.
- **Neat wreckage.** What the Tide leaves lies in rows, sorted by size. Nothing explains it.
- **What to watch.** Whether three hours is too often once somebody has a large empire, whether twenty minutes' warning is enough to get ships there, and whether anyone feels hurried by a clock they can stop by walking away.

## Afterwards: the swarm

A Breaker used to be a graceful pale fan, and six of them were six ships. The Tide has to be frightening to look at first, whatever it turns out to be for.

- **A mass, not a monster.** Each Breaker is the light in the middle of hundreds of small black things. The fear is in how many there are, how they move together, and that they go over everything. The references were the swarms of StarCraft and the Replicators of Stargate; the splinters, their light and the rows they lay things out in are the game's own.
- **It is only how a Breaker looks.** Same number of them, same hull, same guns, nothing in the messages or the save. A fight is as hard as it was. The light is where the Breaker is, and is the thing to aim at, and how many are left round it says how much of it is left.
- **Taken apart, not blown up.** This is the half that is meant to be unsettling in a different way: it is careful. The pieces are carried off in single file and laid out in rows, and nobody says why.
- **They stop.** All of them, at the same moment, before they turn and go. Nothing angry does that.
- **Nothing is hidden by it.** The wave lies under where ships fly, and rises only on the side away from whoever is looking. Heavy shots that land together are now marked no darker than one, as six at once painted over everything beneath them.
- **What to watch.** Whether it is frightening is for people to say. Whether a real phone keeps up: it has about a third as many, but has only been tried in a browser of that size.
- **It spreads.** A line with a dot said where the Tide was going. A stain that creeps along the lanes, forks and closes round a system says it is alive. It is drawn from the times already in the messages, so it is always as far along as the clock is, and it is only a picture: what it passes over is not harmed.
- **No roar.** A great many small things make a small sound. It is clicking, far off at first and from one side, then everywhere. It stops all at once rather than fading, because they do.

## Afterwards: worlds that fall

The Tide was said to ravage the galaxy, and only ever touched pilots. The answer could not be to take more from them, because a Tide must not feel like it keeps erasing progress.

- **It takes what is nobody's.** Two to four free worlds on its way, one by one, before it reaches anyone. You see it coming over the galaxy toward you, and what it does to those it reaches, while there is still time to get ready. It costs you nothing.
- **Nothing is asked.** No card asks for anything. A world in its way has a dotted ring on the map and a line in the Tide's panel. Only the next one says when on the map, and only the next one that a ship of yours can reach is among the dispatches. Saving one pays in Renown and in trust, for whoever wants to.
- **Left alone:** everybody's friends, relics, great works, worlds somebody has begun to win over or to take, peoples who hide (see below), and the easy worlds that new pilots need. One system in twenty at most is dark at a time, so a galaxy that nobody tends does not end up black.
- **It is what a wild system already was.** Same wardens, wreck and ring as a system of yours that fell, so there is nothing new to learn and nothing new in the save. The mark and the dark star stay until somebody takes it, so the map remembers each Tide.
- **By hand only.** "Let them fight" is not offered for saving one. It is the same as with Breakers round a wreck.
- **What to watch.** Whether dark worlds pile up in a small galaxy, where few people take systems back, and whether two to four is enough to feel like something is coming.

## Afterwards: voices

The galaxy had things to fight and things to build, and little to come upon. It was silent between fights, and every signal was one of six that a pilot had seen by the second evening.

- **Three rules for anything strange.** Show it and never explain it. It is always true. Knowing it lets you do something. The handbook says nothing of the number or the names.
- **Choices, not fights.** Four of the six new signals ask for a decision and two for something other than winning: keeping still, and giving chase. What you choose comes back to you ten minutes later, by name.
- **Logs are useful first.** Each says one thing about a real place near by that this pilot does not know yet. That is why they are worth reading, and why the mood in them is believed.
- **The number.** It stands at the foot of the Tide's panel with no word beside it, and goes down, one by one, when you next look after a Tide. It is worked out from what the Tide really took from everyone.
- **The names.** Heard only by staying where nothing makes you stay. Everybody who listens there at the same moment hears the same one, and some of them are people whose logs you can find. Very rarely it is your own, which nobody else hears. Then it waits, and reads no more.
- **The background says what is near.** It is quiet, made in code like every other sound, and mostly there to be missed: it goes a layer at a time as a Tide comes.
- **The door can cost a ship.** One in eight. The button says so before you press it, it never takes your only ship, and nothing makes you use it.
- **What to watch.** Whether people read what is said or press the first button. Whether anybody notices the number without being told. Whether the background is turned off after an hour.

## Afterwards: knowing when to leave

A prepared empire used to keep its systems and lose its fleet, because ships that nobody flew fought to the last. They now leave a battle they cannot win.

- **Only when nobody is flying.** By hand nothing changes: there is no new button, and no ship leaves by itself. An order to break off by hand was thought about and left out, as one more thing to manage in the middle of a fight.
- **It still costs half.** Letting them fight stays the worse choice. A ship on its own fights to the end.
- **Two older faults made it worse than it looked.** Ships waiting in formation at the edge had their back rows out in the outskirts, where they took no part in the battle: always, with eight or more. And ships on Relieve flew one by one into a fleet far too strong for them if raiders were robbing a freighter at the same place.
- **What came of it.** Twelve runs of 48 hours away, with a rival: 3.0 ships left of 8 where it was 1.1, and the whole fleet gone in 2 runs where it was 8. As many systems were kept as before. The figures are in [PLAYTEST.md](PLAYTEST.md).
- **What to watch.** Whether people trust "Let them fight" more than they should. Whether they see where their ships went.

## Afterwards: worlds that hide

The lamps that went out after a tremor were only for show: the page put out the nearest, and the Tide took worlds without looking at them. Now they mean something, and it is for pilots to notice what.

- **It comes to a light.** Two peoples in five put their lamps out and are passed by, every time. The rest keep them lit, and the worlds that fall are among those. The story hints at it already ("so they can find the door").
- **Never explained.** The mission card says "Nobody answers". A Cutter that looks down sees a city with breakfast on the tables. A log now and then says to do as they do. No hint, handbook page or dispatch says why.
- **Your ships are lights.** This is the one thing a pilot can do about it. A voice asks them to go, once. Leaving earns trust; staying gives the world away, and the chronicle says who did.
- **Only for free peoples.** Darkening a system of your own was thought of and turned down. It would be a second way to sit a Tide out.
- **Parked ships used to protect any free world.** They no longer do, or the two rules would say opposite things. What you have begun to take or to win over is still left alone.
- **As many worlds fall as before** on the full map: four a Tide for a pilot of eight systems. Six to nine hide. On a map of 200 systems fewer fall, as there are fewer to choose from.
- **Computer pilots do not spoil it.** In three runs of six hours with six of them, 29 worlds were passed by and none was given away.
- **What to watch.** Whether anybody works it out. Whether giving a world away feels like something they did, or like a trick played on them.

## Afterwards: dens without a fight

Six in seven systems near a new home have a den, and no people joins while it stands, so every way to grow began with the same fight. Now there are others, each with something against it.

- **Paying buys quiet, never a system.** The rule that a system is taken only once its wardens, raiders and den are gone stands. It costs more than the bounty on the den, and more each time, so that it is for getting through a bad hour or a night away, not for always.
- **It thins raids out by as much as was paid for.** Raids come as often as they would have, each from a den near what they go for. One from a den that has been paid does not come, and the pilot is told so. With one of three dens near a system paid, about a third fewer should come there. That follows from how they are picked; it was not measured.
- **Sending them is open to being found out.** Nobody is raided more often for it, nobody who is away can be chosen, and raiders who are beaten talk. Who paid is never sent to anybody's page before that.
- **Starving them out is for waiting.** It asks for a fleet and about ten minutes, and gives up the bounty and the loot. It works as the blockade of wardens does, and the goal list says how many ships it takes. Not at a system somebody holds: there they have freighters to live on, and a first den at home should be fought.
- **Only one thing to press at a time.** "Pay raiders", then "Send them at", then nothing. Pilots who have yet to finish what the coach shows see neither, nor does anybody the den cannot reach.
- **Computer pilots do none of it yet.** In two runs of over four hours with six of them, they starved no den out. Beside a run of the same galaxy without starving, they took about as many systems (70 and 69) and destroyed about as many dens (51 and 49).
- **Found on the way.** When the Tide took a system, other pilots who were friends of its people went on being paid by them until something else had their income worked out afresh. That was so before, and is mended.
- **What to watch.** Whether paying feels like a choice or like a tax. Whether sending raiders at friends on the same Wi-Fi is fun for the one they are sent at.

## Afterwards: computer pilots with characters

The computer's pilots were three ways of playing with names drawn from a list. Nothing done to one mattered an hour later. Now six of them remember, and say so.

- **They go by what happened.** Every feeling has a reason behind it that a player can read, and every letter is about something in the game. Nothing is drawn by lot but which of several true things is written about.
- **A grudge is told, acted on once, and over.** Being attacked out of nowhere is a nuisance; being told why, with ten minutes and a price, is a story. Nobody away, small or new is ever its object.
- **Letters are rationed, not ranked.** Two in an evening and 45 minutes between them. For two hours after the first, a request that could as well wait does not get the second, which leaves it for what happens: the first long runs spent both on dens before Halloran's offer of an alliance could come.
- **Help is real ships.** An ally's fleet flies there, can be lost, and goes home. It does not come as a bonus.
- **Good deeds heard of count once an hour.** Halloran hears of freighters that were saved. Counted each time, nearly everyone was a friend of Halloran's within three hours for looking after their own.
- **Relics can change hands, slowly.** At most two are ever with characters, and a player's only over a grudge. The conquerors who used to take systems wherever they liked now leave a person's relics alone.
- **The server's word, the page's list.** What a character thinks is kept by the server as numbers, and only the word and the reason are sent.
- **Not built.** A character who robs freighters over a grudge, which the plan spoke of. Three kinds of answer to a wrong are enough to learn to read.
- **What to watch.** Whether two letters an evening feels like company or like post. Whether anybody makes amends. Whether Marrow's alliances, which always end, are understood before the first one does.

## Afterwards: places to fight in

Every fight used to be in the same empty space, and was settled by who brought more. Now where it is fought matters.

- **Two questions, and nothing else.** Can this be seen from there, and does a shot get through. Dust, belts and the sun answer the first, wrecks the second. There are no bonuses to armour or damage to remember, and the same answers hold for pilots, raiders and the Tide.
- **Systems were not made larger.** There was leave to. Measured over all 800, even the most crowded has room for ten clouds, so a larger field would only have made every flight longer.
- **Out of the way of who owns what.** All of it is in the outskirts, clear of worlds, stations and the haven. Nobody has to learn it to take or hold a system, and a pilot who never uses it fights as before.
- **The first one is near the den.** Of 700 dens, 580 have a cloud or a wreck within 60 units. That is the fight where it is of most use.
- **Ships in hiding hold their fire.** Otherwise hiding would end by itself the moment anything came by. The line above the ships says so, and a press on it sends them.
- **Raiders learn it after the player has.** Near anyone with fewer than three systems they go their rounds as they always did.
- **It is worth something, not everything.** In 120 scripted fights to a row, five ships against a den near home won 87% in open space, 84% ignoring the places and 93% using them. One step further out it was 63%, 62% and 77%. With eight ships it was 94% to 99% either way. Ships are still lost: 0.4 to 1.6 in a fight when the places are used.
- **Battles leave something real.** What is left of six ships or more becomes a wreck that stops shots, with the date and who was there. At first every one was in everybody's chronicle, which with six computer pilots came to some 16 an hour. Now those who fought there are told, and only a battle that cost 20 ships is news for all: about one an hour.
- **Computer pilots fight as before.** Their battles are reckoned, not flown. Over six pairs of long games, they held about as many systems with places as without.
- **Cheap to draw, and the same edge everywhere.** A phone draws a third of the dust a computer does. The line round a cloud is worked out from the rule itself, so what looks like cover is cover.
- **What to watch.** Whether anyone finds the sun without being told. Whether hiding is fun or only slow. Whether Darters that run are a chase or a nuisance.

## Risks that remain

1. **No person has played this stage.** Everything here was tried by tests, by scripts and by looking at screens. Whether it is any fun is not known.
2. **A day's notice may be too kind, or not kind enough.** Someone who is away for a long weekend can still lose what they did not prepare. It is one number (`AWAY_NOTICE_MS`).
3. **A fleet left to itself still wears away.** Each lost battle costs half, and nothing rebuilds it while its pilot is away. After 48 hours with a rival about, 3 ships of 8 are left.
4. **Dispatches could turn into a list of chores.** They are capped at what is within reach, and only one alert speaks for all pleas. Watch whether people feel nagged.
5. **The bar at the top is full.** It has six buttons on a phone. The next thing that wants one has to take another's place.
6. **Partners send goods for nothing.** 45 of what is short, now and then, is small beside a mine, but it was judged by reckoning and not by play.
7. **No real phone, and nothing at a real day's length.** The 48 hours were on a fast clock.

## Tracker

| Item | State |
|---|---|
| Baseline and this document | Done |
| A | Built, tested, played through at desktop and phone size |
| B | Built, tested, played start to finish by three scripted pilots |
| C | Built, tested, compared over 48 hours |
| D1 | Built, tested, played at desktop and phone size. Playing it by hand found that wardens won alone while a parked ship took the thanks: they now fight only beside somebody |
| D2 | Built, tested, seen on screen from ally to partner |
| E1 | Prototype built, tested, played at desktop and phone size. Off by default |
| E2 | Prototype built, tested, seen on screen. Off by default. Never built by two people |
| E3 | Audited on a save of its own; one fault fixed. Stays off |
| Cruel governors, the resistance, the way to a shipyard | Built, tested, played at desktop and phone size |
| The ship queue, scans before building, raiders of five levels, entrances | Built, tested, seen at desktop and phone size |
| Relics: size, stories, waking | Built, tested, read and woken at desktop and phone size |
| The Tide arrives: a clock that runs by play, the first Breaker, horn, lamps, dark sky, rows of wreckage | Built, tested, seen at desktop and phone size. Not heard by anyone, and not played by a person |
| The swarm: splinters round every Breaker, the wave, taking apart | Built, tested, seen at desktop and phone size. Not played by a person |
| The stain on the map, and the clicking | Built, tested, seen at desktop and phone size, recorded and measured. Not heard or played by a person |
| Free worlds that fall to the Tide | Built, tested, seen at desktop and phone size. Not played by a person |
| Voices: six signals, logs, the number, the names, the background | Built, tested, seen at desktop and phone size, the sound measured. Not heard or played by a person |
| Ships that nobody flies fall back from a battle they cannot win | Built, tested, compared over 48 hours, seen at desktop and phone size |
| Worlds that hide from the Tide | Built, tested, seen at desktop and phone size. Not played by a person |
| Raider dens: paying, sending and starving out | Built, tested, seen at desktop and phone size. Not played by a person |
| Computer pilots with characters: memory, letters, alliances, grudges, relics | Built, tested, run for hours with six of them, seen at desktop and phone size. Not played by a person |
| Places to fight in: dust, great wrecks, the sun, belts, what battles leave | Built, tested, compared over thousands of scripted fights, seen at desktop and phone size. Not played by a person |
| Playing by people, on a real phone, at real length | **Not done** |
