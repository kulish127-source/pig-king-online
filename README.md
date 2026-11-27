# Pig King Escape — online leaderboard starter

This package keeps the original game and PeerJS two-player co-op. It adds a global TOP-100 leaderboard based on the game's existing cumulative `S.trophies` value and a small Node.js API backed by PostgreSQL.

## Run locally

1. Install Node.js 20 or newer and PostgreSQL.
2. Create a database and set `DATABASE_URL` (see `.env.example`).
3. Run `npm install`.
4. Set environment variables in your terminal, then run `npm start`.
5. Open `http://localhost:3000`.

The server creates the `leaderboard` table automatically.

## Deploy

Deploy this folder as a Node web service (for example, on Render) and attach a PostgreSQL database. Set `DATABASE_URL` to the database's internal connection string. Build command: `npm install`. Start command: `npm start`. The service serves the game and `/api/leaderboard` from the same origin.

## Important limitations of this first version

- The leaderboard uses a browser-generated anonymous player ID. Clearing browser storage or changing devices creates a new leaderboard identity.
- Scores are submitted by the browser. Validation and rate limiting prevent malformed requests, but this is **not cheat-proof**: a technically skilled user can fake a score. Before calling the ranking competitive or adding valuable rewards, add verified sign-in (Google ID token verification on the server) and server-authoritative match results.
- Existing local saves, skins, coins, achievements, and personal records remain in the browser. This first step does not migrate them to cloud saves.
- Existing PeerJS rooms remain the same two-player peer-to-peer co-op; this package does not turn them into dedicated authoritative game servers.

## Privacy

The leaderboard stores only a random browser ID, public nickname, trophy count, and update time. Do not put passwords, Google secrets, or service-role database keys in the HTML file.
