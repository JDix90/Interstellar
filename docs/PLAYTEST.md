# Play-testing

How to try this stage of the game, what to look for, and what has and has not been shown so far. The plan is in [DESIGN.md](DESIGN.md).

## Somewhere safe to test

Never test on `apps/server/data/atlas.db`: it is a game in progress. This runs a second game beside it, on a port and with a save of its own:

```bash
npm run build
```

```bash
PORT=8899 DB_FILE=/tmp/tide-test/atlas.db BACKUP_DIR=/tmp/tide-test/backups GALAXY_TIDE=fast npm start
```

Then open http://localhost:8899. The first lines the server prints name the save: check that it says `/tmp/tide-test`. Pilots there are separate from yours. Delete `/tmp/tide-test` to begin again.

| To try | Add |
|---|---|
| The quick game, a Tide every six minutes | `GALAXY_TIDE=fast`, as above |
| The game as it is usually played, a Tide after about three hours of play | leave `GALAXY_TIDE` out |
| A galaxy that is always on, a Tide every day and a half | `GALAXY_TIDE=clock` |
| A slow game, ten times the times | `GALAXY_PACE=10` |
| Survivors and the observatory | `GALAXY_PROTOTYPES=on` |
| The story, the Heart and seasons | `GALAXY_SEASONS=on` (only ever on a test save) |
| A second pilot in the same browser | `?profile=bob` in the address |
| Computer pilots | make a pilot, save them with a password, run `npm run pilots`, and use `/admin.html` |

## The matrix

*Test* is an automated test of the rules. *Script* is a program playing by itself, on a clock of its own or in a real browser. *Seen* means somebody looked at the screens a script had reached. *Person* is a human being playing, and there has been none for this stage yet.

| # | What | How to try it | Holds when | Test | Script | Seen | Person |
|---|---|---|---|---|---|---|---|
| 1 | A new pilot finishes the opening and picks a goal of their own | New profile, no help | They fly, fight, build, take a system, set up a mine and see its freight come home, and then press something other than "Carry on" | yes | yes, desktop and phone | yes | **no** |
| 2 | Someone who knows the game skips it all | Press Skip, then Hide on the card | Nothing comes back by itself; the handbook still has both | yes | yes | yes | **no** |
| 3 | A prepared empire does better than an exposed one | `npm run away`, then `npm run away -- 48 1 1 rival` | See the figures below | yes | yes, 48 hours | – | **no** |
| 4 | Someone coming back knows what happened and what to do | Leave for ten minutes with something at risk, and come back | What was lost, what is at stake and one thing to do are on one page, each with a way there | yes | yes | yes | **no** |
| 5 | Dispatches are real, end, and pay once | Open Dispatches when its count goes up | It is on the map too; it goes when it is over, whoever ended it | yes | yes | yes | **no** |
| 6 | Two pilots go for the same thing | Two profiles, one signal or plea | Whoever does it is paid; the other's dispatch goes; both are thanked if both fought | yes | random play with several pilots | no | **no** |
| 7 | A way to play without conquest | Hold two systems at the most; make friends of traders, scan, answer dispatches | There is always something to do, and the standings and the log say so | in parts | no | in parts | **no** |
| 8 | A way back after a disaster | Lose the capital to the Tide with `GALAXY_TIDE=fast` | A ship, a place to begin again, and a card that says so | yes | yes | yes | **no** |
| 9 | Phone size, refreshing, older saves | 390 × 844; refresh in the middle of everything; open a copy of an older save | Buttons are in reach; nothing is lost or paid twice | yes | yes | yes | **no: no real phone** |
| 10 | Ruling by fear costs something | Hold four systems, appoint whoever is marked in red, keep playing | What they bring is felt at once; the anger is seen growing; a resistance is seen coming, and dismissing them turns it back | yes | random play | yes | **no** |
| 11 | A shipyard away from home | Take a system, follow the button from "Build a city first" to "Build ships" | Never a button that does nothing, on the map or in the system | yes | no | yes | **no** |
| 12 | Scanning is worth it and not a chore | Take a system, press "Scan 4 worlds", see what turns up | One press does them all; raiders in hiding stop it and are a fight, not a disaster; rich ground is where you then build | yes | random play | yes | **no** |
| 13 | Raiders are not all alike | Clear a system next to home, then one six lanes out | The level is seen before it is felt; a mixed fleet does better than the same number of Cutters | yes | 40 fights a figure | yes | **no** |
| 14 | The entrance does not get old | Enter five systems, two signals and a relic | The fourth system opens with the short fade; a press ends any of them | yes | no | yes | **no** |
| 15 | A relic's story is worth following | Send a ship to a relic, read what is written on it, find the part told elsewhere, wake it | They can say afterwards what one of the relics was for; they go to a second one unasked | yes | random play | yes | **no** |
| 16 | The Tide overruns more than you | `GALAXY_TIDE=fast`, twelve systems or so, watch the map from the tremor on | They see free worlds go dark before it reaches them, know it cost them nothing, and one day save one because they want to | yes | random play | yes | **no** |
| 17 | Signals are worth following for more than a fight | Follow signals for an evening; answer whoever speaks | They stop to read before they choose, can say what came of one choice, and did not feel cheated by the door | yes | random play | yes | **no** |
| 18 | Something is out there | Say nothing about it. Ask at the end what was strange | They mention the number or the names by themselves; the background was not turned off | yes | no | yes, sound measured | **no** |

