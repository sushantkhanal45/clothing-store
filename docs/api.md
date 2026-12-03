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
| GET | `/products` | All published products (`ACTIVE`, `OUT_OF_STOCK`, `COMING_SOON`), newest first. Drafts and archived products are never returned, and neither are demo products once they're hidden (see [Admin settings](#admin-settings)). Response: `{ products: ProductSummary[] }` |
| GET | `/products/:slug` | One published product, or 404. Response: `{ product: ProductSummary }` |
| GET | `/store` | The store details saved in the admin (name, tagline, contact details, social links). Response: `{ store: StoreProfile | null }`; `null` until they're first saved, and the shop then uses its config files (see [Admin settings](#admin-settings)). |
| POST | `/orders` | Place a guest order (below). Limited to 20 requests per 10 minutes per IP. |

The admin endpoints below are for signed-in admins only (`POST /admin/auth/login` sets the session cookie).

## Admin dashboard

Signed-in admins only, like every admin endpoint.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/dashboard?range=7d` | Everything on the admin home page. `range` is `7d` (default) or `30d`. Returns `{ range, today, days, totals, previous, waiting, restock, restockTotal, topProducts, recentOrders }`. |

How the numbers are worked out (`server/src/modules/dashboard/admin-dashboard.service.ts`):
- **Days:** Nepal days (UTC+5:45), today so far included. `days` lists every day in the range, with `0` for days without orders.
- **Sales:** order totals, delivery included. Cancelled orders are left out of sales, orders and average order.
- **Comparison:** `previous` covers the same number of days just before, up to the same time of day, so a morning isn't compared with a whole day.
- **New customers:** phone numbers whose first order that wasn't cancelled falls in the period.
- **Waiting:** orders in New, Confirmed and Shipped, whenever they were placed.
- **Restock:** the store's own Active products with a size or colour sold out or at 2 or fewer (`LOW_STOCK_AT`), sold out first, up to 5. Demo products are never listed: their stock is staged so the shop shows "only 2 left" on some sizes.
- **Best sellers:** up to 5 products by units sold in the range, with their current name and photo.
- **Recent orders:** the 5 newest, any status.

## Admin orders

Signed-in admins only: every request goes through `authenticateAdmin` (the `store_admin_token` cookie from `POST /admin/auth/login`). Without a valid session, the answer is `401`.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/orders?status=&q=&page=` | Newest first, 20 per page. `q` matches the order number, customer name or phone digits. Returns `{ orders, page, pageSize, total, counts }`, where `counts` gives the number of orders per status (and ALL) for the tabs. |
| GET | `/admin/orders/:orderNumber` | One order with its status history. `404` if not found. |
| PATCH | `/admin/orders/:orderNumber/status` | Body `{ status, note? }`. Moves the order on. |

**Order steps** (`ORDER_STATUS_FLOW` in `shared/src/admin-orders.ts`): **New → Confirmed → Shipped → Delivered**, or **Cancelled**.
- **Stored value:** "New" is stored as `PENDING`.
- **Forward only:** steps can be skipped, for example a walk-in order straight to Delivered. Going backwards gets `409`.
- **Cancelling:** allowed until the order is delivered. It puts every item back in stock, in the same transaction.
- **Final:** Delivered and Cancelled can't be changed.
- **Two admins at once:** a change only applies if the order is still in the status the admin was looking at. The second one gets `409`, so stock is never returned twice.
- **History:** every change is recorded with the time, the admin's name and the optional note.
- **Main button:** `nextOrderStatus(status)` gives the usual next step, for the admin screen's main button.

## Admin customers

Signed-in admins only.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/customers?q=&sort=&page=` | Everyone who has ordered, 20 per page. `sort` is `recent` (latest order first, the default), `spent` or `orders`. `q` matches any name they ordered under, or phone digits. Returns `{ customers, page, pageSize, total, summary }`. |

How customers are worked out (`server/src/modules/customers/admin-customer.service.ts`):
- **One per phone number:** checkout has no accounts, so the phone number is the customer.
- **Name and district:** from their latest order, so a new spelling or a move shows up.
- **Orders and spent:** cancelled orders are left out; `cancelled` counts them. Someone whose only order was cancelled is still listed.
- **Summary:** all customers and how many ordered more than once, ignoring the search.
- **Cost:** it reads every order on each request, which is fine for one shop's orders.

## Admin products

Signed-in admins only.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/products?status=&q=&stock=&page=` | Every product, drafts and archived too, newest first, 20 per page. `q` matches the name or a SKU. `stock=low` keeps only the store's own products with a size or colour sold out or at 2 or fewer (demo products are left out: their stock is staged); the dashboard's restock list uses the same rule. Returns `{ products, page, pageSize, total, counts, runningLow }`. Each row has `totalStock`, `soldOut` (sizes/colours with none left) and `lowStock` (1 or 2 left). `counts` gives the number per status (and ALL) for the tabs; `runningLow` is how many products `stock=low` would show. |
| POST | `/admin/products` | Add a product (body below). `201` with `{ product }`. |
| GET | `/admin/products/:id` | One product for the edit form. `404` if not found. |
| PUT | `/admin/products/:id` | Save the edit form (same body). |
| PATCH | `/admin/products/:id/stock` | Quick stock change: `{ variants: [{ id, stock, stockWas }] }`. |

