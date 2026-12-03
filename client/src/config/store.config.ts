import "server-only";
import { DEFAULT_CATEGORIES, storeSettings, type DeliverySettings, type PaymentMethod } from "@clothing-store/shared";
import { ROUTES } from "@/constants/routes";
import { buildNavigation, type MenuConfig } from "@/features/store/lib/navigation";
import type { Announcement, Store } from "@/features/store/models/store.model";
import { formatNPR } from "@/lib/money";
import { socialLinks } from "./social.config";

/**
 * Announcement bar: rotates every few seconds. Add `href` to make a message a link.
 * The free delivery and cash on delivery messages follow the admin's Settings › Delivery & payment,
 * and are left out while the store doesn't offer them.
 */
export function storeAnnouncements(delivery: DeliverySettings, paymentMethods: PaymentMethod[]): Announcement[] {
  return [
    ...(delivery.freeInsideValleyOver === null ? [] : [{ text: `Free delivery in Kathmandu Valley over ${formatNPR(delivery.freeInsideValleyOver)}` }]),
    ...(paymentMethods.includes("cod") ? [{ text: "Cash on delivery available across Nepal" }] : []),
    { text: "Order on WhatsApp: we reply within minutes" },
  ];
}

/**
 * The menu around the departments. The departments and their categories are set in the admin
 * (Categories) and start as DEFAULT_CATEGORIES in @clothing-store/shared. A promo card shows in
 * a department's drop-down while that department (and the category it links to) is shown.
 */
export const menuConfig: MenuConfig = {
  start: [{ label: "New Arrivals", href: ROUTES.collection("new-arrivals") }],
  end: [{ label: "Sale", href: ROUTES.collection("sale"), emphasis: "sale" }],
  promos: {
    women: { eyebrow: "Festive edit", title: "Kurta sets for Dashain & Tihar", href: ROUTES.collection("festive"), tone: "editorial" },
    men: { eyebrow: "Winter layers", title: "Jackets & hoodies, up to 20% off", href: ROUTES.collection("winter"), tone: "inverse" },
    kids: { eyebrow: "New in", title: "Soft cotton co-ords", href: ROUTES.category("kids-sets"), tone: "surface" },
  },
};

/**
 * CLIENT SETTINGS: edit this file when setting up a new client.
 *
 * Store name, tagline, announcements, quick searches, social links, contact details
 * and the menu's extras. Brand colours live at the top of src/app/globals.css;
 * homepage sections live in ./homepage.config.ts.
 */
export const storeConfig: Store = {
  name: "Clothing Store",
  tagline: "Everyday fashion, made for Kathmandu.",
  announcements: storeAnnouncements(storeSettings.delivery, storeSettings.paymentMethods),
  popularSearches: ["Kurta set", "Jeans", "Hoodie", "Linen shirt", "Sneakers", "Festive"],
  social: socialLinks, // edit in ./social.config.ts
  contact: {
    phone: "+977 980-0000000",
    email: "hello@example.com",
    address: "Kathmandu, Nepal",
    hours: "Sunday to Friday, 10 am to 7 pm",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Kathmandu%2C+Nepal",
  },
  // Starting delivery fees and ways to pay (shared/src/store-settings.ts), until the owner saves their own in Settings.
  delivery: storeSettings.delivery,
  paymentMethods: storeSettings.paymentMethods,
  navigation: buildNavigation(DEFAULT_CATEGORIES, menuConfig),
  categories: DEFAULT_CATEGORIES,
};
