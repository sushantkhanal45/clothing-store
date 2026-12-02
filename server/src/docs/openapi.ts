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
import { createOrderSchema, IDEMPOTENCY_HEADER, ORDER_STATUSES } from "@clothing-store/shared";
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
          description: "Products with availability ACTIVE, OUT_OF_STOCK or COMING_SOON, newest first. Drafts and archived products are never returned.",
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
