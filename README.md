# Clothing Store

Mobile-first clothing e-commerce storefront. Each client gets their own copy of this project, customised for their brand.

- `client/`: Next.js (App Router, TypeScript, Tailwind CSS)
- `server/`: Express API (TypeScript, MongoDB Atlas via Mongoose): products, orders, stock
- `shared/`: rules both apps must agree on (checkout validation, delivery fees, Nepal address data, product and order types), built automatically on `npm install`

## Documentation

See [docs/](docs/README.md). The daily [progress log](docs/progress-log/) records what was built, decisions and next steps.

## Getting started

Requires Node.js 20.9+ and npm.

```bash
npm install                          # also builds shared/
cp server/.env.example server/.env   # then fill in MONGODB_URI and JWT_SECRET
npm run seed                         # load the 30 demo products into MongoDB
npm start                            # runs client and server together
```

- Client: http://localhost:3000
- API: http://localhost:4000/api/v1 (health check at `/api/v1/health`)
- API docs (Swagger, try every endpoint in the browser): http://localhost:4000/api/docs

The storefront reads products from the API, so start the server (and seed it) before the client. Browsers call `/api/v1/...` on the storefront, which forwards to the API (`API_URL`, default http://localhost:4000; see `client/.env.example`).

**MongoDB Atlas:** if the server can't connect ("SSL alert number 80" or "IP isn't whitelisted"), add your current IP in Atlas under *Network Access*.

## Scripts (from the root)

| Command | What it does |
| --- | --- |
| `npm start` / `npm run dev` | Client and server dev servers together ([start.js](start.js)) |
| `npm run dev:client` / `npm run dev:server` | One app only |
| `npm run seed` | Add or update the demo products (`npm run seed -- --reset` deletes all products first). Not allowed in production. |
| `npm run build` | Production build (shared, server, client). The API must be running: pages are prerendered from its data. Set `NEXT_PUBLIC_SITE_URL` in `client/.env.local` to the shop's real address first: the sitemap, robots.txt and canonical links use it (the build warns if it's missing). |
| `npm run lint` | ESLint (client) |
| `npm run typecheck` | TypeScript checks for all workspaces |
| `npm test` | Tests (shared and client: Vitest; server: Vitest + Supertest against an in-memory MongoDB, downloaded on first run) |

## Customising for a client

Everything client-specific is marked **CLIENT SETTINGS** in the code:

1. **Store details**: `client/src/config/store.config.ts` (name, tagline, announcements, quick searches, social links, contact, menus)
2. **Homepage**: `client/src/config/homepage.config.ts` (turn sections on/off, reorder, edit copy and product limits)
3. **Brand colours**: the palette at the top of `client/src/app/globals.css`
4. **Photos**: put files in `client/public/images/` and register their paths in `client/src/constants/images.ts` (use a new file name when replacing a photo; see the note in that file). Sources of demo photos: [docs/image-credits.md](docs/image-credits.md)
5. **Order rules**: `shared/src/store-settings.ts` (order number prefix, plus the starting delivery fees, free-delivery amount and ways to pay; used by both apps). The owner changes delivery and payment later in the admin, under **Settings › Delivery & payment**.
6. **Products**: in MongoDB. Demo products come from `server/src/seed/demo-products.ts` (`npm run seed`); the admin dashboard and bulk import will replace this