**The body** (`productInputSchema` in `shared/src/admin-products.ts`; the admin form checks it with the same rules before sending):
- name, category `{ slug, name }`, selling price;
- optional original price (not lower than the selling price), SKU and brand;
- colours `[{ name, hex }]` and sizes, plus `variants`: one `{ size, colour, stock }` for each colour/size pair;
- status (`availability`), the five labels (`flags`), tags, description, details, optional colour video link and search listing (`seo`);
- photos (`images`): up to 12, kept as sent. Uploading new photos isn't built yet.

**Rules:**
- **Address:** the slug comes from the name when the product is added (`linen-shirt`, then `linen-shirt-2`…) and never changes, so shared links keep working.
- **SKU:** leave it out to get one like `CS-7K2Q9D`; each colour/size gets `<sku>-<COLOUR>-<SIZE>`. A SKU that's already used gets `409`.
- **Editing sizes and colours:** send each existing colour/size with its `id`, so carts that hold it keep working. Ones without an `id` are added, and ones left out are removed.
- **Stock while editing:** send `stockWas`, the stock the form showed. The server applies the difference, so units sold while the form was open aren't added back. Stock never goes below 0.
- **Who sees it:** Active, Coming soon and Out of stock products are in the shop. Draft and Archived are hidden. There's no delete; Archived keeps the product for past orders.
- **Errors:** `400` lists each problem with its field (`details[].path`), which the form shows next to the field.

The admin screens are **Products** (list, search, status tabs, a quick **Stock** drawer) and the add/edit form. After each save they refresh the shop's product cache, so changes show straight away.

## Admin settings

Signed-in admins only.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/settings` | `{ settings: { showDemoProducts, demoProductCount, ownProductCount, store, updatedAt?, updatedBy? } }`. The counts are published products, so the admin can see what hiding the demos leaves in the shop. `store` is the saved store details, or `null`. |
| PATCH | `/admin/settings` | Body `{ showDemoProducts?: boolean, store?: StoreProfile }`, at least one. Only the settings sent are changed. Returns the settings. |

**Show or hide demo products.** The demo catalogue from `npm run seed` has `source: "DEMO"`. With `showDemoProducts: false`:
- **Shop:** `GET /products` and `GET /products/:slug` leave demo products out (a demo product's page is a 404).
- **Orders:** an order for a demo product, for example one still in a shopper's cart, is refused as `UNAVAILABLE`.
- **Nothing is deleted:** set it back to `true` to show them again.

The setting is stored in the `storesettings` collection (one document, `_id: "store"`); until it's saved, demo products are shown. In the admin it's the switch under **Settings › General › Demo products**, which also refreshes the shop's product cache, so the change shows straight away. Shop tabs already open in the same browser reload their data too. New visits see the change at once; a shop page someone else already has open can show the old list for up to 5 minutes, but hidden demo products can't be ordered from it.

**Store details and social links** (`storeProfileSchema` in `shared/src/store-profile.ts`). `store` is always sent as a whole:
- **Details:** `name` (required), `tagline`, `contact` `{ phone, email, address, hours, mapUrl }` and `social` `{ whatsapp, instagram, facebook, tiktok, youtube }`.
- **Empty means hidden:** the shop leaves out any detail or link that's empty.
- **Links:** `https://` is added when it's missing. Each social link must be on that network's site (Instagram on instagram.com, YouTube on youtube.com or youtu.be, and so on).
- **WhatsApp:** a Nepali mobile number, saved as 10 digits (`+977 981-234 5678` becomes `9812345678`). The shop turns it into a `https://wa.me/977…` chat link.
- **Errors:** `400` names each field, for example `details[].path` `["store", "social", "instagram"]`.
- **Before the first save:** `store` is `null` and the shop uses `client/src/config/store.config.ts` and `social.config.ts`.

In the admin, these are **Settings › General** (name, tagline, contact) and **Settings › Social links**. Saving refreshes the shop's cached store details (cache tag `store`): the header, footer, menu, Contact page, product pages and the homepage's Instagram section show the change straight away, and shop tabs open in the same browser update too.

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
- **Handing the store over:** hide the demo products with the switch in **Settings › General** instead of deleting them.

## Tests

`npm test --workspace server` runs the API tests (Vitest + Supertest) against an in-memory MongoDB replica set. The tests cover:
- the product endpoints;
- order totals and order numbers;
- repeated submits;
- out-of-stock and changed-price refusals;
- delivery zones;
- two shoppers buying the last item at the same moment;
- admin orders;
- the admin dashboard (Nepal days, the comparison period, new customers, the restock list);
- admin customers (one per phone, latest name and district, cancelled orders, search, sorting, paging) and the products' Running low filter;
- admin settings: the demo switch, and store details and social links (tidied links, refused links, nothing saved on errors);
- admin products (adding, editing without losing units sold meanwhile, quick stock changes).
