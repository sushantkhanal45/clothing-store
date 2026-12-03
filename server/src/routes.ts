
import { Router } from "express";
import { requireDatabase } from "./core/middleware/require-database.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { adminCollectionRouter } from "./modules/collections/admin-collection.routes.js";
import { collectionRouter } from "./modules/collections/collection.routes.js";
import { adminCategoryRouter } from "./modules/categories/admin-category.routes.js";
import { adminCustomerRouter } from "./modules/customers/admin-customer.routes.js";
import { adminDashboardRouter } from "./modules/dashboard/admin-dashboard.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { adminOrderRouter } from "./modules/orders/admin-order.routes.js";
import { orderRouter } from "./modules/orders/order.routes.js";
import { adminProductRouter } from "./modules/products/admin-product.routes.js";
import { productRouter } from "./modules/products/product.routes.js";
import { adminSettingsRouter } from "./modules/settings/admin-settings.routes.js";
import { storeRouter } from "./modules/settings/store.routes.js";

/**
 * API v1 router.
 * One API instance serves one client store.
 */
export const apiV1Router = Router();

apiV1Router.use("/health", healthRouter);

apiV1Router.use("/products", requireDatabase, productRouter);
// Store name, contact details and social links saved in the admin (null until first saved).
apiV1Router.use("/store", requireDatabase, storeRouter);

// Collections the shop shows: New Arrivals, Sale…
apiV1Router.use("/collections", requireDatabase, collectionRouter);

apiV1Router.use("/orders", requireDatabase, orderRouter);

// Admin authentication requires an available database.
apiV1Router.use("/admin/auth", requireDatabase, authRouter);

// The admin home page: sales, orders to handle and stock to top up (signed-in admins only).
apiV1Router.use("/admin/dashboard", requireDatabase, adminDashboardRouter);

// Admin order management (signed-in admins only).
apiV1Router.use("/admin/orders", requireDatabase, adminOrderRouter);

// Customers, worked out from the orders (signed-in admins only).
apiV1Router.use("/admin/customers", requireDatabase, adminCustomerRouter);

// Product and stock management (signed-in admins only).
apiV1Router.use("/admin/products", requireDatabase, adminProductRouter);

// The shop's departments and categories (signed-in admins only).
apiV1Router.use("/admin/categories", requireDatabase, adminCategoryRouter);

// Collections such as New Arrivals and Sale (signed-in admins only).
apiV1Router.use("/admin/collections", requireDatabase, adminCollectionRouter);

// Store switches, such as hiding the demo products (signed-in admins only).
apiV1Router.use("/admin/settings", requireDatabase, adminSettingsRouter);
