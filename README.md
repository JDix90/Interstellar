# Galaxy Atlas (prototype)

An interactive 3D galaxy map built with TypeScript and Three.js, and a persistent multiplayer territory game played on it: supply lines, sieges, alliances that break slowly, relics, a Tide that sweeps everything away, and a chronicle of what happened. All code and map data are original; the galaxy is generated from a seed.

## Run it

```bash
npm install
npm run dev        # the map, at http://localhost:5173
npm run server     # the game server, in a second terminal
```

The map works without the game server; the multiplayer card just shows as offline until it is running. Node 24 or later is needed, because the server runs TypeScript directly and uses Node's built-in SQLite.

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Runs all tests: shared rules, server and client store |
| `npm run typecheck` | Typechecks everything |
| `npm run build` | Production build of the client |
| `npm run gen -- 1234` | Regenerates `apps/client/public/galaxy.json` from a seed |

## Layout

- `packages/shared` holds everything the client and server both need: the data schema and validator, grid maths, the seeded galaxy generator, search, region lookup (`regionAt`), route-finding (`buildRouteGraph`, `findRoute`), the game rules (`game.ts`, `supply.ts`, `tide.ts`, `relics.ts`), the chronicle's entry type (`chronicle.ts`) and the message format (`protocol.ts`). It has no browser, Node or Three.js dependencies.
- `apps/client` is the Three.js app.
  - `scene.ts` builds the dust cloud, system markers, core glow and grid.
  - `overlays.ts` draws region shading, lanes and the plotted route.
  - `systemView.ts` builds the star-system close-up: suns, orbits and shader-drawn worlds.
  - `camera.ts` is the orbit camera (rotate, pan, zoom to cursor, fly-to, pinch).
  - `labels.ts` draws names on a 2D canvas with tier-based level of detail and overlap culling, and does pointer picking.
  - `ui.ts` is the search box, details panel, layer toggles, route planner and multiplayer card.
  - `store.ts` is the client's copy of the game; `net.ts` keeps it up to date from the server.
  - `ships.ts` draws holdings, ships, sieges, supply and relics on the map and in close-ups; `events.ts` draws the Tide, breaking alliances, blockades and battle flashes; `glyphs.ts` holds the ship and relic signs.
  - `tutorial.ts` is the how-to-play card.
  - `main.ts` wires it together and handles deep links: `?system=<id>` and `?from=<id>&to=<id>`.
- `apps/server` is the game server.
  - `world.ts` is the game itself and the only code that changes it. It knows nothing about sockets.
  - `server.ts` puts a world on the network; `store.ts` saves it; `main.ts` starts everything.
- `scripts/gen-galaxy.ts` writes the static map data.

## Using your own map data

The client loads `apps/client/public/galaxy.json` and checks it with `validateGalaxy`. Any file that matches the `GalaxyData` type in `packages/shared/src/schema.ts` will work. Regions must be nested and listed innermost first, each with a closed outline. Systems should be sorted most prominent first (tier 1 to tier 4), because label placement and search ties follow that order.

## Routes

`findRoute` runs A* on travel time. Each hop costs its distance divided by a speed, plus a fixed overhead; the constants are `SPEED` and `HOP_HOURS` in `packages/shared/src/route.ts`. Major lanes are fastest, minor lanes are half that, and open space is much slower, so routes follow lanes where they can. Open-space jumps link each system to its six nearest neighbours within 2.5 squares. If nothing connects two systems, the route is a single direct crossing.

## Star systems

"View star system" in the details panel opens a close-up of that system: its suns, worlds, moons, rings and any asteroid belt. Click a world, or pick it from the list, to follow it. `Esc` steps back out, and `?system=<id>&view=system` links straight to a close-up.

The contents come from `systemDetail(seed, system)` in `packages/shared/src/system.ts`. It is deterministic, so the client and a future server agree without storing anything, and the main world takes its type from the system's `facts.terrain`. To author a system by hand, add a `detail` object to it in the map data and that is used instead. The view is a diagram: orbits are evenly spaced and worlds are drawn oversized. Planet surfaces are generated in a shader (`apps/client/src/systemView.ts`), with no image files.

