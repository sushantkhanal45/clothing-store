/**
 * OpenAPI (Swagger) description of the API, served at /api/docs (see docs.routes.ts).
 *
 * Only endpoints that exist in the code are listed. When you add or change an endpoint:
 *   1. Add or update its entry in `paths` below (one block per method).
 *   2. For request bodies, reuse the route's own Zod schema with `fromZod(...)`, so the
 *      docs always match what the API actually validates.
 *   3. Add a response schema under `components.schemas` if it's a new shape.
 *   4. Open http://localhost:4000/api/docs and try it.
 */
import {
  changePasswordSchema,
  COLLECTION_FLAGS,
  collectionInputSchema,
  ADMIN_ORDER_SOURCES,
  createAdminOrderSchema,
  createCategorySchema,
  createOrderSchema,
  DEFAULT_CATEGORIES,
  DEFAULT_COLLECTIONS,
  CUSTOMER_SORTS,
  DASHBOARD_RANGES,
  forgotPasswordSchema,
  homepageConfigurationSchema,
  IDEMPOTENCY_HEADER,
  importProductsSchema,
  MAX_IMPORT_PRODUCTS,
  orderLookupSchema,
  ORDER_SOURCES,
  ORDER_STATUSES,
  PASSWORD_RESET_MINUTES,
  PAYMENT_METHOD_VALUES,
  DELIVERY_ZONES,
  PRODUCT_AVAILABILITIES,
  reorderCategoriesSchema,
  reorderCollectionsSchema,
  resetPasswordSchema,
  storeSettings,
  productInputSchema,
  updateAdminSettingsSchema,
  updateCategorySchema,
  updateOrderStatusSchema,
  updateStockSchema,
} from "@clothing-store/shared";
import { z, type ZodType } from "zod";
import { loginSchema } from "../modules/auth/auth.validation.js";

/** A route's Zod schema as an OpenAPI schema (request side: what the client sends). */
function fromZod(schema: ZodType): Record<string, unknown> {
  const { $schema: _ignored, ...json } = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as Record<string, unknown>;
  return json;
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object, example?: unknown) => ({ "application/json": { schema, ...(example === undefined ? {} : { example }) } });
const errorResponse = (description: string, example?: { code: string; message: string }) => ({
  description,
  content: json(ref("Error"), example ? { error: example } : undefined),
});

const STORE_EXAMPLE = {"name":"Himal Threads","tagline":"Everyday fashion, made for Kathmandu.","contact":{"phone":"+977 1-4400000","email":"hello@himalthreads.com","address":"Thamel, Kathmandu","hours":"Sunday to Friday, 10 am to 7 pm","mapUrl":"https://maps.app.goo.gl/abc123"},"social":{"whatsapp":"9812345678","instagram":"https://instagram.com/himalthreads","facebook":"https://facebook.com/himalthreads","tiktok":"https://tiktok.com/@himalthreads","youtube":""}};
const DELIVERY_EXAMPLE = { insideValleyFee: 150, outsideValleyFee: 250, freeInsideValleyOver: 5000, insideValleyTime: "1 to 2 working days", outsideValleyTime: "3 to 5 working days" };
const CATEGORY_LIST = { type: "object", properties: { departments: { type: "array", items: { $ref: "#/components/schemas/AdminDepartment" } } } };
const SLUG_PARAM = { name: "slug", in: "path", required: true, schema: { type: "string" }, example: "men-shirts" };
const COLLECTION_LIST = { type: "object", properties: { collections: { type: "array", items: { $ref: "#/components/schemas/AdminCollection" } } } };
const COLLECTION_SLUG_PARAM = { name: "slug", in: "path", required: true, schema: { type: "string" }, example: "festive" };
const PAYMENT_METHODS_SCHEMA = { type: "array", items: { type: "string", enum: [...PAYMENT_METHOD_VALUES] }, description: "Ways customers may pay, in display order." };
const ANNOUNCEMENT_EXAMPLE = { id: "announcement-festive", text: "Festive edit: new kurtas and sarees just in", href: "/collections/festive", enabled: true };

/** Where a link set in the admin may lead (isSafeLink in shared/src/links.ts). */
const LINK_RULE =
  "a page on this shop (`/shop`, `/categories/women?sort=new`) or a full `https://` (or `http://`) web address. Anything else is refused with `400` on that field: `javascript:` and `data:` links, which could run code; `//other.site`, which browsers open as another site; and links with spaces or line breaks.";

/** A small homepage: one Shop by category section. A PUT replaces the whole homepage with it. */
const HOMEPAGE_EXAMPLE = {
  sections: [
    {
      id: "categories",
      type: "category-tiles",
      enabled: true,
      heading: "Shop by category",
      viewAll: { label: "View all", href: "/shop" },
      tiles: [{ category: "women" }, { category: "men" }, { category: "women-ethnic-wear" }],
    },
  ],
};

/** Sales, orders, average order and new customers for one period (dashboard). */
const TOTALS = { type: "object", properties: { sales: { type: "integer" }, orders: { type: "integer" }, averageOrder: { type: "integer" }, newCustomers: { type: "integer" } } };

const orderNumberParameter = {
  name: "orderNumber",
  in: "path",
  required: true,
  schema: { type: "string", pattern: "^[A-Z0-9]+-\d{6}-\d{4,}$" },
  example: "CS-261202-0001",
};

const productIdParameter = { name: "id", in: "path", required: true, schema: { type: "string", pattern: "^[a-f0-9]{24}$" }, example: "6b0fc3ff93bfa9f46e2c7842" };

