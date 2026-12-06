# API

Express API in `server/`, base path `/api/v1`. One API serves one client store.

The storefront calls it in two ways:
- **Server side:** directly at `API_URL` (default `http://localhost:4000`). It's the address only, such as `https://myshop.vercel.app`; a trailing slash is dropped. `client/next.config.ts` checks it first (`client/src/lib/api-url.ts`): if it's mistyped, or not set on Vercel, `next build` and `next dev` stop with what to fix, and on Vercel the last good deployment stays live.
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
| GET | `/health` | Server and database status, for uptime monitors. It pings MongoDB (reconnecting first if needed) and answers `200` when MongoDB answers, `503` when it doesn't within 5 seconds. Never cached. |
| GET | `/products` | All published products (`ACTIVE`, `OUT_OF_STOCK`, `COMING_SOON`) of the catalogue the shop shows, newest first: the demo products while the demo switch is on, otherwise the store's own, never both (see [Admin settings](#admin-settings)). Drafts and archived products are never returned. A variant's `stock` is exact up to 10 and reads 10 above that (`PUBLIC_STOCK_LIMIT`, the most one order line may hold), so the store's real counts stay private; the admin endpoints give them exactly. Response: `{ products: ProductSummary[] }` |
| GET | `/products/:slug` | One product that `GET /products` would return, or 404. Response: `{ product: ProductSummary }` |
| GET | `/store` | What the shop shows and charges, as set in the admin. Response: `{ store: StoreProfile | null, delivery: DeliverySettings, paymentMethods: PaymentMethod[], announcements: CustomAnnouncement[], categories: Department[] }`. `categories` are the departments and their categories in menu order, hidden ones included (`visible: false`), or the starting list (see [Admin categories](#admin-categories)). `store` (name, tagline, contact details, social links) is `null` until first saved, and the shop then uses its config files. `delivery` and `paymentMethods` are the saved ones, or the starting values from `shared/src/store-settings.ts`. `announcements` are the announcement bar's own messages in order, turned-off ones included (`enabled: false`); see [Admin settings](#admin-settings). |
| GET | `/collections` | The collections the shop shows (New Arrivals, Sale…): the visible ones in order, or the starting list (see [Admin collections](#admin-collections)). Response: `{ collections: Collection[] }`. Each has a `source` saying which products are in it; the shop works that out from `/products`. |
| GET | `/homepage` | The homepage published from the admin: `{ configuration, updatedAt? }`, where `configuration` is `{ sections }`, or `null` until the first publish (see [Homepage](#homepage)). |
| POST | `/orders` | Place a guest order (below). Limited to 20 requests per 10 minutes per IP, and 3 orders per mobile number in 24 hours. |
| POST | `/orders/lookup` | A shopper checks an order with its number and mobile number ([below](#looking-up-an-order)). |

### Copies kept by Vercel's network

On Vercel, the answers of `GET /products`, `/products/:slug`, `/store`, `/collections` and `/homepage` are kept by Vercel's network (`server/src/core/cache/public-cache.ts`). The shop's server then gets them without waking the API or the database, and those requests don't count towards the 300-a-minute limit.

- **How long:** fresh for 60 seconds (`Vercel-CDN-Cache-Control: max-age=60, stale-if-error=86400`). If the API fails, for example while the database connection is down, the last good copy is served for up to a day instead. Only Vercel reads this header; it isn't passed on to browsers or the shop's server.
- **Cleared at once:** every copy carries the tag `api-public` (`Vercel-Cache-Tag`). Any successful admin change (signing in and out aren't changes) deletes them all before its answer goes out, so the shop's refresh straight after gets the new data. A new order deletes them in the background, as stock went down. If clearing fails or takes over 3 seconds, the change still goes through, the server log says so, and the copies run out within the minute. A request already on its way when a change is saved can also leave an old copy, for at most that minute.
- **Never kept:** errors (a 404 for an unknown product, a 503 while the database is down), `/health`, the admin's answers, and orders. Kept answers leave out the rate limit's `RateLimit` headers, which describe whoever asked first.
- **Checking it:** a kept answer comes back with `x-vercel-cache: HIT`; the first one after a change with `MISS` or `REVALIDATED`. Each deployment starts with nothing kept.
- **Off Vercel** (your computer, the tests) nothing is kept, and clearing does nothing.

The admin endpoints below are for signed-in admins only (`POST /admin/auth/login` sets the session cookie).

**Signing in** (`POST /admin/auth/login`, body `{ email, password }`):
- Sets the `store_admin_token` cookie: HttpOnly, SameSite=Strict, path `/` (the whole site, so the shop's own server can tell the admin's cache refreshes from anyone else's). The same answer clears the cookie's older copy at path `/api/v1`, which browsers would otherwise send first.
- The sign-in and the cookie both last `JWT_EXPIRES_IN` from `server/.env` (`1d` by default; `30m`, `12h` and so on also work). The value is checked when the server starts.
- **The example secret is refused:** in production, while `JWT_SECRET` is still the example from `server/.env.example` (it starts with `change-me`), signing in answers `503 JWT_SECRET_IS_EXAMPLE` and no admin token is accepted. Anyone can read that example, so they could make their own admin token. The server log says so at startup.
- Tokens signed up to a minute "in the future" are accepted, for servers whose clocks are slightly apart.
- 10 wrong passwords per 15 minutes from one IP, then `429 TOO_MANY_REQUESTS` until the 15 minutes are up. Successful sign-ins don't count, so an admin signing in on several devices is never locked out.
- A wrong email, a disabled account and a wrong password all get the same `401`, and take about as long: the password is always checked, against a stand-in when there's no account. So neither the answer nor its timing shows which emails belong to admins.
- `POST /admin/auth/logout` ends this sign-in on the server and clears the cookie. Each sign-in has its own id (`sid` in the token); signing out records it in `ended_sessions` until the sign-in would have run out, so a copy of the cookie gets `401` ("You signed out. Please sign in again.") while the admin's other sign-ins carry on. If the record can't be saved, the cookie is still cleared and the server log says so. Sign-ins made before this was added have no id: signing out only clears their cookie, and they run out within a day.
- `GET /admin/auth/me` returns the signed-in admin.

**Forgotten password** (the **Forgot your password?** link on the sign-in page):
- `POST /admin/auth/forgot-password`, body `{ email }`: if the email belongs to an active admin, it emails them a link to `/admin/reset-password#token=…`. The answer is always the same `200`, and it goes out before the email is even looked up: looking up, saving the link and sending the email happen after it (kept running on Vercel with `waitUntil`). So neither the answer nor its timing shows who is an admin. A failed email is only logged.
- **The link:** works once, for 30 minutes (`PASSWORD_RESET_MINUTES`). Asking again replaces it, and each admin gets at most one email a minute, even when asked several times at the same moment (checked and saved in one step). The token is in the link's `#` part, which browsers never send to a server. The database keeps only its SHA-256.
- `POST /admin/auth/reset-password`, body `{ token, newPassword }` (12 to 128 characters): sets the password, signs this browser in (the session cookie, as for signing in) and every other device out. A wrong, used or expired link gets `400 RESET_LINK_INVALID`.
- **Limits per IP:** 5 reset emails per 15 minutes, and 10 failed resets per 15 minutes.
- **Email:** sent over SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` in `server/.env`; see `server/.env.example`). Links use `SITE_URL`, or the first of `CORS_ORIGINS`. Without SMTP, development prints the email in the server log. Production answers `501 MAIL_NOT_SET_UP` to every request, so the sign-in page can say to ask the developer.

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
| GET | `/admin/orders/:orderNumber` | One order with its status history and `source`. `404` if not found. |
| POST | `/admin/orders` | Saves an order the shop took itself (WhatsApp, phone, social media, walk-in). See [Entering an order in the admin](#entering-an-order-in-the-admin). |
| PATCH | `/admin/orders/:orderNumber/status` | Body `{ status, note? }`. Moves the order on. Returns `{ order, stockNotReturned }`: the lines a cancel couldn't put back in stock (below), or `[]`. |

**Order steps** (`ORDER_STATUS_FLOW` in `shared/src/admin-orders.ts`): **New → Confirmed → Shipped → Delivered**, or **Cancelled**.
- **Stored value:** "New" is stored as `PENDING`.
- **Forward only:** steps can be skipped, for example a walk-in order straight to Delivered. Going backwards gets `409`.
- **Cancelling:** allowed until the order is delivered. It puts every item back in stock, in the same transaction. If an item's product, or its size and colour, was removed since the order was placed, that item's stock has nowhere to go back to: the order is still cancelled, the cancel's note in the history names the item ("Not put back in stock, as the product or that size and colour was removed: Linen Shirt (M, Navy) × 2."), and the answer lists it in `stockNotReturned`.
- **Final:** Delivered and Cancelled can't be changed.
- **Two admins at once:** a change only applies if the order is still in the status the admin was looking at. The second one gets `409`, so stock is never returned twice.
- **History:** every change is recorded with the time, the admin's name and the optional note.
- **Main button:** `nextOrderStatus(status)` gives the usual next step, for the admin screen's main button.

### Entering an order in the admin

**Orders › Create order** saves an order the shop took on WhatsApp, by phone, on social media or in the shop. Like the checkout, it needs a UUID in the `Idempotency-Key` header.

```http
POST /api/v1/admin/orders
Idempotency-Key: 3b2e…  (a UUID; reuse it when retrying the same order)
Content-Type: application/json

{
  "source": "WHATSAPP",
  "customer": { "fullName": "…", "phone": "98XXXXXXXX", "zone": "OUTSIDE_VALLEY",
                "address": "Bus Park Road, Ghorahi-5, Dang", "paymentMethod": "cod" },
  "items": [{ "productId": "…", "variantId": "…", "quantity": 2, "unitPrice": 2499 }],
  "deliveryFee": 150,
  "discount": 200,
  "note": "Paid Rs. 500 in advance online"
}
```

It is checked and saved like a checkout order (`createAdminOrderSchema` in `shared/src/admin-orders.ts`):
- **Customer:** the checkout's rules. Any of the shop's ways to pay is accepted, including one the checkout doesn't offer at the moment.
- **Source:** `WHATSAPP`, `PHONE`, `SOCIAL` or `WALK_IN`. Orders from the website have `WEBSITE`, and so do orders saved before this field existed.
- **Products:** each line must be Active, from the catalogue the shop shows (the demo products or the store's own), in stock and at the price the form showed (`409 CART_CHANGED` with the `problems`, as for the checkout). Up to 100 of one size/colour. The form's product search asks for `GET /admin/products?status=ACTIVE&inShop=true`, so it offers only those.
- **Delivery charge:** set by the admin. The form fills in the store's usual charge for the delivery area, but any amount from 0 to Rs. 5,000 is accepted.
- **Discount:** optional, in whole rupees, up to the order's total (otherwise `400` with the problem at `discount`). The order's total is `subtotal + deliveryFee - discount`. Shoppers see the discount when they look the order up.
- **Note:** optional, up to 300 characters. It is saved in the first history entry, with the admin's name as who placed the order. Shoppers don't see it.
- **Saving:** in one transaction, as for the checkout: stock reserved, order numbered from the same daily counter, order saved.

**Response:** `201 { order: AdminOrder }`, or `200` with the same order when the request is repeated with the same key. A key reused for a different order gets `409 IDEMPOTENCY_KEY_REUSED`.

## Admin customers

Signed-in admins only.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/customers?q=&sort=&page=` | Everyone who has ordered, 20 per page. `sort` is `recent` (latest order first, the default), `spent` or `orders`. `q` matches any name they ordered under, or phone digits. Returns `{ customers, page, pageSize, total, summary }`. |

How customers are worked out (`server/src/modules/customers/admin-customer.service.ts`):
- **One per phone number:** checkout has no accounts, so the phone number is the customer.
- **Name and delivery area:** from their latest order, so a new spelling or a move shows up. For orders placed before 7 Dec 2026, the area comes from the order's district.
- **Orders and spent:** cancelled orders are left out; `cancelled` counts them. Someone whose only order was cancelled is still listed.
- **Summary:** all customers and how many ordered more than once, ignoring the search.
- **Cost:** it reads every order on each request, which is fine for one shop's orders.

## Admin products

Signed-in admins only.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/products?status=&q=&category=&stock=&inShop=&page=` | Every product, drafts and archived too, newest first, 20 per page. `q` matches the name or a SKU. `category` keeps the products in that category (`men-shirts`), or in any category of that department (`men`). `stock=low` keeps only the store's own products with a size or colour sold out or at 2 or fewer (demo products are left out: their stock is staged); the dashboard's restock list uses the same rule. `inShop=true` keeps only the products customers can see in the shop now (the same as `GET /products`); Create order uses it. Returns `{ products, page, pageSize, total, counts, runningLow }`. Each row has `totalStock`, `soldOut` (sizes/colours with none left) and `lowStock` (1 or 2 left). `counts` gives the number per status (and ALL) for the tabs; `runningLow` is how many products `stock=low` would show. |
| POST | `/admin/products` | Add a product (body below). `201` with `{ product }`. |
| GET | `/admin/products/:id` | One product for the edit form. `404` if not found. |
| PUT | `/admin/products/:id` | Save the edit form (same body). |
| PATCH | `/admin/products/:id/stock` | Quick stock change: `{ variants: [{ id, stock, stockWas }] }`. |
| GET | `/admin/products/export?status=&q=&stock=` | CSV file of every product the list would show (all pages, up to 5,000), in the bulk import's columns. See below. |
| POST | `/admin/products/import` | Bulk import: `{ dryRun, products: [ProductInput with sku] }`. See below. |

**The body** (`productInputSchema` in `shared/src/admin-products.ts`; the admin form checks it with the same rules before sending):
- name, category `{ slug, name }`, selling price;
- optional original price (not lower than the selling price), SKU and brand;
- colours `[{ name, hex }]` and sizes, plus `variants`: one `{ size, colour, stock }` for each colour/size pair;
- status (`availability`), the five labels (`flags`), tags, description, details, optional colour video link and search listing (`seo`);
- optional specifications (`specs`): up to 30 `{ label, value }` lines, like `{ label: "Material", value: "100% linen" }`, each label once;
- photos (`images`): up to 12, kept as sent. A photo can name one of the product's colours (`colour`); the product page then shows it when that colour is picked. Uploading new photos isn't built yet;
- a new colour/size may bring its own `sku` (bulk import); otherwise one is made.

**Rules:**
- **Address:** the slug comes from the name when the product is added (`linen-shirt`, then `linen-shirt-2`…) and never changes, so shared links keep working.
- **SKU:** leave it out to get one like `CS-7K2Q9D`; each colour/size gets `<sku>-<COLOUR>-<SIZE>`. A SKU that's already used gets `409`.
- **Editing sizes and colours:** send each existing colour/size with its `id`, so carts that hold it keep working. Ones without an `id` are added, and ones left out are removed.
- **Stock while editing:** send `stockWas`, the stock the form showed. The server applies the difference, so units sold while the form was open aren't added back. Stock never goes below 0.
- **Who sees it:** Active, Coming soon and Out of stock products are in the shop. Draft and Archived are hidden. There's no delete; Archived keeps the product for past orders.
- **Category:** must be one the shop has (hidden ones too); otherwise `400` on `category`. The saved name is the shop's current one, whatever name was sent.
- **Errors:** `400` lists each problem with its field (`details[].path`), which the form shows next to the field.

The admin screens are **Products** (list, search, status tabs, a quick **Stock** drawer, **Import** and **Export**) and the add/edit form. After each save they refresh the shop's product cache, so changes show straight away.

### Bulk import and export

The file is a CSV with the columns of `docs/product-import-template.xlsx`: one row per colour and size, product details on each product's first row, rows with the same Product code making one product. The rules are in `shared/src/product-import.ts`.

The Import dialog's **Excel template** link downloads that template with the store's own categories: the admin rewrites its Lists sheet from the store's categories (hidden ones too, as the import accepts them) and points the Products sheet's Category drop-down at them (`client/src/features/admin/lib/import-template.ts`). It's done in the browser with its built-in zip support, from the copy in `client/public/templates/`. If that fails, the plain template downloads, with the starting categories.

- **Reading the file** happens in the browser (`readProductSheet`). Columns are matched by name, in any order; unknown columns are skipped. Each problem is reported with its row and column, using the product form's rules. A colour's swatch is filled in for common colour names; others need a Colour hex.
- **Import** (`POST /admin/products/import`) adds new products only. Each product is checked on its own, so one with problems doesn't stop the others:
  - a Product code (`sku`) the shop already uses is refused, so an import never changes existing products; so is a variant `sku` that's taken;
  - `dryRun: true` checks everything and saves nothing; the admin's Import dialog does this first and shows every problem by row before anything is saved;
  - the answer is `{ dryRun, created, results: [{ status: "ready" | "created" | "failed", id?, issues: [{ path, message }] }] }`, in the order sent;
  - up to 500 products at a time, and the body may be up to 10 MB (other endpoints: 1 MB);
  - products are saved 8 at a time rather than one after another, and their slugs are worked out together in one query (two products named "Kurta Set" become `kurta-set` and `kurta-set-2`, in file order). With the database far from the API, each step takes a fifth of a second, so this matters for big files.
- **The admin's Import dialog** sends the file in batches of 100 products, for the check and for saving, and shows "Importing… N of M products done". If a batch fails part-way (the connection drops, say), the products already saved stay saved, and the rest are listed as not imported, with a note to import the same file again: the saved ones are then refused as already in the shop, and only the rest are added.
- **Export** (`GET /admin/products/export`) uses the list's filters and gives the same columns, UTF-8 with a byte-order mark so Excel reads it correctly. Text that starts with `=`, `+`, `-` or `@` gets a leading `'` so Excel doesn't run it as a formula; the import removes it again. An exported file imports as new products once the Product codes are changed.

## Admin categories

Signed-in admins only. The shop's departments (Women, Men…) and the categories inside them. They make the shop's menu and category pages, and every product goes in one category.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/categories` | Departments and their categories in menu order, hidden ones included, each with `products` (how many products of any status are in it). Returns `{ departments }`. |
| POST | `/admin/categories` | Add a department (`{ name, description?, image?, visible? }`) or a category in one (add `parent`, the department's slug). It goes at the end. `201`. |
| PUT | `/admin/categories/:slug` | Rename, describe, change the photo, hide or show: `{ name, description, image?, visible }`. Without `image` the photo stays; `""` removes it. |
| DELETE | `/admin/categories/:slug` | Delete an empty one. |
| PUT | `/admin/categories/order` | `{ parent, order }`: the departments (`parent: null`) or one department's categories, every one listed once, in the new order. |

Every change answers with the whole list, like `GET`.

**Rules** (`server/src/modules/categories/`, shapes and checks in `shared/src/categories.ts`):
- **Starting list:** until the owner first changes something, nothing is saved and `DEFAULT_CATEGORIES` is used (the original menu: 5 departments, 36 categories). The first change saves that list, then applies itself.
- **Slugs** are made from the name when added and never change, so links and products keep working after a rename. A department's slug has no hyphen ("Home & Living" → `homeliving`); a category's starts with its department's (`women-sarees`). So the department of any product is the first part of its category slug, which the shop's filters rely on. A category can't move to another department.
- **Names** must be different within a department, and between departments (`400` on `name`).
- **Renaming a category** renames it on its products too (each product keeps a copy of its category's name). That isn't counted as an edit to the products.
- **Photo** (`image`): shown on the homepage's Shop by category tiles. An https:// link (`400` on `image` otherwise), since photo upload isn't set up yet; the starting departments and Women › Ethnic Wear have demo photos from the site (`/images/…`). Categories saved before photos existed keep their starting photo until it's changed. Without a photo, the tile shows a photo of a product in it.
- **Hidden:** out of the menu, and its page is gone. A hidden department hides all its categories. Products in a hidden category still show in Shop all, search and the department's page; to take them out of the shop, set them to Draft.
- **Deleting:** only a category with no products (of any status), or a department with no categories; never the last department. Otherwise `409` with what to do, for example "1 product is in Shirts. Move it to another category first, or hide Shirts instead."
- **Order:** a list that doesn't match (a category added or deleted meanwhile) gets `409`.

**The shop:** `GET /store` returns the categories. The menu is New Arrivals, the visible departments with their visible categories, then Sale (`menuConfig` in `client/src/config/store.config.ts` adds the extras and a promo card per department). Public product lists also give each product its `departmentName`, for the filters. The homepage's **Shop by category** tiles are departments and categories chosen on the admin's Homepage screen (`{ category: "women" }` in the homepage's `category-tiles` section): each shows the category's current name and photo, and is left out while the category is hidden or has no products in the shop. Tiles saved before this (`{ label, href, image }`) still work; one pointing to a `/categories/…` page is shown as that category. After each change the admin refreshes the shop's cache, so the menu changes straight away.

**Admin screen:** **Categories**: open a department to see its categories, with how many products are in each. Move up and down, hide or show with the eye, and edit or delete in a side panel. The side panel also sets the photo: paste a link, or pick one of its products' photos. **Homepage › Shop by category** chooses the tiles and their order. The product form lists hidden categories too, marked "(hidden in the shop)".

## Admin collections

Signed-in admins only. A collection is a group of products for a campaign or season, with its own page in the shop at `/collections/<slug>`.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/collections` | Every collection in order, hidden ones included, each with `products` (how many the shop shows in it now). Hand-picked ones also have `picked`: their products as product-list rows, in order, any status. Returns `{ collections }`. |
| POST | `/admin/collections` | Add one: `{ title, description?, visible?, source }`. It goes at the end. `201`. |
| PUT | `/admin/collections/:slug` | Change the title, description, visibility or source. Same body as adding. |
| DELETE | `/admin/collections/:slug` | Delete it. Its products stay. |
| PUT | `/admin/collections/order` | `{ order }`: every collection's slug, once each, in the new order. |

Every change answers with the whole list, as GET does.

**Which products are in it** (`source`):
- `{ kind: "flag", flag }`: every product with that flag set in its form (Labels & placement): `newArrival`, `bestSeller`, `trending`, `onSale` or `featured`.
- `{ kind: "tag", tag }`: every product with that tag. The product form offers these tags under "Also show in".
- `{ kind: "manual", productSlugs }`: products picked one by one, shown in that order. Up to 200. Slugs that aren't a product are dropped when saving. Drafts can be picked; they show once published.

**Rules** (`server/src/modules/collections/`, shapes and checks in `shared/src/collections.ts`):
- **Starting list:** until the owner first changes something, nothing is saved and `DEFAULT_COLLECTIONS` is used: New Arrivals, Best Sellers, Trending Now, Sale, The Festive Edit and Winter Layers, the slugs the shop's menu and home page link to. The first change saves that list, then applies itself.
- **Slugs** are made from the title when added and never change, so links keep working after a rename ("Owner's Picks" → `owners-picks`, then `owners-picks-2` if taken).
- **Titles** must differ, ignoring case. Otherwise `400` on `title`.
- **Hidden:** the page is gone (404) and it's left out of `GET /collections`. Its products still show everywhere else.
- **Deleting:** always allowed, but links to the collection elsewhere in the shop stop working. The admin warns about that and suggests hiding instead.
- **Order:** a list that doesn't match (one added or deleted meanwhile) gets `409`.

**The shop:** collection pages, the sitemap and the product form's "Also show in" tags follow `GET /collections`. After each change the admin refreshes the shop's cache, so pages change straight away. The homepage's product rows pick their own products (see [Homepage](#homepage)); a row can't follow a collection yet.

**Admin screen:** **Collections** lists each collection with how many products it has in the shop. Hide or show one with the eye, move it up or down, and edit or delete it in a side panel. A hand-picked collection has a product search for adding products, and its picks can be reordered or removed.

## Homepage

The homepage's sections, in order, as published from the admin's **Homepage** screen. The admin endpoints are for signed-in admins only.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/homepage` | Public. `{ configuration, updatedAt? }`: `configuration` is `{ sections }`, or `null` until the first publish. |
| GET | `/admin/homepage` | The same, for the Homepage screen, plus `updatedBy`: the name of the admin who published it (kept out of the public answer). |
| PUT | `/admin/homepage` | Publish. The body is the whole configuration, `{ sections }`, and replaces the saved one. Returns it as `GET` does. |

- **Sections** (`homepageConfigurationSchema` in `shared/src/homepage.ts`): 1 to 30, each with its own `id` (a repeated one gets `400` on `sections`), `enabled`, and a `type`: `hero`, `category-tiles`, `product-rail`, `featured-collection`, `campaign-banner`, `shop-the-look`, `instagram`, `brand-story` or `offer-carousel`.
- **Links** in buttons, tiles and Instagram posts must be a page on this shop (`/shop`, `/categories/women?sort=new`) or a full `https://` (or `http://`) web address; see `isSafeLink` in `shared/src/links.ts`. Anything else gets `400` on that field, with "Use a page on this shop, like /shop, or a full link starting with https://". That rules out `javascript:` and `data:` links, which could run code; `//other.site` and `/\other.site`, which browsers open as another site; and links with spaces or line breaks. Announcement bar links follow the same rule.
- **Photo focus** (`media.focus`, the photo's CSS `object-position`, such as `50% 24%` or `center top`): letters, digits, spaces, `.`, `%` and `-` only, up to 100 characters, so it can't carry other CSS into the page. Anything else gets `400` with "Use a position such as 50% 30% or center top".
- **Products** in the hero and the product rows are picked by `source`: a flag (`newArrival`, `bestSeller`…), a tag, or hand-picked product slugs. A `collection` source is accepted but the shop doesn't follow it yet.
- **Shop by category** tiles name a department or category (`{ category: "women" }`), and the shop shows its current name, page and photo (see [Admin categories](#admin-categories)).
- **Photos** (`desktopUrl` and `mobileUrl` in the hero and banners, the offer carousel's background, Instagram posts) are links of up to 2,048 characters, and the API takes any. The shop resizes photos on this site (`/images/…`) and on Cloudinary for each screen, and shows a photo from any other site as it is (`resizable` in `client/src/lib/images.ts`). The Homepage screen previews the hero and campaign photos, and warns when a link isn't a full `https://` link or a photo on this site, or doesn't open a photo.
- **Errors:** `400` lists each problem with its place in the body (`details[].path`, such as `["sections", 0, "slides", 1, "primaryCta", "href"]`). The Homepage screen shows the first one. Nothing is saved.

**The shop** reads `GET /homepage` (cache tag `homepage`). Until a homepage is published, or when the API can't be reached (as while a first deploy builds), it uses the built-in layout in `client/src/config/homepage.config.ts`. Publishing refreshes the shop's cache, so the change shows straight away.

**Admin screen:** **Homepage** has tabs for the hero banner, Shop by category, campaign banners, the order and visibility of sections, and the announcement bar. **Publish** saves them together, except the announcement bar, which saves each change by itself to the settings ([below](#admin-settings)).

## Admin settings

Signed-in admins only.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/admin/settings` | `{ settings: { showDemoProducts, demoProductCount, ownProductCount, store, delivery, paymentMethods, announcements, updatedAt?, updatedBy? } }`. The counts are published products, so the admin can see what the shop shows with the demo switch on and off. `store` is the saved store details, or `null`. |
| PATCH | `/admin/settings` | Body `{ showDemoProducts?, store?, delivery?, paymentMethods?, announcements? }`, at least one. Only the parts sent are changed. Returns the settings. |
| POST | `/admin/auth/password` | Change the signed-in admin's password (below). |

**No Save button.** The admin's Settings screen saves each part on its own as it's edited: typing saves once the admin pauses (under a second) or leaves the box, switches save at once, and a status by the tabs says "Saving…", "All changes saved" or "Not saved" with Try again. A box with a mistake is marked in red and keeps its saved value until it's fixed; the rest still saves. Leaving the page with a change not saved yet asks first. Only the password has a button.

**Demo products or the store's own.** The demo catalogue from `npm run seed` has `source: "DEMO"`; every other product is the store's own. The shop shows one catalogue at a time, never both (`shopShowsDemoProducts` in `server/src/modules/settings/settings.service.ts`):
- **`showDemoProducts: true`:** only the demo products. The store's own products, imported ones included, stay out of the shop until the switch is turned off.
- **`showDemoProducts: false`:** only the store's own products.
- **No demo products to show:** with the switch on but no published demo products, the shop shows the store's own, so it isn't left empty.
- **Shop:** `GET /products` and `GET /products/:slug` return only the catalogue shown (a page from the other one is a 404). Collection counts in the admin count the same products.
- **Orders:** an order for a product from the other catalogue, for example one still in a shopper's cart, is refused as `UNAVAILABLE`, at the checkout and in Create order.
- **Nothing is deleted:** the demo products stay in the database either way.

The setting is stored in the `storesettings` collection (one document, `_id: "store"`); until it's saved, it's on. In the admin it's the switch under **Settings › General › Demo products**. Turning it off with no products of the store's own, or on while the store has some, asks first. Each change also refreshes the shop's product cache, so it shows straight away, and shop tabs already open in the same browser reload their data too. New visits see the change at once; a shop page someone else already has open can show the old list for up to 5 minutes, but products from the catalogue no longer shown can't be ordered from it. While the shop shows the demo products, the dashboard says so, and so does the product list once the store has products of its own.

**Store details and social links** (`storeProfileSchema` in `shared/src/store-profile.ts`). `store` is always sent as a whole:
- **Details:** `name` (required), `tagline`, `contact` `{ phone, email, address, hours, mapUrl }` and `social` `{ whatsapp, instagram, facebook, tiktok, youtube }`.
- **Empty means hidden:** the shop leaves out any detail or link that's empty.
- **Links:** `https://` is added when it's missing. Each social link must be on that network's site (Instagram on instagram.com, YouTube on youtube.com or youtu.be, and so on).
- **WhatsApp:** a Nepali mobile number, saved as 10 digits (`+977 981-234 5678` becomes `9812345678`). The shop turns it into a `https://wa.me/977…` chat link.
- **Errors:** `400` names each field, for example `details[].path` `["store", "social", "instagram"]`.
- **Before the first save:** `store` is `null` and the shop uses `client/src/config/store.config.ts` and `social.config.ts`.

In the admin, these are **Settings › General** (name, tagline, contact) and **Settings › Social links**. Saving refreshes the shop's cached store details (cache tag `store`): the header, footer, menu, Contact page, product pages and the homepage's Instagram section show the change straight away, and shop tabs open in the same browser update too.

**Delivery charges** (`deliverySettingsSchema` in `shared/src/delivery.ts`). `delivery` is always sent as a whole:
- **Fees:** `insideValleyFee` (Kathmandu, Lalitpur, Bhaktapur) and `outsideValleyFee`, whole rupees from 0 to 5,000.
- **Free delivery:** valley orders at or above `freeInsideValleyOver` ship free; `null` turns free delivery off.
- **Times:** `insideValleyTime` and `outsideValleyTime`, short text such as "1 to 2 working days".
- **Orders** are charged the saved fees from the moment they're saved. The shop shows them on product pages, the cart, checkout, the footer, the announcement bar and the Policies page.

**Ways to pay** (`paymentMethodsSchema` in `shared/src/admin-settings.ts`): `paymentMethods` is a list of `cod` (cash on delivery) and `online` (online payment), at least one, saved once each in that order. Checkout offers only these; an order paid any other way is refused (`409 PAYMENT_UNAVAILABLE`). Online payment isn't connected to a payment gateway: the shopper chooses it, and the store sends its eSewa, Khalti or bank details when confirming the order. Settings and orders saved before 7 Dec 2026 may say `esewa` or `khalti`; both are read as `online`.

In the admin, delivery and payment are **Settings › Delivery & payment**. Until they're saved, the starting values in `shared/src/store-settings.ts` are used.

**Announcement bar messages** (`announcementsSchema` in `shared/src/announcements.ts`). `announcements` is always sent as a whole list, in display order, up to 20:
- **Each message:** `{ id, text, href?, enabled }`. Each `id` appears once in the list, `text` is 1 to 300 characters, and `href` is an optional link with the same rule as the homepage's links: a page on this shop or a full web address (see [Homepage](#homepage)). Otherwise `400` names the field, and nothing is saved.
- **The shop** shows the enabled messages first in its announcement bar, then its automatic delivery and payment messages. `GET /store` returns every message, turned-off ones included.
- In the admin it's **Homepage › Announcement bar**. Each change saves by itself, without Publish, and refreshes the shop's store details (cache tag `store`).

**Changing the password** (`POST /admin/auth/password`, body `{ currentPassword, newPassword }`, rules in `changePasswordSchema` in `shared/src/admin-settings.ts`):
- The new password must be 12 to 128 characters and differ from the current one. A wrong current password is a `400` naming `currentPassword` (not a `401`, so the admin stays signed in).
- **Other devices are signed out at once.** Each admin has a session version, carried in the sign-in cookie; changing the password raises it, so older sign-ins get `401 "Your password was changed. Please sign in again."` The device that changed it gets a renewed cookie and stays signed in.
- **A reset link sent earlier stops working**, since it was for the password just replaced.
- Limited to 10 attempts per 15 minutes per IP (here successful changes count too).
- In the admin it's **Settings › Account**.

## Placing an order

```http
POST /api/v1/orders
Idempotency-Key: 7f1c…  (a UUID; reuse it when retrying the same checkout)
Content-Type: application/json

{
  "customer": { "fullName": "…", "phone": "98XXXXXXXX", "zone": "INSIDE_VALLEY",
                "address": "Thamel Marg, Kathmandu-26, near the temple", "paymentMethod": "cod" },
  "items": [{ "productId": "…", "variantId": "…", "quantity": 2, "unitPrice": 2450 }],
  "deliveryFee": 100
}
```

What the server does:

1. **Repeated submits:** if an order with this `Idempotency-Key` already exists for the same checkout, the server returns it with status 200 instead of creating another.
   - Each order keeps a SHA-256 fingerprint of its checkout: the customer details with the way to pay, the delivery charge and the items. The same key with anything different gets `409 IDEMPOTENCY_KEY_REUSED`. Orders saved before fingerprints existed are returned as before.
   - When two identical requests arrive at the same moment, one saves the order and the other returns it.
2. **Checks:**
   - It validates the customer details with the same rules as the checkout form (`shared/src/checkout.ts`): a full name; a mobile number of exactly 10 digits starting 96, 97 or 98 (no `+977`, spaces or dashes); `zone`, `INSIDE_VALLEY` or `OUTSIDE_VALLEY`, which sets the delivery charge; `address`, the whole address in one piece (10 to 300 characters); and the way to pay.
   - It loads each product and checks that it can be ordered and that enough stock is left.
   - It checks the way to pay is one the store offers now.
   - It compares each line's `unitPrice` with the current price. The browser's price is never charged; it is only used to catch prices that changed while the item sat in the cart.
   - It compares `deliveryFee` (the charge the checkout showed; optional) with the charge for this order under the store's current settings, to catch a change made in the admin while the shopper was checking out.
3. **Saving, in one transaction:**
   - It reserves stock for every line. Each reservation is a single update that only succeeds while enough stock is left, so the last unit can't be sold twice.
   - It allocates the order number and saves the order.
   - If any step fails, everything is rolled back.
4. **Totals:** the subtotal uses the server's prices. The delivery fee uses the store's delivery settings (saved in the admin, or the starting values in `shared/src/store-settings.ts`) and the rule in `shared/src/delivery.ts`.

Order numbers look like `CS-261130-0001`: the store's prefix, the date in Nepal time, then a counter that restarts each day.

**Response:** `201 { order: PlacedOrder }` for a new order, or `200 { order: PlacedOrder }` for a repeated submit.

## Looking up an order

Shoppers have no accounts, so the **Track your order** page (`/track-order`) finds an order with its number and the mobile number it was placed with.

```http
POST /api/v1/orders/lookup
Content-Type: application/json

{ "orderNumber": "CS-261203-0001", "phone": "9841234567" }
```

- **Typing:** spaces and a leading `#` in the order number are ignored, and letters can be any case. The phone may have spaces, dashes or `+977`; the last 10 digits must match.
- **Not found:** a wrong phone and an unknown order number get the same `404`, so the lookup doesn't reveal which order numbers exist.
- **What it shows:** status, when each status was reached, the first name, the delivery area ("Inside Kathmandu Valley" or "Outside Kathmandu Valley"), the way to pay, the items and the totals (with the discount, if the shop gave one). It leaves out the address, full name, phone and the notes the shop adds to status changes.
- **Limit:** 10 failed lookups per 15 minutes per IP. Successful lookups don't count.
- **POST, not GET:** so the phone number isn't kept in URLs or server logs.

**Response:** `200 { order: OrderLookup }` (`OrderLookup` in `shared/src/orders.ts`).

## Errors

Every error has the same shape: `{ error: { code, message, details? } }`.

| Status | `code` | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Invalid body. `details` lists the problems. |
| 400 | `BAD_REQUEST` | Missing or invalid `Idempotency-Key` |
| 400 | `BAD_REQUEST` | A body that isn't valid JSON |
| 404 | `NOT_FOUND` | Unknown product or route, or no order with that number and phone |
| 409 | `CART_CHANGED` | Some lines can't be ordered as sent. `details.problems` lists each one: `{ variantId, name, reason, available?, unitPrice? }`, where `reason` is `OUT_OF_STOCK`, `PRICE_CHANGED` or `UNAVAILABLE`. The checkout page updates the cart and explains each change to the shopper. |
| 409 | `DELIVERY_CHANGED` | The store changed its delivery charges while the shopper was checking out. `details.deliveryFee` is the charge now; the checkout shows it, with the old one, and the shopper places the order again. |
| 409 | `PAYMENT_UNAVAILABLE` | The chosen way to pay was turned off. `details.paymentMethods` lists the ways still on; the checkout offers only those. |
| 409 | `IDEMPOTENCY_KEY_REUSED` | The `Idempotency-Key` was already used for a different order. Start again with a new key. |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 1 MB (10 MB for the bulk import) |
| 429 | `TOO_MANY_REQUESTS` | A limit was reached ([below](#limits)) |
| 429 | `PHONE_ORDER_LIMIT` | This mobile number already has 3 website orders in the last 24 hours ([below](#limits)). `details.limit` is 3. The checkout shows the message, which says to message the shop on WhatsApp. |
| 500 | `INTERNAL_ERROR` | Unexpected error. Details are written to the server log only. |
| 503 | `DATABASE_UNAVAILABLE` | The API can't reach MongoDB. A dropped connection gets up to 5 seconds to come back first (`requireDatabase`); on Vercel it often drops while the API sits idle. The admin shows "The server can't reach the database right now". In production the message is a plain "try again shortly"; the hint about Atlas's IP list is for development only. |
| 503 | `JWT_SECRET_IS_EXAMPLE` | Production only: admin sign-in is off because `JWT_SECRET` is still the example from `.env.example`. Set a new random one in the hosting settings. |

### Limits

- **Per IP, for each risky action:** signing in, changing the password, reset emails and resets, placing orders and looking them up. Each endpoint above gives its limit.
- **Shared by every copy of the API:** these counts are kept in MongoDB (`rate_limits`; see `server/src/core/security/rate-limit-store.ts`). On Vercel each request may reach a different copy of the API, so counts kept in memory made "10 tries" really 10 per copy.
- **Successful tries taken back:** where only failures count (sign-in, resets, order lookup), each try is counted first and taken back once it succeeds, just after the answer is sent.
- **Orders per mobile number:** 3 website orders in any 24 hours (`WEBSITE_ORDERS_PER_PHONE` in `server/src/modules/orders/order.service.ts`), whatever way to pay. Cancelled orders don't count, and neither do orders entered in the admin, which aren't limited. Sending the same checkout again (same `Idempotency-Key`) still returns its order. The count is checked before the cart, and again inside the transaction that saves the order; there, each order first writes its number's record in `counters` (`_id` like `phone:9841234567`), so two orders for one number are saved one after the other and can't both slip under the limit.
- **All of `/api`:** 300 requests a minute per IP, counted in each copy's own memory. It only guards against floods, and a database write for every request would cost too much.

## Data

- **Product** (`server/src/modules/products/product.model.ts`):
  - Variants (size, colour, SKU, stock, optional price) are stored inside the product, so stock can be reserved with one atomic update.
  - Slugs and SKUs are unique.
  - The original price can't be lower than the selling price.
- **Order** (`server/src/modules/orders/order.model.ts`):
  - Each line is saved as a copy of what was bought at the price charged, so later product edits don't change past orders.
  - Each order also stores its customer details, payment method, totals, status (starting at `PENDING`) and status history.
  - Its `idempotencyKey` is unique, and `idempotencyFingerprint` is the SHA-256 of its checkout (see [Placing an order](#placing-an-order)).
- **Counter:** the daily sequence used for order numbers, and one record per mobile number (`phone:98…`) that website orders write so they're saved one at a time per number.
- **Homepage** (`server/src/modules/homepage/homepage.model.ts`): one document (`_id: "homepage"`) with the published configuration and the admin who published it.
- **Store settings** (`storesettings`, one document, `_id: "store"`): the demo switch, store details, delivery charges, ways to pay and announcement bar messages.
- **Rate limits** (`rate_limits`): one record per limit and IP (`_id` like `login:203.0.113.7`) with its count and when its window ends. MongoDB deletes it soon after that, through an index the API creates the first time it counts something.
- **Indexes:** the API builds every model's indexes once it connects (`buildIndexes` in `server/src/config/database.ts`), in production too: Mongoose's own `autoIndex` stays off, so a request never waits for one. Each index is built on its own, so one that can't be built (say, two products with the same slug saved before the unique index existed) is logged with its collection and keys, and the others are still built. An index that already exists costs nothing.
- **Collection** (`server/src/modules/collections/collection.model.ts`): slug (unique), title, description, visible, `source` (`kind` plus `flag`, `tag` or `productSlugs`), position.
- **Category** (`server/src/modules/categories/category.model.ts`): slug (unique), name, `parent` (the department's slug, or null for a department), description, image (missing on rows saved before photos: they use the starting photo), visible, position among its siblings. Products store `{ slug, name }` of their category.

## Demo data

`npm run seed` loads the 30 demo products from `server/src/seed/demo-products.ts`.

- **Re-running:** it updates the existing products instead of duplicating them. Product and variant ids stay the same, so carts saved in browsers keep working.
- **Reset:** `npm run seed -- --reset` deletes every product first.
- **Production:** the seed refuses to run.
- **Handing the store over:** turn off the demo switch in **Settings › General** instead of deleting the demo products. While it's on, the shop shows only the demo products, not the store's own.

## Tests

`npm test --workspace server` runs the API tests (Vitest + Supertest) against an in-memory MongoDB replica set. The tests cover:
- the product endpoints, and the stock they show (exact up to 10; exact for the admin; orders of 10 still accepted);
- order totals and order numbers;
- repeated submits, including identical ones at the same moment, and a checkout key reused for a different order;
- out-of-stock and changed-price refusals;
- order lookup (number and phone typed loosely, private details and shop notes left out, the same answer for a wrong phone and an unknown order);
- delivery zones;
- two shoppers buying the last item at the same moment;
- admin orders (moving forward and skipping ahead, cancelling that puts stock back exactly once, and still cancels when an item's product or size is gone, naming it in the history) and orders entered in the admin (delivery charge, discount, note, ways to pay, repeated requests);
- signing in (only wrong passwords count toward the limit, the cookie's lifetime and path, the old `/api/v1` copy cleared, the example secret refused in production, a minute's clock allowance), signing out (a copy of the cookie refused, other sign-ins kept, the record kept until the sign-in runs out, older and made-up cookies, a record that can't be saved), forgotten passwords (the same answer for anyone, answered before the lookup, one email a minute even when asked at once, links that work once, links cancelled by a password change) and the shared limits (counted together across copies of the API, none lost at once, a new window after one ends);
- the admin dashboard (Nepal days, the comparison period, new customers, the restock list);
- admin customers (one per phone, latest name and delivery area, cancelled orders, search, sorting, paging) and the products' Running low filter;
- orders placed before 7 Dec 2026, with the address in parts and eSewa or Khalti: shown with one address, the area from the district and online payment, and their status still changes;
- admin settings: the demo switch (demo products or the store's own, never both, in the shop, its orders and Create order; the store's own when there are no demos), store details and social links (tidied links, refused links, nothing saved on errors), and announcement links (shop pages and web links saved, links that would run code refused);
- delivery charges and ways to pay (saved fees charged on orders, free delivery off, a fee changed during checkout, a way to pay turned off, wrong values refused);
- changing the admin password (other devices signed out, this one kept, wrong current password, length and sameness rules);
- admin products (adding, editing without losing units sold meanwhile, quick stock changes, the category filter);
- admin categories (the starting list and product counts, adding, names used twice, renaming on products, hiding, photos and the starting ones, deleting only what's empty, reordering, products only in the shop's categories);
- admin collections (the starting list, adding, hand-picked order, editing, hiding, deleting, reordering) and the bulk import and export (dry runs, saving, large files, colour photos, exports that read back, 30 products with one name saved together with slugs in file order);
- the homepage API (nothing saved at first, the admin's name kept out of the public answer, admins only, saving, refusing repeated section IDs, links that would run code and photo focus values that would add other CSS, keeping the saved homepage after a refused one);
- the database connection (a dropped connection is picked up again by the next request, instead of a `503`; a plain `503` message in production) and its indexes (built at start, one that can't be built logged without stopping the others);
- the API docs (Swagger lists exactly the endpoints that exist);
- the settings check (`CORS_ORIGINS` entries kept the way browsers send them, and ones that aren't a site's address left out).