## Multiplayer

Each browser gets a pilot and one ship the first time it connects. To try two players on one machine, open a second tab with `?profile=two`, which keeps a separate pilot. Everyone plays in one shared, persistent galaxy.

The game:

- **Claim.** A ship that docks at a system you do not hold starts claiming it. A free system takes 8 seconds; one held by another player is taken by siege (below). Leaving early gives the claim up.
- **Earn.** Each system you hold pays credits every second, more the more people live there (below). Credits stop at 1,000.
- **Population.** How many live at a system (`packages/shared/src/population.ts`) decides what it pays, how many wardens guard it while it is free, and how long a ship takes to build there:

  | Population | Pays | Wardens | Builds a ship in |
  |---|---|---|---|
  | A few outposts | 0.25 | 1 | 40 s |
  | Thousands | 0.5 | 1 | 32 s |
  | Hundreds of thousands | 0.75 | 2 | 25 s |
  | Millions | 1 | 2 | 20 s |
  | Tens of millions | 1.5 | 3 | 16 s |
  | Hundreds of millions | 2 | 3 | 12 s |
  | Billions | 4 | 4 | 8 s |
  | Tens of billions | 6 | 5 | 6 s |

- **Build.** Select a system you hold and pick a fit (below) and press "Build". The first extra ship costs 50 credits and each one after costs 50 more, up to 10 ships, whatever their fits. A ship is paid for at once and counts towards the 10 while it is being built; each pilot can have one under way at a time at each system. Once done it docks there, but it waits while enemy ships are at the system or it is dark. If the system is taken, or its holder or people stop being your allies, the unfinished ship is lost.
- **Fits.** What a ship is equipped for (`packages/shared/src/fits.ts`). All cost the same, because each gives something up for what it is good at. A *Cutter* is good at everything and best at nothing; every ship from before fits existed is one, and so is the first ship of a new pilot. A *Runner* is quick, makes journeys in 70% of the time and sees 70 units into the outskirts instead of 45, but is lightly built. A *Lance* hits hardest and from furthest off, and breaks easily. A *Bulwark* has twice a cutter's hull, and every enemy that has it in range fires on it before anything else, but it is slow, lightly armed and takes a quarter longer over journeys. A *Tender* mends the worst-hurt friendly ship within 16 units by 6 hull a second, even under fire, and doubles what a derelict pays, but is barely armed. Three of any one fit lose to a bulwark with two lances behind it. Ships ordered about together go at the pace of the slowest. A ship docked anywhere you could build one can be refitted for 25 credits; it is as damaged after as before. Fits count just as much when convoys meet on the way.
- **Siege.** Taking a supplied system from its holder lasts until the holder's next watch is over. A watch comes round every 144 seconds and lasts 12; each pilot chooses when theirs starts ("Start now" in the pilot card), and a siege keeps the end it was given. A siege that begins during a watch waits for the next one. The holder stops it by getting a ship there, and it starts afresh if that ship is destroyed or leaves. A dark system falls as fast as a free one, even mid-siege.
- **Standing orders.** Each ship has one, set in the pilot card for the selected ship. *Guard*: stay put. *Relieve*: fly to any siege of your systems or an ally's that does not already have enough help on the way. *Patrol*: fly back and forth between two systems until it finds something to claim or is given a destination by hand.
- **Fight.** Ships of enemies docked at the same system share the space round it and fight there, flown by hand (see below). While both sides have a ship there nobody can besiege or claim the system, so a docked ship guards it until it is destroyed. Enemies flying the same lane or jump in opposite directions also meet, and settle it there and then (see Convoys).
- **Convoys.** Ships docked together can be sent together: select one, press "Add" beside others or "All" under the list, and send them. A convoy goes at the pace of its slowest ship and fights as one. A convoy under way takes orders as a whole. Nobody flies a battle on the way, so the server works it out at once (`packages/shared/src/battle.ts`), from each ship's hull, guns and range and the damage it already has, with no chance in it. The longest guns fire first as the two sides close, each side fires on bulwarks before the ship nearest to breaking, and tenders mend. A convoy down to half its ships breaks off and flies back to the last stop it passed; evenly matched ones both do. A ship on its own fights on until one side is gone, so two undamaged ships of the same fit still destroy each other. Winners fly on with the damage they took, which mends only once they dock. Runners slip past a convoy that has no runner in it. Both pilots get a report in the pilot card of who met, what each lost and why it went that way, and the chronicle records any battle of more than two ships.
- **Blockade.** A ship that only flies through a system where an enemy is docked runs into it. The convoy fights each enemy pilot's docked ships in turn, by the same rules as above: if it breaks off it turns back, and if the blockade does, what is left of that stays where it is but lets enemies past for a while. Routes are planned round blockades the server knows about, which usually means a slower trip through open space; a blockade set up after a ship has left still catches it.
- **Defend.** "Add defences" on a system you hold buys a defence level, up to 3 per system. Each level destroys one enemy ship that tries to dock and is used up doing it. Defences do not stop ships flying through. Your first level costs 30 credits and each further one you own, anywhere, costs 30 more.
- **Ally.** Offer an alliance from the standings list; it starts when the other pilot accepts. Allies do not fight, block, fire on or claim from each other. An offer can be withdrawn or declined.
- **Betrayal.** Breaking an alliance starts at one system, which the breaker must hold or have a ship docked at, and spreads from there at ship speed. The two are enemies only where the break has arrived: until then, elsewhere, their ships still dock together and supply still runs through each other's systems. When it arrives at a system, ships of theirs there are treated as having just arrived: defences fire, ships fight, and whoever is left begins a siege. Both see the break and its origin at once. No new alliance between the two can be made until it has crossed the whole map.
- **Supply.** Your first system is your capital. A system you hold is supplied while a chain of systems held by you or your allies links it to the capital, each a lane or a short jump from the next. An enemy ship docked on the chain cuts off everything beyond it, unless a friendly ship is docked there too. A cut-off system runs on reserves for 20 seconds, then goes dark: it earns nothing, nothing can be built there, its defences are down and it is taken as fast as a free one.
- **Economies.** Every system's facts name an economy, and each does one thing for the whole supply line it is on (`packages/shared/src/economy.ts`). What counts is the systems on that line that you hold or whose people are your allies; being cut off takes the benefit away until the system is linked again. Special fits need one: gas refining or fuel depots for Runners, research for Lances, ore mining for Bulwarks, salvage for Tenders. Cutters can be built anywhere, ships you already have keep their fit, and a yard off your supply line has only its own economy to work with. The rest add up, to a limit: shipyards take 10% off ships and refits (up to 3), manufacturing 10% off defences (up to 3), trade hubs and banks add 5% to all you earn (up to 5 between them), and agriculture makes reserves last 50% longer (up to 4). The pilot card sums up what your line gives.
- **Capitals.** Moving your capital costs 150 credits, to any system of yours that has not gone dark. If your capital is captured you have none, and everything you hold starts running down its reserves, until you plant a new one at a system you still hold (free) or claim another.
- **The Tide.** Nothing is held for ever. After 72 seconds of calm a Tide rises at a system chosen at random and sweeps the whole galaxy in 288 seconds, reaching each system in proportion to its travel time from the origin. A tremor makes the origin known 24 seconds before it starts. Each system it reaches is swallowed: it has no holder and no defences again, and anyone may claim it. Ships are not harmed; one docked there starts claiming afresh at once, so a capital with a ship on it is back in 8 seconds. Each system is swallowed once per Tide, then the calm and the next Tide follow. `GALAXY_TIDE=off` runs a server without it.
- **Renown.** When a system is swallowed its holder banks Renown for it: 8, 4, 2 or 1 by tier, nothing if it had gone dark. Renown is never lost and is what the standings rank by. Whoever banks the most during a Tide wins that Tide.
- **Wardens, and flying a system by hand.** Every free system is guarded by its people's wardens, 1 to 5 of them by its population. It cannot be claimed while any are left, and is taken at once when the last is destroyed; there is no claim timer. A new pilot starts at a system with none. Open a system you have ships at ("View star system") and you fly them: tap or click a point and your ships there go to it in formation. Ships have momentum: the main engine pushes only the way a ship points, turning takes time, and weaker thrusters brake it and correct its course, so one sent back the way it came slides on while it comes round. A flame shows the engine burning; without one it is coasting. Firing is automatic, at the nearest enemy in range, whether a hostile warden, a raider or an enemy pilot's ship, and a ship holds its target while it stays in range. Ships sent at an enemy hold off a little way from it and spread out round it. A warden wakes when a ship comes inside the red ring round its post, chases it, and goes home and mends if led too far. Ships mend too, once they have gone five seconds without being hit. Ships arriving wait at the edge of the field, out of the wardens' reach and as far as they can be from enemy ships. Wardens leave them alone there; an enemy pilot may come for them, and they fire back but do not move while you are away. One ship beats one warden; two beat two. This part of the game runs in real time whatever the server's pace, and the server runs it: clients send the point tapped and draw the frames they are sent, ten a second. A player sees into a system only while they hold it or have a ship there. `GALAXY_NATIVES=off` runs a server without any of this, with free systems claimed by waiting and enemies who meet at a system destroying each other one for one.
- **Kinds of warden.** What wardens fly suits the terrain of their main world (`packages/shared/src/wardens.ts`). *Hulks*, on volcanic ridges, have nearly twice the usual hull and are slow. *Skimmers*, on seas and archipelagos, are light but faster than any ship but a Runner, and chase further. *Longeyes*, on ice, are fragile and outrange every ship. *Lurkers*, in rainforest and fungal forest, are not shown until they wake, or until one of your ships is within 40% of its sensor range: a Runner spots them before they wake, and the rest do not. Everywhere else has plain *Sentries*. One Cutter beats any one warden and loses to two. Your allies' wardens fight the same way beside you. A system's climate now goes with its terrain.
- **Peoples.** Each free system is home to traders, shipwrights or wayfarers, according to its economy (`packages/shared/src/natives.ts`): shipwrights at shipyards, manufacturers and mines, traders at trade hubs, banks and farms, and wayfarers at the rest. What they make of a pilot is that pilot's own affair and rests on trust, which is saved. A quarter start warm (7), two fifths wary (0) and the rest hostile (-6). Below 0 they are *enemies*: their wardens fire on sight. From 0 they are *neutral* and leave your ships alone, as yours do them. At 10 they are *allies*. Destroying a raider in their outskirts earns 2 and their den 8, from enemies too; a gift of 40 credits earns 3, but enemies take none. "Attack them" in the system panel, pressed twice, or destroying a warden for any reason, sets trust to -12.
- **What allies do.** They build ships for you, mend yours in the haven at three times the usual rate, let you look into their system without a ship there, and pass your supply on as if you held it. While you have a ship in their haven their wardens fire on enemies of yours there, unless those are their allies too. Traders also pay half of what holding their system would; shipwrights build at three quarters of the price; wayfarers put every structure in the outskirts of their system, and of those one step away, on your chart. Shipwrights also refit for less. Several pilots can be allied to one people. They are not a holding: they bank no Renown and cannot be a capital, and whoever destroys their wardens can take their system and ends all their alliances.
- **Flying ships by hand.** In a system, W, A, S and D fly your ships, in the directions they have on the screen; let go and they glide to a stop. Orders, by key or by tap, go to every ship you have there unless you choose some: click a ship (Shift adds more), press 1 to 9 (likewise), or use the numbered buttons in the panel; 0 or "All" goes back to everyone. Each ship keeps the last order it was given, so a system can hold several groups. The camera keeps up with the ships chosen.
- **The outskirts.** The dotted ring round a system's main world is its haven. Beyond it, to three times as far out, lie the outskirts, seeded from the map (`packages/shared/src/outskirts.ts`). Out there you see only within 45 units of your own ships (70 for a runner), but hear an echo of the nearest thing you have not found from 110, as ripples pointing to the nearest sixteenth of a turn. What each pilot has found is saved. Each system has a *derelict* or more (the first to hold a ship beside one for 4 seconds gets 20 to 50 credits), and may have an *old beacon* (shows you every other structure), a *drydock* (mends 20 hull a second) and a *raider den* (150 hull, unarmed, a bounty of 60). Two or three raiders rove each system's outskirts, and two more circle a den: 45 hull, slower than your ships, 8 credits each. They never go for a ship in the haven. Lost ones come back after five minutes while the den stands; in a system without one, they do not. These rewards are the same whatever the server's pace.
- **Away from home.** A ship in the outskirts neither holds its system nor takes it: it does not stop a siege or carry one on, so nobody can hold one up by running. If its pilot stops watching the system for 30 seconds it flies back to the haven by itself.
- **Lost ships stay lost.** A destroyed ship is not replaced. Its owner builds another at a system they or an ally holds, or with a people who are their allies. Only a pilot with no ships and no lit system to build at is given one, so that nobody is knocked out for good.
- **Relics.** Five relics rest at second-rank systems spread across the map (one for every 40 systems, so tiny maps have none). Whoever holds a relic's system wields it, unless that system has gone dark. *The Lantern*: its system supplies yours as a second capital does, and never goes dark. *The Anvil*: 3 more ships. *The Crown*: half as much Renown again for every system the Tide takes from you. *The Compass*: every journey in three quarters of the time. *The Anchor*: the Tide passes over its system. A docked ship can take aboard the relic resting where it is, if its owner holds that system ("Take ... aboard" in the details panel), and set it down wherever it docks. A relic does nothing while carried; if the ship is lost it falls where that happened. The Tide does not move relics. `GALAXY_RELICS=off` runs a server without them.
- **The chronicle.** The server writes the galaxy's history as it happens: arrivals, each tremor and how each Tide ended, capitals and first-rank systems taken, alliances made and broken, and what becomes of relics. Entries are sentences in the names of the time and are never reworded. All of it is saved; clients get the latest 80 and new ones as they are written. The button with the page icon among the map controls opens it.
- **Fair starts.** A new pilot starts at a free system of billions, so that everyone begins with the same income, and at the one furthest in travel time from everyone else, the most prominent first. The few systems with tens of billions, and those where relics rest, are never given away while there are others; while a Tide is sweeping, at one in its wake.
- **Nobody is knocked out.** A player who loses their last ship gets a new one, at a system of theirs or a free one.