export function buildOpenApiDocument() {
  return {
    openapi: "3.1.0",
    info: {
      title: "Clothing Store API",
      version: "1.0.0",
      description: [
        "API for one client store. Browsers call it through the storefront at `/api/v1/...`; locally it also runs at `http://localhost:4000/api/v1`.",
        "",
        "**Admin endpoints** use the `store_admin_token` cookie set by **POST /admin/auth/login**. Sign in with *Try it out* first: the browser keeps the cookie and sends it with the next requests on this page.",
        "",
        "**Errors** always look like `{ \"error\": { \"code\", \"message\", \"details\"? } }`.",
        "",
        "**Limits** (`429 TOO_MANY_REQUESTS`) are per IP. Signing in, password changes and resets, and placing and looking up orders each have their own, counted in MongoDB so every copy of the API counts together (on Vercel each request may reach a different copy). All of `/api` also allows 300 requests a minute per IP, counted in each copy's memory.",
      ].join("\n"),
    },
    servers: [{ url: "/api/v1", description: "This server" }],
    tags: [
      { name: "Health", description: "Is the API up, and is the database connected?" },
      { name: "Products", description: "Public catalogue (published products only)." },
      { name: "Store", description: "The store's name, contact details, social links, delivery charges, ways to pay, announcement bar messages and categories, as saved in the admin." },
      { name: "Collections", description: "The collections the shop shows (New Arrivals, Sale…) and how each picks its products." },
      { name: "Homepage", description: "The homepage's sections, in order, as published from the admin's Homepage screen." },
      { name: "Orders", description: "Guest checkout." },
      { name: "Admin auth", description: "Admin sign-in, sign-out, current admin and changing the password." },
      { name: "Admin dashboard", description: "Sales for the last 7 or 30 days, orders waiting and products running low (signed-in admins only)." },
      { name: "Admin orders", description: "View orders and move them through New, Confirmed, Shipped and Delivered (signed-in admins only)." },
      { name: "Admin customers", description: "Everyone who has ordered, one per phone number, worked out from the orders (signed-in admins only)." },
      { name: "Admin products", description: "Add and edit products, and update stock (signed-in admins only)." },
      { name: "Admin categories", description: "The shop's departments and the categories inside them: its menu, its category pages and where products go (signed-in admins only)." },
      { name: "Admin collections", description: "Collections such as New Arrivals, Sale and seasonal edits, each with its own page in the shop (signed-in admins only)." },
      { name: "Admin homepage", description: "Load and publish the homepage (signed-in admins only)." },
      { name: "Admin settings", description: "Store details, social links, delivery charges, ways to pay, announcement bar messages, and whether the shop shows the demo products or the store's own (signed-in admins only)." },
    ],
    paths: {
      "/health": {
        get: {
          tags: ["Health"],
          summary: "Server and database status",
          description:
            "For uptime monitors such as UptimeRobot. The API pings MongoDB (reconnecting first if the connection dropped while it sat idle) and waits up to 5 seconds for an answer, so a monitor only needs the status code. Never cached.",
          responses: {
            "200": {
              description: "The API is running and MongoDB answers.",
              content: json(ref("Health"), { status: "ok", database: "connected", timestamp: "2026-12-02T08:00:00.000Z" }),
            },
            "503": {
              description: "The API is running, but MongoDB didn't answer within 5 seconds.",
              content: json(ref("Health"), { status: "error", database: "disconnected", timestamp: "2026-12-02T08:00:00.000Z" }),
            },
          },
        },
      },

      "/products": {
        get: {
          tags: ["Products"],
          summary: "List published products",
          description:
            "Products with availability ACTIVE, OUT_OF_STOCK or COMING_SOON, newest first. Drafts and archived products are never returned. " +
            "The shop shows one catalogue, never both: the demo products (source DEMO) while the demo switch in the settings is on, otherwise the store's own. With the switch on but no published demo products, it shows the store's own. " +
            "A variant's `stock` is exact up to 10 and reads 10 above that (the most one order line may hold), so the store's real counts stay private; the admin endpoints give them exactly.",
          responses: {
            "200": { description: "The catalogue.", content: json({ type: "object", properties: { products: { type: "array", items: ref("Product") } } }) },
            "503": errorResponse("The database isn't connected.", { code: "DATABASE_UNAVAILABLE", message: "The API is running but isn't connected to the database yet." }),
          },
        },
      },
      "/products/{slug}": {
        get: {
          tags: ["Products"],
          summary: "One published product",
          parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" }, example: "relaxed-linen-shirt" }],
          responses: {
            "200": { description: "The product.", content: json({ type: "object", properties: { product: ref("Product") } }) },
            "404": errorResponse("No published product with this slug in the catalogue the shop shows (see GET /products).", { code: "NOT_FOUND", message: "Product not found" }),
          },
        },
      },

      "/store": {
        get: {
          tags: ["Store"],
          summary: "Store details, delivery charges, ways to pay and categories",
          description: [
            "What the shop shows and charges, as saved in the admin (Settings).",
            "",
            "- `store`: name, tagline, contact details and social links. `null` until they're first saved; the shop then uses the defaults in its config files. Empty strings mean \"don't show\". The WhatsApp number is 10 digits; the shop links to https://wa.me/977<number>.",
            "- `delivery`: fees and times for Kathmandu Valley and the rest of Nepal. Valley orders at or above `freeInsideValleyOver` ship free; `null` means no free delivery. The starting values are used until the owner saves their own.",
            "- `paymentMethods`: the ways customers may pay, in display order. All of them until the owner chooses.",
            "- `categories`: the departments and their categories in menu order (admin › Categories), hidden ones included with `visible: false`. The shop leaves hidden ones out of its menu and has no page for them. The starting list is used until the owner changes it.",
            "- `announcements`: the announcement bar's own messages, in order (admin › Homepage › Announcement bar), turned-off ones included with `enabled: false`. The shop shows the enabled ones before its automatic delivery and payment messages.",
          ].join("\n"),
          responses: {
            "200": {
              description: "The store's public settings.",
              content: json(ref("PublicStore"), {
                store: STORE_EXAMPLE,
                delivery: DELIVERY_EXAMPLE,
                paymentMethods: ["cod", "online"],
                announcements: [ANNOUNCEMENT_EXAMPLE],
                categories: DEFAULT_CATEGORIES.slice(0, 1).map((d) => ({ ...d, children: d.children.slice(0, 2) })),
              }),
            },
            "503": errorResponse("The database isn't connected."),
          },
        },
      },

      "/collections": {
        get: {
          tags: ["Collections"],
          summary: "Collections the shop shows",
          description: [
            "The visible collections in order (admin › Collections). Each page is /collections/<slug>. The starting list is used until the owner changes it.",
            "",
            "Which products are in each is worked out by the shop from **GET /products**, using `source`:",
            "- `flag`: products with that flag set (`flags.<flag>` is true);",
            "- `tag`: products whose `tags` include it;",
            "- `manual`: the products with these slugs, in this order (ones not in the shop are skipped).",
          ].join("\n"),
          responses: {
            "200": {
              description: "The collections.",
              content: json({ type: "object", properties: { collections: { type: "array", items: ref("Collection") } } }, { collections: DEFAULT_COLLECTIONS.slice(3, 5) }),
            },
            "503": errorResponse("The database isn't connected."),
          },
        },
      },

      "/homepage": {
        get: {
          tags: ["Homepage"],
          summary: "The published homepage",
          description: [
            "The homepage's sections in order, as last published from the admin (Homepage).",
            "",
            "- `configuration` is `null` until the first publish. The shop then uses its built-in layout (`client/src/config/homepage.config.ts`), and does the same when this request fails.",
            "- The name of the admin who published it (`updatedBy`) is only in the admin's answer, `GET /admin/homepage`.",
          ].join("\n"),
          responses: {
            "200": { description: "The homepage, or `configuration: null`.", content: json(ref("HomepageResponse"), { configuration: HOMEPAGE_EXAMPLE, updatedAt: "2026-12-05T09:30:00.000Z" }) },
            "503": errorResponse("The database isn't connected."),
          },
        },
      },

      "/orders": {
        post: {
          tags: ["Orders"],
          summary: "Place a guest order",
          description: [
            "The server re-checks the customer details, availability, stock and prices, then reserves stock and saves the order in one transaction. Products the shop doesn't show (see **GET /products**) are refused as `UNAVAILABLE`.",
            "",
            "- `unitPrice` is the price the shopper saw. If it no longer matches, the order is refused with `409 CART_CHANGED`.",
            "- `deliveryFee` (optional) is the delivery charge the shopper saw. If the store has changed its charges since, the order is refused with `409 DELIVERY_CHANGED` and `details.deliveryFee` gives the current one. Without it, the current charge is used.",
            "- `customer.zone` (inside or outside Kathmandu Valley) sets the delivery charge; `customer.address` is the whole address as the shopper wrote it.",
            "- `customer.phone` is exactly 10 digits starting 96, 97 or 98, with nothing else (no +977, spaces or dashes).",
            "- `paymentMethod` must be one the store currently offers (**GET /store**), or the order is refused with `409 PAYMENT_UNAVAILABLE`.",
            "- Send a new UUID in the `Idempotency-Key` header for each checkout. Repeating the same key for the same checkout returns the first order (`200`) instead of creating another. The same key with different items, customer details, way to pay or delivery charge is refused with `409 IDEMPOTENCY_KEY_REUSED`.",
            "- Get real `productId` and `variantId` values from **GET /products**.",
            "- Limited to 20 orders per 10 minutes per IP, and to 3 website orders per mobile number in any 24 hours, whatever the way to pay. Cancelled orders and orders entered in the admin don't count. The 4th is refused with `429 PHONE_ORDER_LIMIT`; repeating an earlier checkout's key still returns its order.",
          ].join("\n"),
          parameters: [
            {
              name: IDEMPOTENCY_HEADER,
              in: "header",
              required: true,
              description: "A UUID, the same for retries of one checkout.",
              schema: { type: "string", format: "uuid" },
              example: "3f2b8c1e-9a4d-4e6b-8f0a-2c5d7e9b1a34",
            },
          ],
          requestBody: {
            required: true,
            content: json(fromZod(createOrderSchema), {
              customer: {
                fullName: "Sita Sharma",
                phone: "9841234567",
                zone: "INSIDE_VALLEY",
                address: "Thamel Marg, Kathmandu-26, near the temple",
                paymentMethod: "cod",
              },
              items: [{ productId: "PASTE_PRODUCT_ID", variantId: "PASTE_VARIANT_ID", quantity: 1, unitPrice: 2450 }],
              deliveryFee: 100,
            }),
          },
          responses: {
            "201": { description: "Order created.", content: json({ type: "object", properties: { order: ref("PlacedOrder") } }) },
            "200": { description: "Same Idempotency-Key as an earlier request: the first order is returned.", content: json({ type: "object", properties: { order: ref("PlacedOrder") } }) },
            "400": errorResponse("Invalid body, or a missing or invalid Idempotency-Key."),
            "409": {
              description: [
                "Something changed since the checkout loaded. Nothing is saved and no stock is taken.",
                "",
                "- `CART_CHANGED`: some lines can't be ordered as sent; `details.problems` lists each one.",
                "- `DELIVERY_CHANGED`: the delivery charge is now `details.deliveryFee`.",
                "- `PAYMENT_UNAVAILABLE`: that way to pay is off; `details.paymentMethods` lists the ones on.",
                "- `IDEMPOTENCY_KEY_REUSED`: this `Idempotency-Key` was already used for a different order; start again with a new key.",
              ].join("\n"),
              content: {
                "application/json": {
                  schema: ref("Error"),
                  examples: {
                    cartChanged: {
                      summary: "A price changed",
                      value: {
                        error: {
                          code: "CART_CHANGED",
                          message: "Some items in your cart have changed",
                          details: { problems: [{ variantId: "…", name: "Relaxed Linen Shirt", reason: "PRICE_CHANGED", unitPrice: 2450 }] },
                        },
                      },
                    },
                    deliveryChanged: {
                      summary: "The delivery charge changed",
                      value: { error: { code: "DELIVERY_CHANGED", message: "The delivery charge has changed", details: { deliveryFee: 150 } } },
                    },
                    paymentUnavailable: {
                      summary: "That way to pay was turned off",
                      value: { error: { code: "PAYMENT_UNAVAILABLE", message: "That way to pay isn't available any more", details: { paymentMethods: ["cod"] } } },
                    },
                    keyReused: {
                      summary: "The checkout key was used for a different order",
                      value: {
                        error: {
                          code: "IDEMPOTENCY_KEY_REUSED",
                          message: "This checkout key has already been used for a different order. Please start a new checkout.",
                        },
                      },
                    },
                  },
                },
              },
            },
            "429": {
              description: [
                "A limit was reached. Nothing is saved and no stock is taken.",
                "",
                "- `TOO_MANY_REQUESTS`: 20 orders in 10 minutes from this IP.",
                "- `PHONE_ORDER_LIMIT`: this mobile number already has 3 website orders in the last 24 hours (`details.limit`). The message tells the shopper to order through WhatsApp.",
              ].join("\n"),
              content: {
                "application/json": {
                  schema: ref("Error"),
                  examples: {
                    ip: {
                      summary: "Too many orders from this IP",
                      value: { error: { code: "TOO_MANY_REQUESTS", message: "Too many orders from this connection. Please wait a few minutes." } },
                    },
                    phone: {
                      summary: "3 orders from this mobile number in 24 hours",
                      value: {
                        error: {
                          code: "PHONE_ORDER_LIMIT",
                          message: "You've already placed 3 orders in the last 24 hours with this mobile number. To order more, message us on WhatsApp.",
                          details: { limit: 3 },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/orders/lookup": {
        post: {
          tags: ["Orders"],
          summary: "Look up an order (shopper)",
          description: [
            "Shoppers have no accounts, so they check an order with its number and the mobile number it was placed with. Both must match.",
            "",
            "- Spaces and a leading `#` in the order number are ignored, and letters can be any case. The phone may have spaces, dashes or +977.",
            "- A wrong phone and an unknown order number get the same `404`, so the lookup doesn't reveal which orders exist.",
            "- The answer leaves out the address, full name and phone, and the shop's notes on status changes.",
            "- Up to 10 failed lookups per 15 minutes per IP; successful ones don't count.",
          ].join("\n"),
          requestBody: { required: true, content: json(fromZod(orderLookupSchema), { orderNumber: "CS-261203-0001", phone: "9841234567" }) },
          responses: {
            "200": { description: "The order.", content: json({ type: "object", properties: { order: ref("OrderLookup") } }) },
            "400": errorResponse("The order number or phone isn't in the right format. `details` says which."),
            "404": errorResponse("No order with that number and phone.", { code: "NOT_FOUND", message: "We couldn't find an order with that order number and mobile number. Check both and try again." }),
            "429": errorResponse("Too many failed lookups.", { code: "TOO_MANY_REQUESTS", message: "Too many tries. Please wait 15 minutes, or contact us with your order number." }),
          },
        },
      },

      "/admin/auth/login": {
        post: {
          tags: ["Admin auth"],
          summary: "Sign in",
          description: "On success, sets the `store_admin_token` cookie (HttpOnly, SameSite=Strict, path /) and clears its older copy at path /api/v1. The sign-in and the cookie last `JWT_EXPIRES_IN` (1 day by default). Limited to 10 wrong passwords per 15 minutes per IP; successful sign-ins don't count. A wrong email, a disabled account and a wrong password get the same `401` and take about as long, so the answer doesn't show which emails are admins. In production, sign-in is off while `JWT_SECRET` is still the example from `.env.example` (`503 JWT_SECRET_IS_EXAMPLE`).",
          requestBody: { required: true, content: json(fromZod(loginSchema), { email: "admin@example.com", password: "your-password" }) },
          responses: {
            "200": {
              description: "Signed in. The session cookie is set.",
              headers: { "Set-Cookie": { description: "store_admin_token=; Path=/api/v1; Expires=Thu, 01 Jan 1970 … (the old copy cleared), then store_admin_token=…; Path=/; HttpOnly; SameSite=Strict", schema: { type: "string" } } },
              content: json({ type: "object", properties: { message: { type: "string" }, admin: ref("Admin") } }, { message: "Login successful", admin: { id: "…", name: "Store Owner", email: "admin@example.com" } }),
            },
            "400": errorResponse("Invalid email or missing password."),
            "401": errorResponse("Wrong email or password, or a disabled account.", { code: "UNAUTHORIZED", message: "Invalid email or password" }),
            "429": errorResponse("Too many attempts.", { code: "TOO_MANY_REQUESTS", message: "Too many login attempts. Please try again later." }),
            "503": errorResponse("Production only: JWT_SECRET is still the example from .env.example, so sign-in is off until a new one is set.", { code: "JWT_SECRET_IS_EXAMPLE", message: "Admin sign-in is off: the server's JWT_SECRET is still the example from .env.example, which anyone can read. Set a new random one in the hosting settings." }),
          },
        },
      },
      "/admin/auth/logout": {
        post: {
          tags: ["Admin auth"],
          summary: "Sign out",
          description:
            "Ends this sign-in on the server, so a copy of its cookie stops working too (`401` \"You signed out\"), and clears the cookie. The admin's other sign-ins carry on. Works whether or not you're signed in.",
          responses: { "200": { description: "Signed out.", content: json({ type: "object", properties: { message: { type: "string" } } }, { message: "Logout successful" }) } },
        },
      },
      "/admin/auth/me": {
        get: {
          tags: ["Admin auth"],
          summary: "The signed-in admin",
          security: [{ adminSession: [] }],
          responses: {
            "200": { description: "Signed in.", content: json({ type: "object", properties: { admin: ref("Admin") } }) },
            "401": errorResponse("Not signed in, the session expired, the account was disabled, or the password was changed since signing in.", { code: "UNAUTHORIZED", message: "Please log in to continue" }),
          },
        },
      },
      "/admin/auth/password": {
        post: {
          tags: ["Admin auth"],
          summary: "Change your password",
          description: [
            "Needs the current password. The new one must be 12 to 128 characters and differ from the current one.",
            "",
            "Every other sign-in of this admin (other browsers, phones) ends straight away; this one carries on with a renewed `store_admin_token` cookie. Limited to 10 attempts per 15 minutes per IP.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          requestBody: { required: true, content: json(fromZod(changePasswordSchema), { currentPassword: "your-current-password", newPassword: "a long new passphrase" }) },
          responses: {
            "200": {
              description: "Changed. The renewed session cookie is set.",
              headers: { "Set-Cookie": { description: "store_admin_token=…; Path=/; HttpOnly; SameSite=Strict", schema: { type: "string" } } },
              content: json(
                { type: "object", properties: { message: { type: "string" }, passwordChangedAt: { type: "string", format: "date-time" } } },
                { message: "Password changed", passwordChangedAt: "2026-12-03T08:15:00.000Z" },
              ),
            },
            "400": errorResponse("Wrong current password, or the new one is too short, too long or the same. `details` names the field, e.g. `path: [\"currentPassword\"]`."),
            "401": errorResponse("Not signed in."),
            "429": errorResponse("Too many attempts.", { code: "TOO_MANY_REQUESTS", message: "Too many password attempts. Please try again later." }),
          },
        },
      },
      "/admin/auth/forgot-password": {
        post: {
          tags: ["Admin auth"],
          summary: "Email a link to choose a new password",
          description: [
            "If the email belongs to an active admin, emails them a link to `/admin/reset-password#token=…`. The answer is the same either way, and goes out before the email is looked up (the email is sent after it), so neither the answer nor its timing reveals who is an admin.",
            "",
            `- The link works once, for ${PASSWORD_RESET_MINUTES} minutes. Asking again replaces it; each admin gets at most one email a minute.`,
            "- Emails go out over SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`). Without them, development prints the email in the server log and production answers `501`.",
            "- Limited to 5 requests per 15 minutes per IP.",
          ].join("\n"),
          requestBody: { required: true, content: json(fromZod(forgotPasswordSchema), { email: "admin@example.com" }) },
          responses: {
            "200": {
              description: "Done (or nothing to do: the answer doesn't say).",
              content: json({ type: "object", properties: { message: { type: "string" } } }, { message: "If that email belongs to an admin, a link to reset the password is on its way." }),
            },
            "400": errorResponse("Not an email address."),
            "429": errorResponse("Too many requests."),
            "501": errorResponse("The server can't send email (no SMTP settings).", { code: "MAIL_NOT_SET_UP", message: "Resetting a password by email isn't set up for this shop yet. Ask your developer to reset it." }),
          },
        },
      },
      "/admin/auth/reset-password": {
        post: {
          tags: ["Admin auth"],
          summary: "Choose a new password with an emailed link",
          description: [
            "`token` is the part after `#token=` in the emailed link. The new password must be 12 to 128 characters.",
            "",
            "Signs this browser in (sets the `store_admin_token` cookie) and every other device out. Limited to 10 failed tries per 15 minutes per IP.",
          ].join("\n"),
          requestBody: { required: true, content: json(fromZod(resetPasswordSchema), { token: "PASTE_TOKEN_FROM_THE_EMAIL_LINK_43_CHARACTE", newPassword: "a long new passphrase" }) },
          responses: {
            "200": {
              description: "Changed and signed in. The session cookie is set.",
              headers: { "Set-Cookie": { description: "store_admin_token=…; Path=/; HttpOnly; SameSite=Strict", schema: { type: "string" } } },
              content: json({ type: "object", properties: { message: { type: "string" }, admin: ref("Admin") } }, { message: "Password changed", admin: { id: "…", name: "Store Owner", email: "admin@example.com" } }),
            },
            "400": errorResponse("A wrong, used or expired link (`RESET_LINK_INVALID`), or a password that's too short or too long.", { code: "RESET_LINK_INVALID", message: "This link has expired or was already used. Ask for a new one." }),
            "429": errorResponse("Too many failed tries."),
          },
        },
      },

      "/admin/dashboard": {
        get: {
          tags: ["Admin dashboard"],
          summary: "Dashboard numbers",
          description:
            "Sales per day for the last 7 or 30 days in Nepal time (today so far included), compared with the same stretch just before, up to the same time of day. " +
            "Sales are order totals including delivery; cancelled orders are left out. A new customer is a phone number whose first order falls in the period. " +
            "Also: orders still to handle, the store's own products with a size or colour sold out or low (demo products left out), best sellers and the newest orders.",
          security: [{ adminSession: [] }],
          parameters: [
            { name: "range", in: "query", required: false, schema: { type: "string", enum: [...DASHBOARD_RANGES], default: "7d" }, description: "How many days to look back over." },
          ],
          responses: {
            "200": { description: "The dashboard.", content: json(ref("AdminDashboard")) },
            "400": errorResponse("Unknown range."),
            "401": errorResponse("Not signed in.", { code: "UNAUTHORIZED", message: "Please log in to continue" }),
          },
        },
      },
      "/admin/orders": {
        get: {
          tags: ["Admin orders"],
          summary: "List orders",
          description: "Newest first, 20 per page. `counts` has the number of orders per status (and ALL) for the tabs: it respects `q` but ignores `status`.",
          security: [{ adminSession: [] }],
          parameters: [
            { name: "status", in: "query", required: false, schema: { type: "string", enum: [...ORDER_STATUSES] }, description: "Only orders in this status." },
            { name: "q", in: "query", required: false, schema: { type: "string", maxLength: 60 }, description: "Order number, customer name or phone digits (3 or more).", example: "sita" },
            { name: "page", in: "query", required: false, schema: { type: "integer", minimum: 1, default: 1 } },
          ],
          responses: {
            "200": { description: "One page of orders.", content: json(ref("AdminOrderList")) },
            "400": errorResponse("Invalid status or page."),
            "401": errorResponse("Not signed in.", { code: "UNAUTHORIZED", message: "Please log in to continue" }),
          },
        },
        post: {
          tags: ["Admin orders"],
          summary: "Enter an order taken on WhatsApp, by phone, on social media or in the shop",
          description: [
            "Checked and saved like a checkout order: each line must be Active, from the catalogue the shop shows (the demo products or the store's own), in stock and at the price the form showed, and the stock is reserved in the same transaction that numbers and saves the order.",
            "",
            "- `customer` follows the checkout's rules. Any of the shop's ways to pay is accepted, even one the checkout doesn't offer at the moment.",
            "- `deliveryFee` is set by the admin (0 for pickup). `discount` (optional) can't be more than the order's total; the total is `subtotal + deliveryFee - discount`.",
            "- `note` (optional) is saved in the first history entry, with the signed-in admin as who placed the order. Shoppers don't see it.",
            "- Send a new UUID in the `Idempotency-Key` header for each order. Repeating the same key returns the first order (`200`).",
          ].join("\n"),
          security: [{ adminSession: [] }],
          parameters: [
            {
              name: IDEMPOTENCY_HEADER,
              in: "header",
              required: true,
              description: "A UUID, the same for retries of one order.",
              schema: { type: "string", format: "uuid" },
              example: "9c4e2a7b-1f3d-4b8e-a6c0-5d2f8e1b7a93",
            },
          ],
          requestBody: {
            required: true,
            content: json(fromZod(createAdminOrderSchema), {
              source: "WHATSAPP",
              customer: {
                fullName: "Gita Rai",
                phone: "9812345678",
                zone: "OUTSIDE_VALLEY",
                address: "Bus Park Road, Ghorahi-5, Dang",
                paymentMethod: "cod",
              },
              items: [{ productId: "PASTE_PRODUCT_ID", variantId: "PASTE_VARIANT_ID", quantity: 1, unitPrice: 2450 }],
              deliveryFee: 150,
              discount: 100,
              note: "Paid Rs. 500 in advance online",
            }),
          },
          responses: {
            "201": { description: "Order created.", content: json({ type: "object", properties: { order: ref("AdminOrder") } }) },
            "200": { description: "Same Idempotency-Key as an earlier request: the first order is returned.", content: json({ type: "object", properties: { order: ref("AdminOrder") } }) },
            "400": errorResponse("Invalid body, a discount above the order's total, or a missing or invalid Idempotency-Key."),
            "401": errorResponse("Not signed in."),
            "409": errorResponse(
              "`CART_CHANGED`: some lines can't be ordered as sent (`details.problems` lists each one); nothing is saved. `IDEMPOTENCY_KEY_REUSED`: the key was used for a different order.",
              { code: "CART_CHANGED", message: "Some products have changed since you added them" },
            ),
          },
        },
      },
      "/admin/orders/{orderNumber}": {
        get: {
          tags: ["Admin orders"],
          summary: "One order, with its status history",
          security: [{ adminSession: [] }],
          parameters: [orderNumberParameter],
          responses: {
            "200": { description: "The order.", content: json({ type: "object", properties: { order: ref("AdminOrder") } }) },
            "400": errorResponse("Not an order number."),
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No order with this number.", { code: "NOT_FOUND", message: "Order not found" }),
          },
        },
      },
      "/admin/orders/{orderNumber}/status": {
        patch: {
          tags: ["Admin orders"],
          summary: "Move an order to its next status",
          description: [
            "Steps: PENDING (shown as New) → CONFIRMED → SHIPPED → DELIVERED. Forward only, and steps may be skipped (e.g. PENDING straight to DELIVERED for a walk-in order). CANCELLED is allowed until the order is delivered. DELIVERED and CANCELLED are final.",
            "",
            "- **Cancelling** puts every item back in stock, in the same transaction. If an item's product, or its size and colour, was removed since the order was placed, its stock has nowhere to go back to: the order is still cancelled, the cancel's note in the history names the item, and `stockNotReturned` lists it.",
            "- Each change is saved in the order's history with the admin's name and the optional note.",
            "- If someone else changed the order a moment earlier, you get `409`: refresh and try again.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          parameters: [orderNumberParameter],
          requestBody: { required: true, content: json(fromZod(updateOrderStatusSchema), { status: "CONFIRMED", note: "Confirmed on the phone" }) },
          responses: {
            "200": {
              description: "Updated order, and the lines a cancel couldn't put back in stock (`[]` for every other change).",
              content: json(
                {
                  type: "object",
                  required: ["order", "stockNotReturned"],
                  properties: {
                    order: ref("AdminOrder"),
                    stockNotReturned: {
                      type: "array",
                      description: "Lines whose product, or size and colour, was removed after the order was placed.",
                      items: {
                        type: "object",
                        required: ["name", "size", "colour", "quantity"],
                        properties: { name: { type: "string" }, size: { type: "string" }, colour: { type: "string" }, quantity: { type: "integer" } },
                      },
                    },
                  },
                },
              ),
            },
            "400": errorResponse("Invalid status or note."),
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No order with this number."),
            "409": errorResponse("Step not allowed, or the order was just changed by someone else.", { code: "CONFLICT", message: "A delivered order can't be marked cancelled" }),
          },
        },
      },

      "/admin/customers": {
        get: {
          tags: ["Admin customers"],
          summary: "List customers",
          description:
            "Checkout has no accounts, so a customer is everyone who ordered with the same phone number. Name and delivery zone are from their latest order. " +
            "`orders` and `spent` leave out cancelled orders (`cancelled` counts those). 20 per page. `summary` covers all customers, ignoring `q`.",
          security: [{ adminSession: [] }],
          parameters: [
            { name: "q", in: "query", required: false, schema: { type: "string", maxLength: 60 }, description: "Any name they ordered under, or phone digits (3 or more).", example: "sita" },
            { name: "sort", in: "query", required: false, schema: { type: "string", enum: [...CUSTOMER_SORTS], default: "recent" }, description: "Latest order, most spent or most orders first." },
            { name: "page", in: "query", required: false, schema: { type: "integer", minimum: 1, default: 1 } },
          ],
          responses: {
            "200": { description: "One page of customers.", content: json(ref("AdminCustomerList")) },
            "400": errorResponse("Unknown sort or bad page."),
            "401": errorResponse("Not signed in.", { code: "UNAUTHORIZED", message: "Please log in to continue" }),
          },
        },
      },
      "/admin/products": {
        get: {
          tags: ["Admin products"],
          summary: "List products",
          description:
            "Every product, drafts and archived too, newest first, 20 per page. `counts` has the number per status (and ALL) for the tabs: it respects `q`, `category` and `stock` but ignores `status`. " +
            "`runningLow` is how many products the Running low filter would show for the current `status` and `q`.",
          security: [{ adminSession: [] }],
          parameters: [
            { name: "status", in: "query", required: false, schema: { type: "string", enum: [...PRODUCT_AVAILABILITIES] } },
            { name: "q", in: "query", required: false, schema: { type: "string", maxLength: 60 }, description: "Name or SKU.", example: "linen" },
            {
              name: "category",
              in: "query",
              required: false,
              schema: { type: "string" },
              description: "Only products in this category (`men-shirts`), or in any category of this department (`men`).",
              example: "men",
            },
            {
              name: "stock",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["low"] },
              description: "`low`: only the store's own products with a size or colour sold out or at 2 or fewer. Demo products are left out (their stock is staged).",
            },
            {
              name: "inShop",
              in: "query",
              required: false,
              schema: { type: "boolean" },
              description:
                "`true`: only products customers can see in the shop now: published, and from the catalogue the shop shows (the demo products while the demo switch is on, otherwise the store's own). Create order uses it with `status=ACTIVE`, as orders take only those.",
            },
            { name: "page", in: "query", required: false, schema: { type: "integer", minimum: 1, default: 1 } },
          ],
          responses: {
            "200": { description: "One page of products.", content: json(ref("AdminProductList")) },
            "401": errorResponse("Not signed in."),
          },
        },
        post: {
          tags: ["Admin products"],
          summary: "Add a product",
          description: [
            "The address (slug) comes from the name and never changes afterwards. Leave `sku` out to get one like `CS-7K2Q9D`; each size/colour gets `<sku>-<COLOUR>-<SIZE>`.",
            "",
            "Every size/colour pair in `variants` must use the product's `colours` and `sizes`.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          requestBody: { required: true, content: json(fromZod(productInputSchema), {"name":"Linen Shirt","category":{"slug":"men-shirts","name":"Shirts"},"sellingPrice":2000,"originalPrice":2500,"images":[{"url":"https://res.cloudinary.com/demo/image/upload/shirt.jpg","alt":"Linen shirt"}],"colours":[{"name":"Navy","hex":"#1f2a44"}],"sizes":["M","L"],"variants":[{"size":"M","colour":"Navy","stock":5},{"size":"L","colour":"Navy","stock":3}],"availability":"DRAFT","flags":{"newArrival":true,"bestSeller":false,"trending":false,"featured":false,"onSale":false},"tags":["summer"],"description":"An easy shirt for warm days.","details":["100% linen","Regular fit"]}) },
          responses: {
            "201": { description: "The new product.", content: json({ type: "object", properties: { product: ref("AdminProduct") } }) },
            "400": errorResponse("Something in the form is missing or invalid. `details` lists each problem with its field (`path`)."),
            "401": errorResponse("Not signed in."),
            "409": errorResponse("The SKU is already used.", { code: "CONFLICT", message: "That SKU is already used by another product. Use a different one." }),
          },
        },
      },
      "/admin/products/export": {
        get: {
          tags: ["Admin products"],
          summary: "Export products (CSV)",
          description:
            "Every product the list would show for the same `status`, `q` and `stock` (all pages, newest first, up to 5,000), as a CSV file in the bulk import's columns (docs/product-import-template.xlsx). " +
            "One row per size/colour; product details on each product's first row; a colour's swatch and photos on its first row. UTF-8 with a byte-order mark, so Excel reads it correctly.",
          security: [{ adminSession: [] }],
          parameters: [
            { name: "status", in: "query", required: false, schema: { type: "string", enum: [...PRODUCT_AVAILABILITIES] } },
            { name: "q", in: "query", required: false, schema: { type: "string", maxLength: 60 }, description: "Name or SKU." },
            { name: "stock", in: "query", required: false, schema: { type: "string", enum: ["low"] }, description: "`low`: only products running low." },
          ],
          responses: {
            "200": { description: "The CSV file (`Content-Disposition: attachment; filename=products-YYYY-MM-DD.csv`).", content: { "text/csv": { schema: { type: "string" } } } },
            "401": errorResponse("Not signed in."),
          },
        },
      },
      "/admin/products/import": {
        post: {
          tags: ["Admin products"],
          summary: "Import products in bulk",
          description: [
            `Adds up to ${MAX_IMPORT_PRODUCTS} new products. The admin reads the CSV in the browser (one row per size/colour, grouped by Product code) and sends each product in the product form's shape, with \`sku\` set to its Product code.`,
            "",
            "- Each product is checked on its own with the product form's rules; one with problems doesn't stop the others.",
            "- A Product code the shop already uses is refused: an import never changes existing products. So is a variant `sku` that's already used.",
            "- `dryRun: true` checks everything and saves nothing (`status: ready` means it would be imported).",
            "- `results` are in the order sent; `issues[].path` is the form field, as in a 400 response.",
            "- Products are saved 8 at a time; products with the same name get slugs in the order sent (`kurta-set`, `kurta-set-2`…).",
            "- The body may be up to 10 MB (other endpoints: 1 MB). The admin's Import dialog sends 100 products per request.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          requestBody: { required: true, content: json(fromZod(importProductsSchema), { dryRun: true, products: [{ name: "Linen Shirt", sku: "CS-MSH-001", category: { slug: "men-shirts", name: "Shirts" }, sellingPrice: 2450, images: [{ url: "https://example.com/navy.jpg", alt: "Linen Shirt, Navy", colour: "Navy" }], colours: [{ name: "Navy", hex: "#1f2a44" }], sizes: ["M"], variants: [{ size: "M", colour: "Navy", stock: 8 }], availability: "ACTIVE", flags: { newArrival: true, bestSeller: false, trending: false, featured: false, onSale: false }, tags: [], description: "", specs: [{ label: "Material", value: "100% linen" }], details: [] }] }) },
          responses: {
            "200": { description: "What happened to each product.", content: json(ref("ImportProductsResult")) },
            "400": errorResponse("No products, or more than the limit."),
            "401": errorResponse("Not signed in."),
            "413": errorResponse("The body is over 10 MB: import in smaller files.", { code: "PAYLOAD_TOO_LARGE", message: "That's too much data to send at once." }),
          },
        },
      },
      "/admin/products/{id}": {
        get: {
          tags: ["Admin products"],
          summary: "One product, for the edit form",
          security: [{ adminSession: [] }],
          parameters: [productIdParameter],
          responses: {
            "200": { description: "The product.", content: json({ type: "object", properties: { product: ref("AdminProduct") } }) },
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No such product."),
          },
        },
        put: {
          tags: ["Admin products"],
          summary: "Save the edit form",
          description: [
            "Same body as adding a product.",
            "",
            "- Send each existing size/colour with its `id` so carts that hold it keep working; ones without an `id` are added.",
            "- `stockWas` is the stock the form showed. The server applies the difference, so units sold while the form was open aren't added back. Stock never goes below 0.",
            "- The slug doesn't change.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          parameters: [productIdParameter],
          requestBody: { required: true, content: json(fromZod(productInputSchema)) },
          responses: {
            "200": { description: "The saved product.", content: json({ type: "object", properties: { product: ref("AdminProduct") } }) },
            "400": errorResponse("Something in the form is missing or invalid."),
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No such product."),
            "409": errorResponse("The SKU is already used."),
          },
        },
      },
      "/admin/products/{id}/stock": {
        patch: {
          tags: ["Admin products"],
          summary: "Update stock",
          description: "Quick stock edit from the product list. For each size/colour send the new `stock` and the `stockWas` the screen showed; the difference is applied, never below 0.",
          security: [{ adminSession: [] }],
          parameters: [productIdParameter],
          requestBody: { required: true, content: json(fromZod(updateStockSchema), { variants: [{ id: "6b0fc3ff93bfa9f46e2c7843", stock: 12, stockWas: 5 }] }) },
          responses: {
            "200": { description: "The product with its new stock.", content: json({ type: "object", properties: { product: ref("AdminProduct") } }) },
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No such product."),
            "409": errorResponse("A size/colour no longer exists: reload."),
          },
        },
      },

      "/admin/categories": {
        get: {
          tags: ["Admin categories"],
          summary: "Departments and categories",
          description: "In menu order, hidden ones included, each with how many products (any status) are in it. A department's count is its categories' added up. Every change below answers with this same list.",
          security: [{ adminSession: [] }],
          responses: {
            "200": { description: "The list.", content: json(CATEGORY_LIST) },
            "401": errorResponse("Not signed in."),
          },
        },
        post: {
          tags: ["Admin categories"],
          summary: "Add a department or category",
          description: [
            "Without `parent`, adds a department at the end of the menu; with `parent` (a department's slug), adds a category at the end of that department.",
            "",
            "- **Slugs** are made from the name and never change: a department's has no hyphen (\"Home & Living\" → `homeliving`), a category's starts with its department's (`women-sarees`). The department of any product is the first part of its category slug.",
            "- **Names** must differ within a department, and between departments.",
            "- **`image`**: its photo on the homepage's Shop by category tiles, an https:// link. Left out or empty: none.",
            "- The first change of all saves the starting categories, then applies itself.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          requestBody: {
            required: true,
            content: json(fromZod(createCategorySchema), {
              name: "Sarees",
              parent: "women",
              description: "Silk, georgette and cotton sarees.",
              image: "https://res.cloudinary.com/demo/image/upload/sarees.jpg",
              visible: true,
            }),
          },
          responses: {
            "201": { description: "Added. The whole list.", content: json(CATEGORY_LIST) },
            "400": errorResponse("A name missing, too long or already used (`details` says so on `name`), a photo that isn't an https:// link (on `image`), or a parent that's a category."),
            "401": errorResponse("Not signed in."),
            "404": errorResponse("The department doesn't exist."),
          },
        },
      },
      "/admin/categories/order": {
        put: {
          tags: ["Admin categories"],
          summary: "Reorder departments, or one department's categories",
          description: "`parent` null reorders the departments; a department's slug reorders its categories. `order` must list every one of them exactly once.",
          security: [{ adminSession: [] }],
          requestBody: { required: true, content: json(fromZod(reorderCategoriesSchema), { parent: null, order: ["men", "women", "kids", "footwear", "accessories"] }) },
          responses: {
            "200": { description: "Reordered. The whole list.", content: json(CATEGORY_LIST) },
            "401": errorResponse("Not signed in."),
            "409": errorResponse("The list changed since the page loaded (one added or deleted)."),
          },
        },
      },
      "/admin/categories/{slug}": {
        put: {
          tags: ["Admin categories"],
          summary: "Rename, describe, change the photo, hide or show",
          description: [
            "The slug, and a category's department, stay as they are.",
            "",
            "- **Renaming a category** renames it on its products too (they keep a copy of the name). That isn't counted as an edit to the products.",
            "- **`image`**: the new photo, or an empty string to remove it. Left out, the photo stays as it is.",
            "- **Hidden** (`visible: false`): out of the shop's menu, and its page is gone. A hidden department hides its categories too. Products in it still show in Shop all and search.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          parameters: [SLUG_PARAM],
          requestBody: { required: true, content: json(fromZod(updateCategorySchema), { name: "Shirts & Overshirts", description: "", visible: true }) },
          responses: {
            "200": { description: "Saved. The whole list.", content: json(CATEGORY_LIST) },
            "400": errorResponse("A name missing, too long or already used in the department, or a photo that isn't an https:// link."),
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No department or category with that slug."),
          },
        },
        delete: {
          tags: ["Admin categories"],
          summary: "Delete an empty department or category",
          description: "A category with products in it (any status), a department with categories in it, and the last department can't be deleted: hide them instead.",
          security: [{ adminSession: [] }],
          parameters: [SLUG_PARAM],
          responses: {
            "200": { description: "Deleted. The whole list.", content: json(CATEGORY_LIST) },
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No department or category with that slug."),
            "409": errorResponse("Not empty, or the last department.", { code: "CONFLICT", message: "1 product is in Shirts. Move it to another category first, or hide Shirts instead." }),
          },
        },
      },

      "/admin/collections": {
        get: {
          tags: ["Admin collections"],
          summary: "Collections",
          description: [
            "Every collection in order, hidden ones included, each with `products`: how many products the shop shows in it right now (published, and from the catalogue the shop shows: the demo products or the store's own).",
            "A hand-picked collection also has `picked`: its products as product-list rows, in order, drafts and archived ones included. Every change below answers with this same list.",
          ].join(" "),
          security: [{ adminSession: [] }],
          responses: {
            "200": { description: "The list.", content: json(COLLECTION_LIST) },
            "401": errorResponse("Not signed in."),
          },
        },
        post: {
          tags: ["Admin collections"],
          summary: "Add a collection",
          description: [
            "Adds it at the end.",
            "",
            "- **Slug** (the page address) is made from the title and never changes: \"Owner's Picks\" → `owners-picks`, then `owners-picks-2` if that's taken.",
            "- **Titles** must differ (ignoring case).",
            "- **Tags** are lowercased, like products' tags.",
            "- **Hand-picked** slugs that don't belong to any product are dropped; drafts can be picked and show once published. Up to 200.",
            "- The first change of all saves the starting collections, then applies itself.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          requestBody: {
            required: true,
            content: json(fromZod(collectionInputSchema), { title: "Dashain Edit", description: "Kurtas and saris for the festival.", visible: true, source: { kind: "tag", tag: "dashain" } }),
          },
          responses: {
            "201": { description: "Added. The whole list.", content: json(COLLECTION_LIST) },
            "400": errorResponse("A title missing, too long or already used (`details` says so on `title`), or a source that isn't valid."),
            "401": errorResponse("Not signed in."),
          },
        },
      },
      "/admin/collections/order": {
        put: {
          tags: ["Admin collections"],
          summary: "Reorder the collections",
          description: "`order` must list every collection exactly once.",
          security: [{ adminSession: [] }],
          requestBody: { required: true, content: json(fromZod(reorderCollectionsSchema), { order: ["sale", "festive", "new-arrivals", "best-sellers", "trending", "winter"] }) },
          responses: {
            "200": { description: "Reordered. The whole list.", content: json(COLLECTION_LIST) },
            "401": errorResponse("Not signed in."),
            "409": errorResponse("The list changed since the page loaded (one added or deleted)."),
          },
        },
      },
      "/admin/collections/{slug}": {
        put: {
          tags: ["Admin collections"],
          summary: "Edit a collection",
          description: "Title, description, visibility and how it picks its products. The slug stays, so links keep working. **Hidden** (`visible: false`): its page is gone; its products still show everywhere else.",
          security: [{ adminSession: [] }],
          parameters: [COLLECTION_SLUG_PARAM],
          requestBody: { required: true, content: json(fromZod(collectionInputSchema), { title: "Winter Sale", description: "", visible: true, source: { kind: "flag", flag: "onSale" } }) },
          responses: {
            "200": { description: "Saved. The whole list.", content: json(COLLECTION_LIST) },
            "400": errorResponse("A title missing, too long or used by another collection, or a source that isn't valid."),
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No collection with that slug."),
          },
        },
        delete: {
          tags: ["Admin collections"],
          summary: "Delete a collection",
          description: "Its page goes; its products stay. Links to it elsewhere in the shop (menu, home page) stop working, so the admin suggests hiding it instead.",
          security: [{ adminSession: [] }],
          parameters: [COLLECTION_SLUG_PARAM],
          responses: {
            "200": { description: "Deleted. The whole list.", content: json(COLLECTION_LIST) },
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No collection with that slug."),
          },
        },
      },

      "/admin/homepage": {
        get: {
          tags: ["Admin homepage"],
          summary: "The published homepage, for the Homepage screen",
          description: "The same as **GET /homepage**. `configuration: null` until the first publish; the Homepage screen then starts from the built-in layout.",
          security: [{ adminSession: [] }],
          responses: {
            "200": { description: "The homepage, or `configuration: null`.", content: json(ref("HomepageResponse")) },
            "401": errorResponse("Not signed in."),
          },
        },
        put: {
          tags: ["Admin homepage"],
          summary: "Publish the homepage",
          description: [
            "**Replaces the whole homepage** with the body: send every section, in order. The example has only one section, so publishing it as it is leaves the homepage with only that section.",
            "",
            "- 1 to 30 sections, each with its own `id` (a repeated one is refused), `enabled`, and a `type`: `hero`, `category-tiles`, `product-rail`, `featured-collection`, `campaign-banner`, `shop-the-look`, `instagram`, `brand-story` or `offer-carousel`.",
            `- **Links** in buttons, tiles and Instagram posts: ${LINK_RULE}`,
            "- **Products** in the hero and product rows are picked by `source`: a flag, a tag or hand-picked slugs. A `collection` source is accepted but the shop doesn't follow it yet.",
            "- **Shop by category** tiles name a department or category (`{ category: \"women\" }`); the shop shows its current name, page and photo, and leaves it out while it's hidden or has no products.",
            "",
            "The admin refreshes the shop's homepage after publishing, so the change shows straight away.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          requestBody: { required: true, content: json(ref("HomepageConfiguration"), HOMEPAGE_EXAMPLE) },
          responses: {
            "200": { description: "Published. The homepage as saved.", content: json(ref("HomepageResponse")) },
            "400": errorResponse("A section, field or link that isn't allowed, or a repeated section `id`. `details` lists each problem with its place, e.g. `path: [\"sections\", 0, \"tiles\", 2, \"category\"]`. Nothing is saved."),
            "401": errorResponse("Not signed in."),
          },
        },
      },

      "/admin/settings": {
        get: {
          tags: ["Admin settings"],
          summary: "Store settings",
          description: "Includes how many published demo and own products there are, so the admin can see what the shop shows with the demo switch on and off.",
          security: [{ adminSession: [] }],
          responses: {
            "200": { description: "The settings.", content: json({ type: "object", properties: { settings: ref("AdminSettings") } }) },
            "401": errorResponse("Not signed in."),
          },
        },
        patch: {
          tags: ["Admin settings"],
          summary: "Change store settings",
          description: [
            "Send only the settings to change.",
            "",
            "- **showDemoProducts** chooses which products the shop shows, never both: `true`, only the demo catalogue (products with source DEMO); `false`, only the store's own. The public product endpoints return only that catalogue, and orders for products of the other one (from the checkout or **POST /admin/orders**) are refused as `UNAVAILABLE`. With `true` but no published demo products, the shop shows the store's own. Nothing is deleted when it changes.",
            "- **store** saves the store's name, contact details and social links together (send every field; an empty string means \"don't show\"). Links may be sent without https://, and each social link must be on its own site (an Instagram link for `instagram`, and so on). The WhatsApp number must be a Nepali mobile number and is saved as 10 digits. The shop reads them from **GET /store**.",
            "- **delivery** saves the delivery fees and times together, in whole rupees (fees up to Rs. 5,000). `freeInsideValleyOver: null` stops free delivery. New orders are charged the new fees straight away.",
            "- **paymentMethods** saves the ways customers may pay (at least one). Orders paid any other way are refused.",
            `- **announcements** saves the announcement bar's own messages as a whole list, in display order, up to 20. Each is \`{ id, text, href?, enabled }\`: every \`id\` appears once, \`text\` is 1 to 300 characters, and \`href\` is optional: ${LINK_RULE}`,
            "",
            "The admin's Settings screen saves each part a moment after it's edited, so there's no Save button. The announcement bar is edited on the Homepage screen, which also saves each change by itself, without Publish.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: fromZod(updateAdminSettingsSchema),
                examples: {
                  hideDemos: { summary: "Show the store's own products instead of the demos", value: { showDemoProducts: false } },
                  delivery: { summary: "Change the delivery charges", value: { delivery: DELIVERY_EXAMPLE } },
                  payment: { summary: "Only cash on delivery", value: { paymentMethods: ["cod"] } },
                  announcements: { summary: "Set the announcement bar's messages", value: { announcements: [ANNOUNCEMENT_EXAMPLE, { id: "announcement-dashain", text: "Closed for Dashain from 10 to 14 October", enabled: false }] } },
                  storeDetails: { summary: "Save the store details and social links", value: { store: { ...{"name":"Himal Threads","tagline":"Everyday fashion, made for Kathmandu.","contact":{"phone":"+977 1-4400000","email":"hello@himalthreads.com","address":"Thamel, Kathmandu","hours":"Sunday to Friday, 10 am to 7 pm","mapUrl":"https://maps.app.goo.gl/abc123"},"social":{"whatsapp":"9812345678","instagram":"https://instagram.com/himalthreads","facebook":"https://facebook.com/himalthreads","tiktok":"https://tiktok.com/@himalthreads","youtube":""}}, social: { ...{"whatsapp":"9812345678","instagram":"https://instagram.com/himalthreads","facebook":"https://facebook.com/himalthreads","tiktok":"https://tiktok.com/@himalthreads","youtube":""}, whatsapp: "+977 981-2345678", instagram: "instagram.com/himalthreads" } } } },
                },
              },
            },
          },
          responses: {
            "200": { description: "The settings after the change.", content: json({ type: "object", properties: { settings: ref("AdminSettings") } }) },
            "400": errorResponse("Nothing to change, or an invalid value, such as an announcement link that isn't allowed. `details` lists each problem with its field, e.g. `path: [\"store\", \"social\", \"instagram\"]` or `[\"announcements\", 0, \"href\"]`. Nothing is saved."),
            "401": errorResponse("Not signed in."),
          },
        },
      },
    },

    components: {
      securitySchemes: {
        adminSession: {
          type: "apiKey",
          in: "cookie",
          name: "store_admin_token",
          description: "Set by POST /admin/auth/login. On this page, signing in with Try it out is enough: the browser sends the cookie.",
        },
      },
      schemas: {
        Error: {
          type: "object",
          required: ["error"],
          properties: {
            error: {
              type: "object",
              required: ["code", "message"],
              properties: { code: { type: "string" }, message: { type: "string" }, details: {} },
            },
          },
        },
        Health: {
          type: "object",
          properties: {
            status: { type: "string", enum: ["ok", "error"] },
            database: { type: "string", enum: ["connected", "disconnected"] },
            timestamp: { type: "string", format: "date-time" },
          },
        },
        Admin: {
          type: "object",
          properties: { id: { type: "string" }, name: { type: "string" }, email: { type: "string", format: "email" } },
        },
        ProductImage: {
          type: "object",
          properties: {
            url: { type: "string", example: "/images/products/relaxed-linen-shirt.jpg" },
            alt: { type: "string" },
            colour: { type: "string", description: "The colour this photo shows (a `colours[].name`). Without one, the photo is for every colour.", example: "Navy" },
          },
        },
        ProductVariant: {
          type: "object",
          properties: {
            id: { type: "string", description: "Use as variantId when ordering." },
            sku: { type: "string" },
            size: { type: "string", example: "M" },
            colour: { type: "string", example: "Navy" },
            stock: { type: "integer" },
            price: { type: "number", description: "Only when this variant has its own price." },
          },
        },
        Product: {
          type: "object",
          properties: {
            id: { type: "string", description: "Use as productId when ordering." },
            slug: { type: "string" },
            sku: { type: "string" },
            name: { type: "string" },
            brand: { type: "string" },
            categorySlug: { type: "string", example: "men-shirts" },
            categoryName: { type: "string", example: "Shirts" },
            departmentName: { type: "string", example: "Men", description: "The category's department, as named in the admin." },
            sellingPrice: { type: "number", example: 2450 },
            originalPrice: { type: "number", example: 2950 },
            images: { type: "array", items: ref("ProductImage") },
            colours: { type: "array", items: { type: "object", properties: { name: { type: "string" }, hex: { type: "string" } } } },
            sizes: { type: "array", items: { type: "string" } },
            variants: { type: "array", items: ref("ProductVariant") },
            availability: { type: "string", enum: ["ACTIVE", "OUT_OF_STOCK", "COMING_SOON"] },
            flags: {
              type: "object",
              properties: Object.fromEntries(["newArrival", "bestSeller", "trending", "featured", "onSale"].map((flag) => [flag, { type: "boolean" }])),
            },
            tags: { type: "array", items: { type: "string" } },
            description: { type: "string" },
            specs: {
              type: "array",
              description: "Specifications table: material, fit, care…",
              items: { type: "object", properties: { label: { type: "string", example: "Material" }, value: { type: "string", example: "100% linen" } } },
            },
            details: { type: "array", items: { type: "string" } },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        OrderLine: {
          type: "object",
          properties: {
            productId: { type: "string" },
            variantId: { type: "string" },
            slug: { type: "string" },
            name: { type: "string" },
            size: { type: "string" },
            colour: { type: "string" },
            quantity: { type: "integer" },
            unitPrice: { type: "number", description: "The price charged (the server's price)." },
            image: ref("ProductImage"),
          },
        },
        AdminDashboard: {
          type: "object",
          properties: {
            range: { type: "string", enum: [...DASHBOARD_RANGES] },
            today: { type: "string", format: "date", description: "Today's date in Nepal (the last of `days`)." },
            days: {
              type: "array",
              description: "Every day in the range, oldest first, including days without orders.",
              items: { type: "object", properties: { date: { type: "string", format: "date" }, sales: { type: "integer" }, orders: { type: "integer" } } },
            },
            totals: TOTALS,
            previous: { ...TOTALS, description: "The same stretch just before, up to the same time of day." },
            waiting: { type: "object", description: "Orders still to handle, whenever placed.", properties: { PENDING: { type: "integer" }, CONFIRMED: { type: "integer" }, SHIPPED: { type: "integer" } } },
            restock: { type: "array", description: "Up to 5 products, sold-out sizes first.", items: ref("AdminProductSummary") },
            restockTotal: { type: "integer", description: "Products needing stock in all." },
            topProducts: {
              type: "array",
              description: "Up to 5 best sellers in the range, by units.",
              items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, image: ref("ProductImage"), unitsSold: { type: "integer" }, sales: { type: "integer" } } },
            },
            recentOrders: { type: "array", description: "The 5 newest orders, any status.", items: ref("AdminOrderSummary") },
          },
          example: {
            range: "7d",
            today: "2026-12-03",
            days: [
              { date: "2026-11-27", sales: 2100, orders: 1 },
              { date: "2026-11-28", sales: 0, orders: 0 },
              { date: "2026-11-29", sales: 5350, orders: 2 },
              { date: "2026-11-30", sales: 1600, orders: 1 },
              { date: "2026-12-01", sales: 0, orders: 0 },
              { date: "2026-12-02", sales: 3200, orders: 2 },
              { date: "2026-12-03", sales: 1100, orders: 1 },
            ],
            totals: { sales: 13350, orders: 7, averageOrder: 1907, newCustomers: 5 },
            previous: { sales: 9800, orders: 5, averageOrder: 1960, newCustomers: 4 },
            waiting: { PENDING: 2, CONFIRMED: 1, SHIPPED: 3 },
            restock: [],
            restockTotal: 0,
            topProducts: [{ id: "6650f1c2a1b2c3d4e5f60718", name: "Linen Shirt", unitsSold: 4, sales: 6000 }],
            recentOrders: [],
          },
        },
        AdminOrderSummary: {
          type: "object",
          properties: {
            orderNumber: { type: "string", example: "CS-261202-0001" },
            status: { type: "string", enum: [...ORDER_STATUSES] },
            placedAt: { type: "string", format: "date-time" },
            customerName: { type: "string" },
            phone: { type: "string" },
            zone: { type: "string", enum: [...DELIVERY_ZONES] },
            itemCount: { type: "integer" },
            total: { type: "number" },
            paymentMethod: { type: "string", enum: [...PAYMENT_METHOD_VALUES] },
          },
        },
        AdminProductSummary: {
          type: "object",
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            slug: { type: "string" },
            sku: { type: "string" },
            image: ref("ProductImage"),
            categoryName: { type: "string" },
            sellingPrice: { type: "integer" },
            originalPrice: { type: "integer" },
            availability: { type: "string", enum: [...PRODUCT_AVAILABILITIES] },
            source: { type: "string", enum: ["DEMO", "CLIENT", "INTERNAL"] },
            totalStock: { type: "integer" },
            soldOut: { type: "integer", description: "Sizes/colours with no stock left." },
            lowStock: { type: "integer", description: "Sizes/colours with 1 or 2 left." },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        AdminProductList: {
          type: "object",
          properties: {
            products: { type: "array", items: ref("AdminProductSummary") },
            page: { type: "integer" },
            pageSize: { type: "integer" },
            total: { type: "integer" },
            counts: { type: "object", additionalProperties: { type: "integer" }, example: { ALL: 31, ACTIVE: 28, COMING_SOON: 1, OUT_OF_STOCK: 0, DRAFT: 2, ARCHIVED: 0 } },
            runningLow: { type: "integer", description: "Products the Running low filter would show for the current status and search." },
          },
        },
        AdminCustomerList: {
          type: "object",
          properties: {
            customers: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  phone: { type: "string", example: "9841234567" },
                  name: { type: "string", description: "From their latest order." },
                  zone: { type: "string", enum: [...DELIVERY_ZONES], description: "From their latest order." },
                  orders: { type: "integer", description: "Orders that weren't cancelled." },
                  cancelled: { type: "integer" },
                  spent: { type: "integer", description: "Totals of the orders that weren't cancelled, delivery included." },
                  firstOrderAt: { type: "string", format: "date-time" },
                  lastOrderAt: { type: "string", format: "date-time" },
                  lastOrderNumber: { type: "string", example: "CS-261203-0002" },
                },
              },
            },
            page: { type: "integer" },
            pageSize: { type: "integer", example: 20 },
            total: { type: "integer", description: "Customers matching the search." },
            summary: {
              type: "object",
              description: "All customers, ignoring the search.",
              properties: { customers: { type: "integer" }, returning: { type: "integer", description: "Customers with 2 or more orders." } },
            },
          },
        },
        ImportProductsResult: {
          type: "object",
          properties: {
            dryRun: { type: "boolean" },
            created: { type: "integer" },
            results: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  status: { type: "string", enum: ["ready", "created", "failed"] },
                  id: { type: "string", description: "The new product's id (when created)." },
                  issues: {
                    type: "array",
                    items: { type: "object", properties: { path: { type: "array", items: { type: ["string", "integer"] } }, message: { type: "string" } } },
                  },
                },
              },
              example: [{ status: "created", id: "6b0fc3ff93bfa9f46e2c7843", issues: [] }, { status: "failed", issues: [{ path: ["sku"], message: "A product with this code is already in your shop." }] }],
            },
          },
        },
        AdminProduct: {
          allOf: [
            ref("Product"),
            {
              type: "object",
              properties: {
                seo: { type: "object", properties: { title: { type: "string" }, description: { type: "string" } } },
                updatedAt: { type: "string", format: "date-time" },
              },
            },
          ],
        },
        AdminSettings: {
          type: "object",
          required: ["showDemoProducts", "demoProductCount", "ownProductCount"],
          properties: {
            showDemoProducts: { type: "boolean", description: "The shop shows the demo products instead of the store's own (while there are published demo products)." },
            demoProductCount: { type: "integer", description: "Published demo products." },
            ownProductCount: { type: "integer", description: "Published products that aren't demo: the store's own." },
            updatedAt: { type: "string", format: "date-time" },
            store: { ...ref("StoreProfile"), nullable: true, description: "Saved store details, or null while the shop uses its config files." },
            delivery: ref("DeliverySettings"),
            paymentMethods: PAYMENT_METHODS_SCHEMA,
            announcements: { type: "array", items: ref("Announcement"), description: "The announcement bar's own messages, in order." },
            updatedBy: { type: "string", description: "Admin who last changed a setting." },
          },
          example: { showDemoProducts: true, demoProductCount: 30, ownProductCount: 0, store: null, delivery: storeSettings.delivery, paymentMethods: [...PAYMENT_METHOD_VALUES], announcements: [] },
        },
        PublicStore: {
          type: "object",
          required: ["store", "delivery", "paymentMethods", "announcements", "categories"],
          properties: {
            store: { ...ref("StoreProfile"), nullable: true, description: "Saved store details, or null while the shop uses its config files." },
            delivery: ref("DeliverySettings"),
            paymentMethods: PAYMENT_METHODS_SCHEMA,
            announcements: { type: "array", items: ref("Announcement"), description: "The announcement bar's own messages, in order, turned-off ones included." },
            categories: { type: "array", items: ref("Department"), description: "Departments and their categories in menu order, hidden ones included." },
          },
        },
        Announcement: {
          type: "object",
          required: ["id", "text", "enabled"],
          properties: {
            id: { type: "string", maxLength: 80, description: "Appears once in the list." },
            text: { type: "string", minLength: 1, maxLength: 300 },
            href: { type: "string", description: "Optional: a page on this shop or a full web address." },
            enabled: { type: "boolean", description: "false: saved, but not shown in the shop." },
          },
          example: ANNOUNCEMENT_EXAMPLE,
        },
        HomepageConfiguration: { ...fromZod(homepageConfigurationSchema), description: "The homepage's sections, in order (homepageConfigurationSchema in shared/src/homepage.ts)." },
        HomepageResponse: {
          type: "object",
          required: ["configuration"],
          properties: {
            configuration: { anyOf: [ref("HomepageConfiguration"), { type: "null" }], description: "null until the homepage is first published." },
            updatedAt: { type: "string", format: "date-time" },
            updatedBy: { type: "string", description: "Name of the admin who published it. Only in the admin's answers (GET and PUT /admin/homepage)." },
          },
        },
        Category: {
          type: "object",
          required: ["slug", "name", "description", "image", "visible"],
          properties: {
            slug: { type: "string", example: "women-tops" },
            name: { type: "string", example: "Tops" },
            description: { type: "string", description: "Shown at the top of its page. Empty: the shop writes a short line." },
            image: {
              type: "string",
              example: "/images/products/pleated-wide-leg-trousers.jpg",
              description: "Its photo on the homepage's Shop by category tiles: an https:// link, or a photo on the shop's site (`/images/…`). Empty: the tile shows a photo of a product in it.",
            },
            visible: { type: "boolean", description: "false: not in the menu, and no page." },
          },
        },
        Department: {
          allOf: [ref("Category"), { type: "object", required: ["children"], properties: { children: { type: "array", items: ref("Category") } } }],
        },
        AdminCategory: {
          allOf: [ref("Category"), { type: "object", required: ["products"], properties: { products: { type: "integer", description: "Products in it, any status." } } }],
        },
        AdminDepartment: {
          allOf: [ref("AdminCategory"), { type: "object", required: ["children"], properties: { children: { type: "array", items: ref("AdminCategory") } } }],
        },
        Collection: {
          type: "object",
          required: ["slug", "title", "description", "visible", "source"],
          properties: {
            slug: { type: "string", example: "festive", description: "Its page is /collections/<slug>. Never changes." },
            title: { type: "string", example: "The Festive Edit" },
            description: { type: "string", description: "Shown at the top of its page." },
            visible: { type: "boolean", description: "false: no page. Only the admin list includes hidden ones." },
            source: {
              description: "Which products are in it.",
              oneOf: [
                { type: "object", required: ["kind", "flag"], properties: { kind: { const: "flag" }, flag: { type: "string", enum: COLLECTION_FLAGS.map((f) => f.flag) } } },
                { type: "object", required: ["kind", "tag"], properties: { kind: { const: "tag" }, tag: { type: "string", example: "festive" } } },
                { type: "object", required: ["kind", "productSlugs"], properties: { kind: { const: "manual" }, productSlugs: { type: "array", items: { type: "string" }, description: "In the order the shop shows them." } } },
              ],
            },
          },
        },
        AdminCollection: {
          allOf: [
            ref("Collection"),
            {
              type: "object",
              required: ["products"],
              properties: {
                products: { type: "integer", description: "How many products the shop shows in it now." },
                picked: { type: "array", items: ref("AdminProductSummary"), description: "Hand-picked collections only: the picked products, in order, any status." },
              },
            },
          ],
        },
        DeliverySettings: {
          type: "object",
          required: ["insideValleyFee", "outsideValleyFee", "freeInsideValleyOver", "insideValleyTime", "outsideValleyTime"],
          properties: {
            insideValleyFee: { type: "integer", description: "Rupees, Kathmandu Valley (Kathmandu, Lalitpur, Bhaktapur)." },
            outsideValleyFee: { type: "integer", description: "Rupees, the rest of Nepal." },
            freeInsideValleyOver: { type: "integer", nullable: true, description: "Valley orders at or above this subtotal ship free; null means no free delivery." },
            insideValleyTime: { type: "string" },
            outsideValleyTime: { type: "string" },
          },
          example: DELIVERY_EXAMPLE,
        },
        StoreProfile: {
          type: "object",
          properties: {
            name: { type: "string" },
            tagline: { type: "string" },
            contact: {
              type: "object",
              properties: { phone: { type: "string" }, email: { type: "string" }, address: { type: "string" }, hours: { type: "string" }, mapUrl: { type: "string" } },
            },
            social: {
              type: "object",
              properties: {
                whatsapp: { type: "string", description: "10-digit Nepali mobile number, or empty." },
                instagram: { type: "string" },
                facebook: { type: "string" },
                tiktok: { type: "string" },
                youtube: { type: "string" },
              },
            },
          },
          example: {"name":"Himal Threads","tagline":"Everyday fashion, made for Kathmandu.","contact":{"phone":"+977 1-4400000","email":"hello@himalthreads.com","address":"Thamel, Kathmandu","hours":"Sunday to Friday, 10 am to 7 pm","mapUrl":"https://maps.app.goo.gl/abc123"},"social":{"whatsapp":"9812345678","instagram":"https://instagram.com/himalthreads","facebook":"https://facebook.com/himalthreads","tiktok":"https://tiktok.com/@himalthreads","youtube":""}},
        },
        AdminOrderList: {
          type: "object",
          properties: {
            orders: { type: "array", items: ref("AdminOrderSummary") },
            page: { type: "integer" },
            pageSize: { type: "integer", example: 20 },
            total: { type: "integer", description: "Orders matching the filters." },
            counts: {
              type: "object",
              description: "Orders per status, plus ALL.",
              properties: Object.fromEntries([...ORDER_STATUSES, "ALL"].map((status) => [status, { type: "integer" }])),
            },
          },
        },
        AdminOrder: {
          allOf: [
            ref("PlacedOrder"),
            {
              type: "object",
              properties: {
                source: { type: "string", enum: [...ORDER_SOURCES], description: `WEBSITE, or where an order entered in the admin came from (${ADMIN_ORDER_SOURCES.join(", ")}).` },
                updatedAt: { type: "string", format: "date-time" },
                statusHistory: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      status: { type: "string", enum: [...ORDER_STATUSES] },
                      at: { type: "string", format: "date-time" },
                      note: { type: "string" },
                      by: { type: "string", description: "Admin name; absent when the customer placed the order." },
                    },
                  },
                },
              },
            },
          ],
        },
        PlacedOrder: {
          type: "object",
          properties: {
            orderNumber: { type: "string", example: "CS-261202-0001" },
            status: { type: "string", enum: [...ORDER_STATUSES] },
            placedAt: { type: "string", format: "date-time" },
            idempotencyKey: { type: "string", format: "uuid" },
            customer: {
              type: "object",
              description: "The validated customer details. Orders placed before 7 Dec 2026 had the address in parts: it's joined into `address`, and the zone comes from its district.",
            },
            items: { type: "array", items: ref("OrderLine") },
            subtotal: { type: "number" },
            deliveryFee: { type: "number" },
            discount: { type: "number", description: "Money off the shop gave on an order it entered. Absent when there's none." },
            total: { type: "number", description: "subtotal + deliveryFee - discount" },
          },
        },
        OrderLookup: {
          type: "object",
          description: "What a shopper sees: no address, full name or phone, and no notes from the shop.",
          properties: {
            orderNumber: { type: "string", example: "CS-261203-0001" },
            status: { type: "string", enum: [...ORDER_STATUSES] },
            placedAt: { type: "string", format: "date-time" },
            history: {
              type: "array",
              description: "Each status the order reached and when, oldest first.",
              items: { type: "object", properties: { status: { type: "string", enum: [...ORDER_STATUSES] }, at: { type: "string", format: "date-time" } } },
            },
            firstName: { type: "string", example: "Sita" },
            deliveryArea: { type: "string", description: "The delivery zone only, never the address.", example: "Inside Kathmandu Valley" },
            paymentMethod: { type: "string", enum: [...PAYMENT_METHOD_VALUES] },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  slug: { type: "string" },
                  colour: { type: "string" },
                  size: { type: "string" },
                  quantity: { type: "integer" },
                  unitPrice: { type: "number" },
                  image: ref("ProductImage"),
                },
              },
            },
            subtotal: { type: "number" },
            deliveryFee: { type: "number" },
            discount: { type: "number", description: "Absent when there's none." },
            total: { type: "number" },
          },
        },
      },
    },
  };
}
