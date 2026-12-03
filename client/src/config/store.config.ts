import "server-only";
import { storeSettings, type DeliverySettings, type PaymentMethod } from "@clothing-store/shared";
import { ROUTES } from "@/constants/routes";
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
 * CLIENT SETTINGS: edit this file when setting up a new client.
 *
 * Store name, tagline, announcements, quick searches, social links, contact details
 * and navigation menus. Brand colours live at the top of src/app/globals.css;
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
  navigation: [
    { label: "New Arrivals", href: ROUTES.collection("new-arrivals") },
    {
      label: "Women",
      href: ROUTES.category("women"),
      groups: [
        {
          title: "Clothing",
          links: [
            { label: "Tops", href: ROUTES.category("women-tops") },
            { label: "T-shirts", href: ROUTES.category("women-t-shirts") },
            { label: "Shirts", href: ROUTES.category("women-shirts") },
            { label: "Dresses", href: ROUTES.category("women-dresses") },
            { label: "Jeans", href: ROUTES.category("women-jeans") },
            { label: "Trousers", href: ROUTES.category("women-trousers") },
          ],
        },
        {
          title: "More",
          links: [
            { label: "Skirts", href: ROUTES.category("women-skirts") },
            { label: "Jackets", href: ROUTES.category("women-jackets") },
            { label: "Hoodies", href: ROUTES.category("women-hoodies") },
            { label: "Ethnic Wear", href: ROUTES.category("women-ethnic-wear") },
            { label: "Activewear", href: ROUTES.category("women-activewear") },
          ],
        },
      ],
      promo: { eyebrow: "Festive edit", title: "Kurta sets for Dashain & Tihar", href: ROUTES.collection("festive"), tone: "editorial" },
    },
    {
      label: "Men",
      href: ROUTES.category("men"),
      groups: [
        {
          title: "Clothing",
          links: [
            { label: "T-shirts", href: ROUTES.category("men-t-shirts") },
            { label: "Shirts", href: ROUTES.category("men-shirts") },
            { label: "Jeans", href: ROUTES.category("men-jeans") },
            { label: "Trousers", href: ROUTES.category("men-trousers") },
            { label: "Shorts", href: ROUTES.category("men-shorts") },
          ],
        },
        {
          title: "More",
          links: [
            { label: "Jackets", href: ROUTES.category("men-jackets") },
            { label: "Hoodies", href: ROUTES.category("men-hoodies") },
            { label: "Ethnic Wear", href: ROUTES.category("men-ethnic-wear") },
            { label: "Activewear", href: ROUTES.category("men-activewear") },
          ],
        },
      ],
      promo: { eyebrow: "Winter layers", title: "Jackets & hoodies, up to 20% off", href: ROUTES.collection("winter"), tone: "inverse" },
    },
    {
      label: "Kids",
      href: ROUTES.category("kids"),
      groups: [
        {
          title: "Shop kids",
          links: [
            { label: "Boys", href: ROUTES.category("kids-boys") },
            { label: "Girls", href: ROUTES.category("kids-girls") },
            { label: "Baby Clothing", href: ROUTES.category("kids-baby") },
            { label: "School Wear", href: ROUTES.category("kids-school-wear") },
            { label: "Kids Sets", href: ROUTES.category("kids-sets") },
          ],
        },
      ],
      promo: { eyebrow: "New in", title: "Soft cotton co-ords", href: ROUTES.category("kids-sets"), tone: "surface" },
    },
    {
      label: "Footwear",
      href: ROUTES.category("footwear"),
      groups: [
        {
          title: "Shoes",
          links: [
            { label: "Sneakers", href: ROUTES.category("footwear-sneakers") },
            { label: "Casual Shoes", href: ROUTES.category("footwear-casual") },
            { label: "Formal Shoes", href: ROUTES.category("footwear-formal") },
            { label: "Sandals", href: ROUTES.category("footwear-sandals") },
            { label: "Boots", href: ROUTES.category("footwear-boots") },
          ],
        },
      ],
    },
    {
      label: "Accessories",
      href: ROUTES.category("accessories"),
      groups: [
        {
          title: "Accessories",
          links: [
            { label: "Bags", href: ROUTES.category("accessories-bags") },
            { label: "Belts", href: ROUTES.category("accessories-belts") },
            { label: "Caps", href: ROUTES.category("accessories-caps") },
            { label: "Wallets", href: ROUTES.category("accessories-wallets") },
            { label: "Sunglasses", href: ROUTES.category("accessories-sunglasses") },
            { label: "Watches", href: ROUTES.category("accessories-watches") },
          ],
        },
      ],
    },
    { label: "Sale", href: ROUTES.collection("sale"), emphasis: "sale" },
  ],
};