Select a system and choose "Send ship here" to move the selected ship; pick which ship in the card's list or by clicking it on the map. Ordering a ship that is already under way redirects it from its next stop. The numbers are constants at the top of `packages/shared/src/game.ts`.

**Reading the map.** A ring in a pilot's colour is a system they hold; a double ring a capital; a broken ring one cut off. Dashes flow out from your capital along your supply. A tightening ring is a siege, solid once the holder's watch has opened. A dashed green ring under a diamond is a people who are your allies. A barred ring is an enemy ship sitting on your supply. Blue points running along the lanes are the Tide's front, with faint rings on what it has swallowed; red points are an alliance breaking. A faint ship in a ring that is filling in is one being built. A burst of tracer lines is a battle. Gold signs are relics. In a star-system close-up, the ships docked there circle the main world.

**Phones.** On a narrow screen the pilot card is a strip along the bottom that opens when pressed, and the details panel, planner, tutorial and chronicle are sheets. One finger moves the map, two pinch to zoom, twist to turn and drag up or down to tilt.

A tutorial opens on a player's first visit and from the "?" button afterwards. Its steps are in `apps/client/src/tutorial.ts`; each one with a task finishes when the player has really done it, and takes its numbers from the game's constants.

**Pace.** All the times above are for the quick game. Set `GALAXY_PACE` on the server to stretch them: at pace N every duration is N times longer and income N times slower, while prices stay the same. At 600 a claim takes 80 minutes, reserves last 3.3 hours and crossing the galaxy takes hours. The map words times and rates to suit.

