# Fantasy Smasher

A mobile app that blends this season's rankings from the big fantasy sites into one board for draft day. Pick a sport and a scoring style, and get a single ranking you can view overall or by position, with each player's name, team, position, overall rank and positional rank.

Football, basketball, baseball and hockey. Free data sources only; no paid APIs.

## What's in it

- **Overall and by position.** One tab for the full board, one per position. Position tabs lead with the positional rank and show the overall rank beside it; the overall tab does the reverse.
- **Smash Score.** The blended rank turned into 0–100.
- **Tiers.** A new tier starts where the blended rank jumps.
- **Locked in / Some debate / Wild card.** How much the sources disagree, relative to the rest of the board. Tap a player for a dot-plot of where every source ranks him.
- **Refresh.** Tap the lime button or pull down. The server re-reads every source (at most once every 45 seconds per sport and scoring type), and rows show ▲▼ for how far a player moved since the previous pull.
- **Draft mode.** Mark players *taken* or *mine*, hide the taken ones, and see your squad by position. Marks are saved on the device per sport and season.
- **Works offline.** The last good rankings are kept on the device.

## Sources

Every list must belong to the current season or the source is dropped (and reported as unavailable in the app).

| Sport | Sources |
| --- | --- |
| Football | ESPN, FantasyPros experts, CBS Sports, Fantasy Football Calculator, MyFantasyLeague |
| Basketball | ESPN, FantasyPros experts, Yahoo, CBS Sports, ESPN drafts |
| Baseball | ESPN, FantasyPros experts, Yahoo, CBS Sports, RTSports, NFBC, Fantrax, ESPN drafts |
| Hockey | ESPN, FantasyPros experts, Yahoo, CBS Sports, ESPN drafts |

Things worth knowing:

- **Yahoo has no public rankings feed.** Its draft page is drawn by the browser from a private endpoint, and the official API needs a login. For basketball, baseball and hockey, Yahoo's average draft position comes through FantasyPros' ADP table, which lists Yahoo, CBS, ESPN and others side by side. For football, FantasyPros no longer serves that table, so Yahoo isn't included.
- **"ESPN drafts" is ESPN's average draft position**, a different signal from ESPN's own ranking, so it counts at half weight. Basketball and hockey reach five sources only with it.
- **Many lists are average draft position, not rankings.** CBS, Fantasy Football Calculator, MyFantasyLeague and the FantasyPros ADP columns are sorted by ADP and turned into ranks first.
- **Scoring only changes some sources.** Football: ESPN, FantasyPros, Fantasy Football Calculator and MyFantasyLeague follow standard/half/PPR (ESPN and MyFantasyLeague have no half-PPR list, so they use the midpoint of their standard and PPR lists). For the other sports only ESPN has separate categories and points lists. The app's *Sources* sheet says which is which.
- **The blend.** Consensus = weighted average of the ranks a player has. He needs at least two sources to make the board. Players are matched across sites by normalised name (accents, Jr./III and nicknames like Mitch/Mitchell are ignored), then last name plus first initial plus team; team defenses match on team.
- **Season rules.** Football and baseball seasons are named for the year they start in. Basketball and hockey run across New Year (2026-27). If a source hasn't posted lists for the season yet, it's shown as unavailable rather than falling back to last year.

These sites don't promise their pages or private endpoints will stay the same. If one changes, that source shows as unavailable and the rest still blend. `npm run live-check` (below) tells you which parsers need attention. This is built for personal use; check each site's terms before running it at scale or publicly.

## Layout

- `app/` React Native (Expo, TypeScript). One codebase for the phone app and the web version.
- `server/lib/` The source adapters (`sources/`), the matching and blending (`aggregate.mjs`), caching (`rankings.mjs`).
- `api/` Vercel functions (`/api/rankings`, `/api/health`) that wrap `server/lib/`.
- `server/index.mjs` The same API as a small local server.
- `vercel.json` Builds the web app from `app/` and serves it with the functions, as one Vercel project.

## Run it locally

Needs Node 22.9 or newer.

```bash
cd server
npm start              # http://localhost:8788
```

```bash
cd app
npm install
cp .env.example .env   # set EXPO_PUBLIC_API_URL=http://<your computer's LAN address>:8788
npx expo start         # press w for the web version, or scan the QR code with Expo Go
```

Check the real sites, and the tests:

```bash
cd server
npm run live-check -- nfl ppr     # also: nba categories, mlb points, nhl points ...
npm test                          # parsers, matching, blending, caching
cd ../app && npm test && npm run typecheck
```

## Deploy on Vercel

1. Import this repository in Vercel and set **Root Directory** to `fantasy-smasher`. The build settings come from `vercel.json`; leave Framework Preset as **Other**.
2. Deploy. There's nothing to configure: no API keys are involved.
3. Visit `https://<your-project>.vercel.app/api/rankings?sport=nfl&scoring=ppr` to see the raw blend.
4. On an iPhone, open the site in Safari and use Share, then **Add to Home Screen**.

The server's cache lives in memory, so each cold function instance fetches the sources again (a few seconds). Vercel's edge cache also holds answers for five minutes.
