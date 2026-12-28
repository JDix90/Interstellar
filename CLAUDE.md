# The Long Tide

A multiplayer territory game on an original galaxy of 800 systems. Players explore, fight by hand inside star systems, build up what they hold, and face the Tide. "Interstellar" is only the project's codename. The README describes every rule and the code's layout; read the parts you need before changing them.

## Running it

- `npm run play` starts the server and the page from one terminal, at http://localhost:5173. Add `-- --phone` to let a phone on the same Wi-Fi in. This is how the owner plays, so it must keep working.
- `npm run checkup`, or `c` and Enter while playing, reports on a page or server that froze.
- `?profile=name` in the address gives a second pilot in the same browser. `?debug` exposes the client as `window.__atlas`.
- The save is `apps/server/data/atlas.db`. It is a real game in progress: never delete or change it. For testing, set `DB_FILE` and `BACKUP_DIR` to somewhere temporary.

## Checking it

Before saying something is done: `npm run typecheck`, `npm run build` and `npm test`. The random-play tests are most of the time, so run these side by side, but no more at once than the computer has cores:

```
npx vitest run packages apps/client
npx vitest run apps/server --exclude '**/random.test.ts'
npx vitest run apps/server/test/random.test.ts -t 'with wardens'
npx vitest run apps/server/test/random.test.ts -t '(turn pirate|freighters flying)'
npx vitest run apps/server/test/random.test.ts -t '^(?!.*(with wardens|turn pirate|freighters flying))'
```

- Walk through anything that can be seen in a real browser, at desktop and phone size, and look at the screenshots.
- If what is saved changed, load a save made by an older version. If the messages changed, raise `PROTOCOL_VERSION` in `packages/shared/src/protocol.ts`, so that open pages reload.
- There is no CI, so these checks are the only ones. Say plainly what was not checked.

## Code

- TypeScript run directly by Node: no enums, no parameter properties, and imports end in `.ts`.
- Rules shared by both sides go in `packages/shared`, which knows nothing of browsers, Node or Three.js. The server decides everything; the client only shows and asks.
- Saves must always open in a newer version. New columns go in with `addColumn` in `apps/server/src/store.ts`, and a table that should outlast a season goes in `KEPT_TABLES`.
- Text from players is only ever put on a page as text, never as HTML.

## Decisions that stand

Do not change these without asking.

Fighting and losses
- A destroyed ship stays destroyed. Players build new ones, at a system they or an ally hold (a pirate's den is the exception).
- Ships have no names.
- Fighting by hand in the system view is the best way to win. "Let them fight" is for players who decline.
- No squadron, however strong, should win everything without losses. It is more dangerous further from home.
- A system is taken only once its wardens, its raiders and their den are all gone. If the player loses or leaves first, raiders hold it and it stays hostile.
- A den that is fired on sends out 2 to 10 more raiders, at most 3 at a time, 5 to 10 seconds apart.

Empires
- A neglected empire can be mostly conquered.
- A system defended against the Tide is kept whole. The Tide must not feel like it keeps erasing progress.
- Credits come mostly from exploring and fighting, not from waiting.
- What players build is a place they can see, fly past, defend and be raided at. New things should give abilities, not small bonuses, and never be chores.

Screens
- Easy, obvious and uncluttered, with little text. Buttons are short and plain: "Enter", not "Enter signal".
- Everything has to work on a phone.

Wording and settings
- The names of regions, lanes and the like were reviewed and stay as they are.
- Seasons, the story and the Heart stay off by default (`GALAXY_SEASONS`) while the game is being built and tested.
- Being an admin gives no advantage in the game.

## Working together

- Work on a branch of its own, `claude/<topic>`, from the latest `main`. Commit and push it when it is done.
- Open a pull request only when asked to; each request covers one. Never merge one.
- For something large, say what is planned first, briefly. Report back in plain words, with the steps to try it.
- When play-testing notes ask for a rule to change, change the README's description of it too.
- If `gh pr create` is refused, `gh api repos/<owner>/<repo>/pulls` works.
- This repository is public: no personal details, keys or private links in it.

## On hold

Putting the game online for a test with friends, and with it HTTPS and backups kept elsewhere. Do not set up or buy anything without a go-ahead.