`npm run sim -- [bots] [minutes] [seed] [careless] [raiders] [reserve]` plays the game with simple bots on a fake clock and prints how fast they expand, earn and fight. The current numbers came from two rounds of it. Bots give orders every half second without fail, so they expand much faster than people will: without the Tide four of them hold all 800 systems after about eight minutes. With it the map never fills: over twenty minutes they peak at around 580 systems just before each Tide and fall to around 200 as it passes, and capitals are lost and replanted every Tide. Past about 50 systems income still outruns anything there is to buy.

How it fits together:

- **The server decides.** Clients send requests (`move`, `build`, `fortify`, `capital`, `order`, `watch`, `relic`, `view`, `steer`, `helm`, `gift`, `attack`, `ally`, `unally`, `rename`); the server checks them, plans the route with the same `findRoute` the map uses, and tells everyone what changed. Every message from a client is validated, size-limited and rate-limited.
- **Nothing steady is streamed.** A journey lists when the ship reaches each stop, a claim says when it completes, and credits come with a rate. One message when something changes is enough: every client works out the present from the shared clock (`journeyProgress` and `creditsAt` in `packages/shared/src/game.ts`). Travel speed is `MS_PER_TRAVEL_HOUR`, currently one second per route hour.
- **Events play out in order.** The server settles arrivals, battles and claims oldest first, so the result does not depend on how often it ticks or on a restart in between.
- **Changes only.** A client gets the whole state once, on joining, and after that only the players and ships that changed.
- **The client renders from a store.** `GameStore` is changed only by server messages; the map and the multiplayer card read from it.
- **Pilots are guest accounts.** The server issues a random token, which the browser keeps in local storage and presents to resume its pilot. The server stores only a hash of it. There are no passwords or sign-in yet.
- **State is saved** to a SQLite file, `apps/server/data/atlas.db`, on every change, so pilots, ships, holdings, defences, alliances, credits, the Tide, relics and the chronicle survive a restart. Delete the file to start afresh. Saving goes through the small `Store` interface in `apps/server/src/store.ts`; a Postgres version is one more class.

