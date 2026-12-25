# Paisa Nagar (पैसा नगर)

A town defence game where the town is your personal finances. Your salary arrives by train, you send your money to work, your bills attack at night, and The Paisa Times reports what happened.

**Phase 1, Real Town:** one playable month with made-up numbers.

**Phase 2, Dream Town:** a year in about a minute on a copy of the town, with random events and a verdict. Add `?seed=6` to the address to replay a particular year.

**Phase 3, Your own numbers:** set up your accounts, loans and bills in Town Hall, play each month as it really happened, and read it all back in the Ledger. Months can be undone.

Your numbers stay in your browser's local storage. Nothing is sent anywhere. Clearing browser data deletes them, so use Backup and restore. Backups are readable text files, not encrypted.

**Phase 4, Time travel:** ride up to 30 years ahead, change a habit and watch the skyline change. It draws one steady line from guesses you can edit, before taxes and fees. It is an illustration, not financial advice.

**Phase 5, Sound and badges:** music and effects made in the browser with no audio files, badges for steady habits (never for market luck), and a larger town on phones that you can drag around.

**Phase 6, Cozy look:** warm colours, chunky doodle outlines and a living background of floating islands, kites, lanterns and jetpack troopers having a coin fight. Tap one.

**Phase 7, Easy to use:** a coached practice month, a guide book (the ? button), a four-step tracker, buildings you can tap to learn about or send money to, and setup as four short questions.

**Phase 8, Hands on:** throw chappals at the monsters and fire the cannon yourself.

**Phase 9, Night fight:** one-tap plans (or tap a building) replace dragging, and the night is a proper fight with headshots, combos, powers from your buildings, stars and a best score. None of it changes a single rupee.

**Phase 10, Reasons to come back:** a one-minute daily fight with a new twist and line-up each day and a streak bonus, and a laddoo shop for throwing things, saris and town decorations. Laddoos are won, never sold.

**Phase 11, Monsters with tricks:** each monster fights its own way and each trick has an answer. Rent slams the door, the onion makes your eyes water, the riders split up, Bijli Bhoot cuts the lights, the shopping bag throws sales at you, the baraat showers cash and EMI-zilla charges interest whenever you stop.

```bash
npm install
npm run dev     # http://localhost:5183
npm test
```

- `src/engine` holds the money rules. Whole rupees, no drawing code. The only randomness is Dream Town's, and it is seeded.
- `src/game` draws the town (PixiJS) and plays out what the engine decided.
- `src/audio` synthesises the music and effects.
- `src/ui` holds the panels, dialogs and newspaper.

Real financial data must never be committed. `src/engine/sample.ts` is fictional.

## Putting it online

It is a static site with no server and no keys. On Cloudflare, connect this repository and use:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | `npm test && npm run build` |
| Output directory | `dist` |
| Build variable | `SITE_URL`, only if the site moves from https://paisa-nagar.priyanshjhaa17.workers.dev |

- A failing test stops the site from being published.
- `public/_headers` sets the security rules. `npm run preview` serves the built site with the same rules, at http://localhost:4183.
- Give the game its own address. Browsers share saved data between all sites on the same address, so avoid `username.github.io/project`.
- Saves belong to one address. To move a town, download a backup from the old address and restore it on the new one.
