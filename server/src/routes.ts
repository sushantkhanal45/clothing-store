
import { Router } from "express";

import { requireDatabase } from "./core/middleware/require-database.js";

// Authentication
import { authRouter } from "./modules/auth/auth.routes.js";

// Categories
import { adminCategoryRouter } from "./modules/categories/admin-category.routes.js";

// Collections
import { adminCollectionRouter } from "./modules/collections/admin-collection.routes.js";
import { collectionRouter } from "./modules/collections/collection.routes.js";

// Customers
import { adminCustomerRouter } from "./modules/customers/admin-customer.routes.js";

// Dashboard
import { adminDashboardRouter } from "./modules/dashboard/admin-dashboard.routes.js";

// Health
import { healthRouter } from "./modules/health/health.routes.js";

// Homepage
import { adminHomepageRouter } from "./modules/homepage/admin-homepage.routes.js";
import { homepageRouter } from "./modules/homepage/homepage.routes.js";

// Orders
import { adminOrderRouter } from "./modules/orders/admin-order.routes.js";
import { orderRouter } from "./modules/orders/order.routes.js";

// Products
import { adminProductRouter } from "./modules/products/admin-product.routes.js";
import { productRouter } from "./modules/products/product.routes.js";

// Settings
import { adminSettingsRouter } from "./modules/settings/admin-settings.routes.js";
import { storeRouter } from "./modules/settings/store.routes.js";

/**
 * API v1 router.
 *
 * One API instance serves one clothing store.
 */
export const apiV1Router = Router();

/**
 * Health
 * Public health endpoint.
 */
apiV1Router.use("/health", healthRouter);

/**
 * Public storefront routes
 */

// Products
apiV1Router.use(
  "/products",
  requireDatabase,
  productRouter,
);

// Store information
apiV1Router.use(
  "/store",
  requireDatabase,
  storeRouter,
);

// Homepage configuration
apiV1Router.use(
  "/homepage",
  requireDatabase,
  homepageRouter,
);

// Collections
apiV1Router.use(
  "/collections",
  requireDatabase,
  collectionRouter,
);

// Customer orders and checkout
apiV1Router.use(
  "/orders",
  requireDatabase,
  orderRouter,
);

/**
 * Admin routes
 */

// Admin authentication
apiV1Router.use(
  "/admin/auth",
  requireDatabase,
  authRouter,
);

// Admin dashboard
apiV1Router.use(
  "/admin/dashboard",
  requireDatabase,
  adminDashboardRouter,
);

// Admin order management
apiV1Router.use(
  "/admin/orders",
  requireDatabase,
  adminOrderRouter,
);

// Admin customer management
apiV1Router.use(
  "/admin/customers",
  requireDatabase,
  adminCustomerRouter,
);

// Admin product and inventory management
apiV1Router.use(
  "/admin/products",
  requireDatabase,
  adminProductRouter,
);

// Admin category management
apiV1Router.use(
  "/admin/categories",
  requireDatabase,
  adminCategoryRouter,
);

// Admin collection management
apiV1Router.use(
  "/admin/collections",
  requireDatabase,
  adminCollectionRouter,
);

// Admin homepage management
apiV1Router.use(
  "/admin/homepage",
  requireDatabase,
  adminHomepageRouter,
);

// Admin store settings
apiV1Router.use(
  "/admin/settings",
  requireDatabase,
  adminSettingsRouter,
);
