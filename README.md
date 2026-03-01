# NOSO Ninja Standings Dashboard

Live-updating TanStack Start + Tailwind dashboard for NOSO results, focused on:

- Event selection (default: `Steel Peak Ninja - Feb 28 - Mar 1 - NOSO Season 1 Qualifier 2`)
- Category selection (default: `9U Female`)
- Auto-refresh every 10 seconds

Data is fetched server-side from the NinjaWorks embed behind:

- `https://ninjaobstaclesportsontario.ca/results/`
- `https://timing.ninjaworks.com/embed/101/20749/1377/`

## Run locally

1. Install dependencies:

   `npm install`

2. Start dev server:

   `npm run dev`

3. Open:

   `http://localhost:3000`

## Useful scripts

- `npm run lint` - ESLint checks
- `npm run build` - production build
- `npm run preview` - preview production build

## API route

`GET /api/noso-standings`

Optional query params:

- `competitionId`
- `division`

Example:

`/api/noso-standings?competitionId=11412&division=9U%20Female`
