/**
 * Every storefront URL in one place. Use these instead of writing paths by hand,
 * so a route change is a one-line edit.
 */
export const ROUTES = {
  home: "/",
  shop: "/shop",
  search: "/search",
  cart: "/cart",
  checkout: "/checkout",
  orderConfirmation: "/checkout/success",
  /** Shoppers check an order with its number and their phone (there are no accounts). */
  trackOrder: "/track-order",
  trackOrderFor: (orderNumber: string) => `/track-order?order=${encodeURIComponent(orderNumber)}`,
  wishlist: "/wishlist",
  about: "/about",
  contact: "/contact",
  policies: "/policies",
  product: (slug: string) => `/products/${slug}`,
  category: (slug: string) => `/categories/${slug}`,
  collection: (slug: string) => `/collections/${slug}`,
  searchFor: (query: string) => `/search?q=${encodeURIComponent(query)}`,
  /** Header search suggestions as the shopper types (JSON, not a page). */
  searchSuggestions: (query: string) => `/search/suggestions?q=${encodeURIComponent(query)}`,
  /** The next page of a product list, for Load more (JSON, not a page). See lib/more-products.ts. */
  moreProducts: "/shop/more",
} as const;

/** Admin area (own layout, not indexed by search engines). */
export const ADMIN_ROUTES = {
  dashboard: "/admin",
  login: "/admin/login",
  /** Ask for an email with a link to choose a new password. */
  forgotPassword: "/admin/forgot-password",
  /** Where that link goes: /admin/reset-password#token=… */
  resetPassword: "/admin/reset-password",
  orders: "/admin/orders",
  /** Enter an order taken on WhatsApp, by phone, on social media or in the shop. */
  newOrder: "/admin/orders/new",
  order: (orderNumber: string) => `/admin/orders/${orderNumber}`,
  products: "/admin/products",
  newProduct: "/admin/products/new",
  product: (id: string) => `/admin/products/${id}`,
  customers: "/admin/customers",
  categories: "/admin/categories",
  settings: "/admin/settings",
} as const;
