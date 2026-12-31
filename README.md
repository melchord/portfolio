This project is a personal website that is just exploring different things for myself. There may be some hidden urls that hold secondary projects.

## Deployment Process

This project deploys to Cloudflare Workers using OpenNext. Configure the Cloudflare
build settings to run `npm run cf:build` as the build command and
`npm run cf:deploy` as the deploy command. The build step generates the
`.open-next/worker.js` entry point used by Wrangler.

## Run the website locally

### Step 1: Clone the project
```sh
git clone https://github.com/melchord/new-portfolio.git
cd new-portfolio
```

### Step 2: Install NPM dependencies
```sh
cd src
npm i
```

### Step 3: Build and run dev
```sh
npm run build
npm run dev
```

This starts up the website on http://localhost:3000. As you make changes the site refreshes automatically in your browser.

## Watch History

The Watchlist page combines all public movie and episode history entries for the
Trakt profile `knot_png` with all completed anime from the AniList profile `knotPng`.
Both integrations fetch every page of results. AniList entries show completion dates
when available; it does not provide individual watch sessions. Visitors do not need
to sign in to either service. The Watchlist can be filtered by type, genre, and date
range.

To enable Trakt:

1. Create an application in [Trakt settings](https://app.trakt.tv/settings/apps).
2. Add its client ID to `.env.local` in the project root:

   ```text
   TRAKT_CLIENT_ID=your-client-id
   ```

The profile's history must be public for Trakt to return it without OAuth. The client
ID is used by a server-side API route and is not exposed to browsers. Trakt history
does not identify which streaming service a title was watched on.

Cloudflare production reads `TRAKT_CLIENT_ID` from the `trakt-api-key` Secrets Store
binding configured in `wrangler.jsonc`; local development reads it from `.env.local`.

Each route merges its checked-in snapshot (`src/data/anilist-history.json` or
`src/data/trakt-history.json`) with live results, keeping live entries when IDs overlap.
If a live API request fails, the snapshot is served on its own. The Watchlist indicates
when snapshot entries are included and their generation date. Refresh snapshots periodically.