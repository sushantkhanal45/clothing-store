# Clothing Store

Mobile-first clothing e-commerce storefront. Each client gets their own copy of this project, customised for their brand.

- `client/`: Next.js (App Router, TypeScript, Tailwind CSS)
- `server/`: Express API (TypeScript, MongoDB Atlas via Mongoose)

## Documentation

See [docs/](docs/README.md). The daily [progress log](docs/progress-log/) records what was built, decisions and next steps.

## Getting started

Requires Node.js 20.9+ and npm.

```bash
npm install
cp server/.env.example server/.env   # then fill in MONGODB_URI and JWT_SECRET
npm start                            # runs client and server together
```

- Client: http://localhost:3000
- API: http://localhost:4000/api/v1 (health check at `/api/v1/health`)

The server starts without a database in development if `MONGODB_URI` is empty.

## Scripts (from the root)

| Command | What it does |
| --- | --- |
| `npm start` / `npm run dev` | Client and server dev servers together ([start.js](start.js)) |
| `npm run dev:client` / `npm run dev:server` | One app only |
| `npm run build` | Production build of both apps |
| `npm run lint` | ESLint (client) |
| `npm run typecheck` | TypeScript checks for both apps |
| `npm test` | Tests (client: Vitest; server: Vitest + Supertest) |

## Customising for a client

Everything client-specific is marked **CLIENT SETTINGS** in the code:

1. **Store details**: `client/src/config/store.config.ts` (name, tagline, announcements, quick searches, social links, contact, menus)
2. **Homepage**: `client/src/config/homepage.config.ts` (turn sections on/off, reorder, edit copy and product limits)
3. **Brand colours**: the palette at the top of `client/src/app/globals.css`
4. **Photos**: put files in `client/public/images/` and register their paths in `client/src/constants/images.ts` (use a new file name when replacing a photo; see the note in that file). Sources of demo photos: [docs/image-credits.md](docs/image-credits.md)
5. **Products**: `client/src/data/demo/products.ts` for now (replaced by the client's catalogue later)