Server settings are environment variables: `PORT` (8787), `HOST` (127.0.0.1, so it is not reachable from other machines unless you change it), `ALLOWED_ORIGINS` (the pages allowed to connect, comma-separated), `DB_FILE` and `GALAXY_FILE`. In development the map reaches the server through Vite's proxy at `/ws`; to point it elsewhere set `VITE_SERVER_URL`.

## Controls

Drag to rotate, shift-drag or right-drag to pan, scroll to zoom, double-click to fly. Press `/` to search and `Esc` to close the details panel or step out of a star system. Add `?debug` to the URL to expose `window.__atlas`.

With supply lines, bots that expand outwards from what they hold pace much as before, because the nearest free system is usually next door. Bots told to raid (the last argument) send a ship to sit on the enemy system most others are supplied through; before bots learned to move their capital, one such raid could turn 250 systems dark. `packages/shared/src/route.ts` also has `travelHoursFrom`, the travel time from one system to all others, which is what anything spreading at ship speed will use.

## Not built yet

The Tide is switched off by default (`GALAXY_TIDE=on` brings it back) until it is redesigned round all this.

Matchmaking or separate game rooms (there is one shared galaxy), and upkeep or anything else that keeps credits scarce late on. Sign-in with real accounts, Postgres, and anything needed to run the server on the public internet (TLS, per-address connection limits, running more than one server process). The simulation's bots do not plan round the Tide, use relics or read the chronicle. Systems' holder rings are a fixed size on screen, so zoomed right in they sit inside the system's own glow.
