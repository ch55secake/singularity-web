# Singularity Web

The group's private Deadlock match tracker. Open `/` for weekly results, MVP,
form and recent games. Use **Ctrl K** or **⌘K** to find pages, players or match IDs.

- `/matches` filters the archive by friend, hero, date, mode and group result.
  When friends and a hero are selected, one of those friends must have played that hero.
- `/players` links to profiles with hero mastery, favourite builds and records.
- `/compare` compares two players, applying hero filters before the game window.
- `/duos` compares teammates against their games apart. Rankings require five games together.
- `/live` shows collector health, processing status and available scouting.
- `/sessions` groups games by play session. `/lanes` ranks tracked lane pairs.

Each match gets its own page at `/m/<uuid>`:

- **Overview:** scoreboard (K/D/A, KDR, KDA, souls, hero damage, healing, last hits,
  accuracy), expandable purchases and impact, records, team soul swings, death
  heatmaps, objective proximity and estimated camp clears
- **Combat:** aim stats for each player against the lobby average (accuracy, hero crit
  rate, damage per minute, damage taken, how kills happened) and damage broken down
  by ability and by target
- **Map:** full-match position replay, plus an opening-10-minute lane view that zooms in
  on the followed player and shows their assigned lane’s players, purchases, and kills.
  Replay-aware jungle and Sinner’s Sacrifice markers follow playback time when replay
  data is available. **Copy link** shares the current player and replay second
  (`?t=<seconds>&slot=<slot>#map`).
- **Builds:** items in the order bought and when each ability was unlocked and upgraded
- **Lanes:** tracked-player duos ranked by 10-minute assigned-lane net-worth lead, with
  early K/D/A, farm, hero combinations, match history, and whole-match win rate

Clicking a player selects them across all tabs. Select a soul swing, death,
objective or camp clear in Overview to open that moment on the map.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173, using the sample data in fixtures/
npm run check        # type-check
```

To use a real platform instead of the fixtures:

```bash
SINGULARITY_API=http://192.168.1.110:8080 npm run dev
```

## Data

The app reads match, lane, lane-pairing, session, and player data from the platform
read API on the same origin.
[`API.md`](API.md) is the contract for singularity-platform, and `src/lib/types.ts`
has the exact field names.

For offline match development, `fixtures/api/` holds two sample matches
built from public match data by `scripts/make_fixtures.py`. Account IDs in the
fixtures are made up, and two players are labelled as group members so the
highlighting has something to show.

```bash
python3 scripts/make_fixtures.py [match_id ...]   # regenerate the fixtures
```

## Container

The Docker image builds the app and serves it with nginx, so the server only needs
Docker. nginx also forwards `/api/` to singularity-platform, which keeps the app and
its data on one address.

```bash
docker build -t singularity-web .
docker run --rm -p 8088:80 \
  -e SINGULARITY_API_UPSTREAM=http://192.168.1.110:8080 \
  singularity-web
```

`SINGULARITY_API_UPSTREAM` defaults to `http://platform:8080`, the platform's name
inside the deployment's Compose network.

Hero, item and map images currently load from the public Deadlock assets CDN.

## Repository docs

- [`API.md`](API.md): the read API the app expects from the platform
- [`SPEC.md`](SPEC.md): UI scope and requirements
- [`SECURITY.md`](SECURITY.md): browser and deployment security
- [`OPERATIONS.md`](OPERATIONS.md): serving and troubleshooting
