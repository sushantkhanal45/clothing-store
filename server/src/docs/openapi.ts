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
import { createOrderSchema, IDEMPOTENCY_HEADER, ORDER_STATUSES, updateAdminSettingsSchema, updateOrderStatusSchema } from "@clothing-store/shared";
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

const orderNumberParameter = {
  name: "orderNumber",
  in: "path",
  required: true,
  schema: { type: "string", pattern: "^[A-Z0-9]+-\d{6}-\d{4,}$" },
  example: "CS-261202-0001",
};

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
      ].join("\n"),
    },
    servers: [{ url: "/api/v1", description: "This server" }],
    tags: [
      { name: "Health", description: "Is the API up, and is the database connected?" },
      { name: "Products", description: "Public catalogue (published products only)." },
      { name: "Orders", description: "Guest checkout." },
      { name: "Admin auth", description: "Admin sign-in, sign-out and current admin." },
      { name: "Admin orders", description: "View orders and move them through New, Confirmed, Shipped and Delivered (signed-in admins only)." },
      { name: "Admin settings", description: "Store switches, such as hiding the demo products (signed-in admins only)." },
    ],
    paths: {
      "/health": {
        get: {
          tags: ["Health"],
          summary: "Server and database status",
          responses: {
            "200": {
              description: "The API is running.",
              content: json(ref("Health"), { status: "ok", database: "connected", timestamp: "2026-12-02T08:00:00.000Z" }),
            },
          },
        },
      },

      "/products": {
        get: {
          tags: ["Products"],
          summary: "List published products",
          description: "Products with availability ACTIVE, OUT_OF_STOCK or COMING_SOON, newest first. Drafts and archived products are never returned, and demo products (source DEMO) aren't either once an admin hides them in the settings.",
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
            "404": errorResponse("No published product with this slug.", { code: "NOT_FOUND", message: "Product not found" }),
          },
        },
      },

      "/orders": {
        post: {
          tags: ["Orders"],
          summary: "Place a guest order",
          description: [
            "The server re-checks the customer details, availability, stock and prices, then reserves stock and saves the order in one transaction.",
            "",
            "- `unitPrice` is the price the shopper saw. If it no longer matches, the order is refused with `409 CART_CHANGED`.",
            "- Send a new UUID in the `Idempotency-Key` header for each checkout. Repeating the same key returns the first order (`200`) instead of creating another.",
            "- Get real `productId` and `variantId` values from **GET /products**.",
            "- Limited to 20 orders per 10 minutes per IP.",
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
                province: "Bagmati",
                district: "Kathmandu",
                municipality: "Kathmandu Metropolitan City",
                ward: 3,
                tole: "Thamel Marg",
                landmark: "near the temple",
                paymentMethod: "cod",
              },
              items: [{ productId: "PASTE_PRODUCT_ID", variantId: "PASTE_VARIANT_ID", quantity: 1, unitPrice: 2450 }],
            }),
          },
          responses: {
            "201": { description: "Order created.", content: json({ type: "object", properties: { order: ref("PlacedOrder") } }) },
            "200": { description: "Same Idempotency-Key as an earlier request: the first order is returned.", content: json({ type: "object", properties: { order: ref("PlacedOrder") } }) },
            "400": errorResponse("Invalid body, or a missing or invalid Idempotency-Key."),
            "409": {
              description: "Some lines can't be ordered as sent. `details.problems` lists each one.",
              content: json(ref("Error"), {
                error: {
                  code: "CART_CHANGED",
                  message: "Some items in your cart have changed",
                  details: { problems: [{ variantId: "…", name: "Relaxed Linen Shirt", reason: "PRICE_CHANGED", unitPrice: 2450 }] },
                },
              }),
            },
            "429": errorResponse("Too many orders from this IP.", { code: "TOO_MANY_REQUESTS", message: "Too many orders from this connection. Please wait a few minutes." }),
          },
        },
      },

      "/admin/auth/login": {
        post: {
          tags: ["Admin auth"],
          summary: "Sign in",
          description: "On success, sets the `store_admin_token` cookie (HttpOnly, SameSite=Strict, path /api/v1). Limited to 10 attempts per 15 minutes per IP.",
          requestBody: { required: true, content: json(fromZod(loginSchema), { email: "admin@example.com", password: "your-password" }) },
          responses: {
            "200": {
              description: "Signed in. The session cookie is set.",
              headers: { "Set-Cookie": { description: "store_admin_token=…; Path=/api/v1; HttpOnly; SameSite=Strict", schema: { type: "string" } } },
              content: json({ type: "object", properties: { message: { type: "string" }, admin: ref("Admin") } }, { message: "Login successful", admin: { id: "…", name: "Store Owner", email: "admin@example.com" } }),
            },
            "400": errorResponse("Invalid email or missing password."),
            "401": errorResponse("Wrong email or password, or a disabled account.", { code: "UNAUTHORIZED", message: "Invalid email or password" }),
            "429": errorResponse("Too many attempts.", { code: "TOO_MANY_REQUESTS", message: "Too many login attempts. Please try again later." }),
          },
        },
      },
      "/admin/auth/logout": {
        post: {
          tags: ["Admin auth"],
          summary: "Sign out",
          description: "Clears the session cookie. Works whether or not you're signed in.",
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
            "401": errorResponse("Not signed in, the session expired, or the account was disabled.", { code: "UNAUTHORIZED", message: "Please log in to continue" }),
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
            "- **Cancelling** puts every item back in stock, in the same transaction.",
            "- Each change is saved in the order's history with the admin's name and the optional note.",
            "- If someone else changed the order a moment earlier, you get `409`: refresh and try again.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          parameters: [orderNumberParameter],
          requestBody: { required: true, content: json(fromZod(updateOrderStatusSchema), { status: "CONFIRMED", note: "Confirmed on the phone" }) },
          responses: {
            "200": { description: "Updated order.", content: json({ type: "object", properties: { order: ref("AdminOrder") } }) },
            "400": errorResponse("Invalid status or note."),
            "401": errorResponse("Not signed in."),
            "404": errorResponse("No order with this number."),
            "409": errorResponse("Step not allowed, or the order was just changed by someone else.", { code: "CONFLICT", message: "A delivered order can't be marked cancelled" }),
          },
        },
      },

      "/admin/settings": {
        get: {
          tags: ["Admin settings"],
          summary: "Store settings",
          description: "Includes how many published demo and own products there are, so the admin can see what hiding the demo products would leave in the shop.",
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
            "- **showDemoProducts: false** hides the demo catalogue (products with source DEMO) from every public product endpoint, and orders for them are refused as `UNAVAILABLE`. Nothing is deleted: set it back to `true` to show them again.",
          ].join("\n"),
          security: [{ adminSession: [] }],
          requestBody: { required: true, content: json(fromZod(updateAdminSettingsSchema), { showDemoProducts: false }) },
          responses: {
            "200": { description: "The settings after the change.", content: json({ type: "object", properties: { settings: ref("AdminSettings") } }) },
            "400": errorResponse("Nothing to change, or an invalid value."),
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
            status: { type: "string", enum: ["ok"] },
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
          properties: { url: { type: "string", example: "/images/products/relaxed-linen-shirt.jpg" }, alt: { type: "string" } },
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
        AdminOrderSummary: {
          type: "object",
          properties: {
            orderNumber: { type: "string", example: "CS-261202-0001" },
            status: { type: "string", enum: [...ORDER_STATUSES] },
            placedAt: { type: "string", format: "date-time" },
            customerName: { type: "string" },
            phone: { type: "string" },
            district: { type: "string" },
            itemCount: { type: "integer" },
            total: { type: "number" },
            paymentMethod: { type: "string", enum: ["cod", "esewa", "khalti"] },
          },
        },
        AdminSettings: {
          type: "object",
          required: ["showDemoProducts", "demoProductCount", "ownProductCount"],
          properties: {
            showDemoProducts: { type: "boolean", description: "Demo products are shown in the shop." },
            demoProductCount: { type: "integer", description: "Published demo products." },
            ownProductCount: { type: "integer", description: "Published products that aren't demo." },
            updatedAt: { type: "string", format: "date-time" },
            updatedBy: { type: "string", description: "Admin who last changed a setting." },
          },
          example: { showDemoProducts: true, demoProductCount: 30, ownProductCount: 0 },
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
            customer: { type: "object", description: "The validated customer details (phone normalised)." },
            items: { type: "array", items: ref("OrderLine") },
            subtotal: { type: "number" },
            deliveryFee: { type: "number" },
            total: { type: "number" },
          },
        },
      },
    },
  };
}