For 9, copy the save while the game is stopped and point `DB_FILE` at the copy.

## What was measured

**The first quarter of an hour**, by a script that knows what to do, in the quick game. A person will take several times as long: these show that nothing is in the way, not how it feels.

| Seconds until | Desktop, by hand | Phone, by hand | Phone, "Let them fight" |
|---|---|---|---|
| first order | 13 | 5 | 10 |
| first fight won | 43 | 45 | 51 |
| second ship | 68 | 71 | 76 |
| second system | 155 | 109 | 89 |
| mine running | 209 | 163 | 145 |
| first freight home | 273 | 232 | 211 |
| all six steps | 286 | 237 | 216 |

At a slower `GALAXY_PACE` the ship, the mine and the freighter take that many times longer; the fights do not.

**Forty-eight hours away, with a rival who sends eight ships after an hour**

| | Before this stage | Now, prepared | Now, exposed |
|---|---|---|---|
| First system lost to the rival | after 1.0 hour | after 25 hours | after 25 hours |
| Systems left of 8, in three runs | 0, capital and all (one run) | 7, 7, 8 | 5, 6, 6 |
| The rival's ships left of 8 | 8 | 6, 8, 2 | 8, 8, 8 |
| Renown earned | 0 | 1, 6, 1 | 0, 2, 0 |
| Credits, from 150 | 2,500 | 2,500 | 2,500 |

Prepared means two batteries a system and eight ships on Relieve. In those runs all eight ships were lost by the end: they fought to the last.

**The same, now that ships nobody flies fall back** (prepared, twelve runs, seeds 1 to 12)

| | Just before | Now |
|---|---|---|
| Systems left of 8 | 6.7 | 6.7 |
| Ships left of 8 | 1.1 | 3.0 |
| Runs with no ship left | 8 of 12 | 2 of 12 |
| Batteries left of 16 | 3.5 | 7.8 |
| The rival's ships left of 8 | 6.9 | 7.6 |

**Answering something that happened while away** takes two presses: the entry in the log, then the order. A dispatch takes the same.

## What only people can say

Watch, and do not help. Ask afterwards:

1. What is the Tide, and what would you do about the next one?
2. What did you do after the first steps, and why that?
3. When you came back, what had happened? What did you do first?
4. Did you answer a dispatch? What made you, or put you off?
5. Whose side are the traders on, and what would it take to change that?
6. Did you want to come back? What for?

Things to note: how long until they first do something nobody told them to; whether they open the Tide panel without being told; whether anything on the phone needed a second try.
