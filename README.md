# Roll For Anything

A universal tabletop decision roller & Jackbox-style party web app inspired by *Roll for Sandwich*, running on Cloudflare Workers + Durable Objects at **https://roll.kaderade.com**.

## Features

- **Universal Roll Boards**: Start with a single list (dinner, drinks, weekend plans, anything) or add multiple steps/categories to chain together a full combo, plus starter templates including *Roll for Sandwich*.
- **Auto-Selected RPG Dice**: Automatically picks the right tabletop die (`d2`, `d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`) based on the number of options. Leftover die faces can be set to **Re-roll** or **Wild / Host's Choice**.
- **Virtual & In-Person Modes**:
  - **Virtual Die**: Unbiased Web Crypto RNG (`crypto.getRandomValues`) with faceted polyhedral SVG dice, felt-tray tumbling & landing animation, and optional synthesized tabletop sound effects.
  - **In-Person Die**: Tells you which real die to grab and lets you tap/enter the number you rolled physically.
- **Jackbox-Style Party Sessions**:
  - Host starts a party room to get a 4-letter party code, shareable invite link, and QR code.
  - Friends join on their phones with the code + a nickname to submit options in real time.
  - Host controls locking submissions, switching categories/modes, and triggering synchronized live rolls across all connected devices.
  - Powered by **Cloudflare Durable Objects** with SQLite storage and WebSocket Hibernation.

## Local Development

```bash
npm install
npm run cf-typegen
npm run dev
```

This builds the Vite client bundle into `dist/client` and starts `wrangler dev` with local Durable Object SQLite storage and WebSockets on `http://localhost:8787`.

## Scripts

- `npm run dev` — Build client and run local Cloudflare Worker + Durable Object dev server
- `npm run build` — Build both client (`dist/client`) and Worker bundle (`dist/worker`)
- `npm run typecheck` — Run strict TypeScript checking across client, shared, and Worker code
- `npm run deploy` — Build client and deploy to Cloudflare Workers (`roll.kaderade.com`)
