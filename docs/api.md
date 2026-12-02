# API

Express API in `server/`, base path `/api/v1`. One API serves one client store.

The storefront calls it in two ways:
- **Server side:** directly at `API_URL` (default `http://localhost:4000`).
- **From the browser:** at `/api/v1/...` on the storefront's own address. `client/next.config.ts` forwards these requests to the API, so the browser never talks to the API host directly.

Request and response types come from `shared/` (`@clothing-store/shared`), the same package the storefront uses.

## Trying the API (Swagger)

With the server running (`npm start` or `npm run dev:server`), open **http://localhost:4000/api/docs**.

- Every endpoint is listed with its request and response formats and examples. **Try it out**, then **Execute**, sends a real request.
- **Admin endpoints:** run **POST /admin/auth/login** first. The browser keeps the session cookie and sends it with the next requests on the page.
- **Postman or Insomnia:** import **http://localhost:4000/api/docs.json**.
- **Production:** docs are on in development, and off in production unless `API_DOCS=true` is set in `server/.env`.

**Keep it up to date.** The docs list only endpoints that exist. When you add or change an endpoint, update `server/src/docs/openapi.ts` in the same change:
1. Add or edit its block under `paths`.
2. For the request body, use the route's own Zod schema with `fromZod(...)`, so the docs always match what the API validates.
3. Add any new response shape under `components.schemas`.
4. Add the path to the list in `server/tests/docs.test.ts`. That test fails if the docs and the list disagree.

## Public endpoints

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/health` | Server and database status |
| GET | `/products` | All published products (`ACTIVE`, `OUT_OF_STOCK`, `COMING_SOON`), newest first. Drafts and archived products are never returned. Response: `{ products: ProductSummary[] }` |
| GET | `/products/:slug` | One published product, or 404. Response: `{ product: ProductSummary }` |
| POST | `/orders` | Place a guest order (below). Limited to 20 requests per 10 minutes per IP. |

Admin endpoints (login, product and order management, stock) come in the next phase. Their routes will require a login.

## Placing an order

```http
POST /api/v1/orders
Idempotency-Key: 7f1c…  (a UUID; reuse it when retrying the same checkout)
Content-Type: application/json

{
  "customer": { "fullName": "…", "phone": "98…", "province": "Bagmati", "district": "Kathmandu",
                "municipality": "…", "ward": 3, "tole": "…", "landmark": "…", "instructions": "…",
                "paymentMethod": "cod" },
  "items": [{ "productId": "…", "variantId": "…", "quantity": 2, "unitPrice": 2450 }]
}
```

What the server does:

1. **Repeated submits:** if an order with this `Idempotency-Key` already exists, the server returns it with status 200 instead of creating another.
2. **Checks:**
   - It validates the customer details with the same rules as the checkout form (`shared/src/checkout.ts`).
   - It loads each product and checks that it can be ordered and that enough stock is left.
   - It compares each line's `unitPrice` with the current price. The browser's price is never charged; it is only used to catch prices that changed while the item sat in the cart.
3. **Saving, in one transaction:**
   - It reserves stock for every line. Each reservation is a single update that only succeeds while enough stock is left, so the last unit can't be sold twice.
   - It allocates the order number and saves the order.
   - If any step fails, everything is rolled back.
4. **Totals:** the subtotal uses the server's prices. The delivery fee comes from the delivery rules in `shared/src/store-settings.ts`.

Order numbers look like `CS-261130-0001`: the store's prefix, the date in Nepal time, then a counter that restarts each day.

**Response:** `201 { order: PlacedOrder }` for a new order, or `200 { order: PlacedOrder }` for a repeated submit.

## Errors

Every error has the same shape: `{ error: { code, message, details? } }`.

| Status | `code` | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Invalid body. `details` lists the problems. |
| 400 | `BAD_REQUEST` | Missing or invalid `Idempotency-Key` |
| 404 | `NOT_FOUND` | Unknown product or route |
| 409 | `CART_CHANGED` | Some lines can't be ordered as sent. `details.problems` lists each one: `{ variantId, name, reason, available?, unitPrice? }`, where `reason` is `OUT_OF_STOCK`, `PRICE_CHANGED` or `UNAVAILABLE`. The checkout page updates the cart and explains each change to the shopper. |
| 429 | `TOO_MANY_REQUESTS` | Rate limit reached |
| 500 | `INTERNAL_ERROR` | Unexpected error. Details are written to the server log only. |

## Data

- **Product** (`server/src/modules/products/product.model.ts`):
  - Variants (size, colour, SKU, stock, optional price) are stored inside the product, so stock can be reserved with one atomic update.
  - Slugs and SKUs are unique.
  - The original price can't be lower than the selling price.
- **Order** (`server/src/modules/orders/order.model.ts`):
  - Each line is saved as a copy of what was bought at the price charged, so later product edits don't change past orders.
  - Each order also stores its customer details, payment method, totals, status (starting at `PENDING`) and status history.
- **Counter:** the daily sequence used for order numbers.

## Demo data

`npm run seed` loads the 30 demo products from `server/src/seed/demo-products.ts`.

- **Re-running:** it updates the existing products instead of duplicating them. Product and variant ids stay the same, so carts saved in browsers keep working.
- **Reset:** `npm run seed -- --reset` deletes every product first.
- **Production:** the seed refuses to run.

## Tests

`npm test --workspace server` runs the API tests (Vitest + Supertest) against an in-memory MongoDB replica set. The tests cover:
- the product endpoints;
- order totals and order numbers;
- repeated submits;
- out-of-stock and changed-price refusals;
- delivery zones;
- two shoppers buying the last item at the same moment.
