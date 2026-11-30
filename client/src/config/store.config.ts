import "server-only";
import type { Store } from "@/features/store/models/store.model";

/**
 * CLIENT SETTINGS: edit this file when setting up a new client.
 *
 * Store name, tagline, announcements, quick searches, social links, contact details
 * and navigation menus. Brand colours live at the top of src/app/globals.css;
 * homepage sections live in ./homepage.config.ts.
 */
export const storeConfig: Store = {
  name: "Kapada Studio",
  tagline: "Everyday fashion, made for Kathmandu.",
  announcements: [
    "Free delivery inside Kathmandu Valley on orders over Rs. 3,000",
    "Cash on delivery available across Nepal",
    "Order on WhatsApp: we reply within minutes",
  ],
  popularSearches: ["Kurta set", "Jeans", "Hoodie", "Linen shirt", "Sneakers", "Festive"],
  social: { whatsapp: "9779800000000", instagram: "kapada.studio", facebook: "kapadastudio" },
  contact: { phone: "+977 980-0000000", email: "hello@example.com", address: "Jhamsikhel, Lalitpur" },
  navigation: [
    { label: "New Arrivals", href: "/collections/new-arrivals" },
    {
      label: "Women",
      href: "/categories/women",
      groups: [
        {
          title: "Clothing",
          links: [
            { label: "Tops", href: "/categories/women-tops" },
            { label: "T-shirts", href: "/categories/women-t-shirts" },
            { label: "Shirts", href: "/categories/women-shirts" },
            { label: "Dresses", href: "/categories/women-dresses" },
            { label: "Jeans", href: "/categories/women-jeans" },
            { label: "Trousers", href: "/categories/women-trousers" },
          ],
        },
        {
          title: "More",
          links: [
            { label: "Skirts", href: "/categories/women-skirts" },
            { label: "Jackets", href: "/categories/women-jackets" },
            { label: "Hoodies", href: "/categories/women-hoodies" },
            { label: "Ethnic Wear", href: "/categories/women-ethnic-wear" },
            { label: "Activewear", href: "/categories/women-activewear" },
          ],
        },
      ],
      promo: { eyebrow: "Festive edit", title: "Kurta sets for Dashain & Tihar", href: "/collections/festive", tone: "editorial" },
    },
    {
      label: "Men",
      href: "/categories/men",
      groups: [
        {
          title: "Clothing",
          links: [
            { label: "T-shirts", href: "/categories/men-t-shirts" },
            { label: "Shirts", href: "/categories/men-shirts" },
            { label: "Jeans", href: "/categories/men-jeans" },
            { label: "Trousers", href: "/categories/men-trousers" },
            { label: "Shorts", href: "/categories/men-shorts" },
          ],
        },
        {
          title: "More",
          links: [
            { label: "Jackets", href: "/categories/men-jackets" },
            { label: "Hoodies", href: "/categories/men-hoodies" },
            { label: "Ethnic Wear", href: "/categories/men-ethnic-wear" },
            { label: "Activewear", href: "/categories/men-activewear" },
          ],
        },
      ],
      promo: { eyebrow: "Winter layers", title: "Jackets & hoodies, up to 20% off", href: "/collections/winter", tone: "inverse" },
    },
    {
      label: "Kids",
      href: "/categories/kids",
      groups: [
        {
          title: "Shop kids",
          links: [
            { label: "Boys", href: "/categories/kids-boys" },
            { label: "Girls", href: "/categories/kids-girls" },
            { label: "Baby Clothing", href: "/categories/kids-baby" },
            { label: "School Wear", href: "/categories/kids-school-wear" },
            { label: "Kids Sets", href: "/categories/kids-sets" },
          ],
        },
      ],
      promo: { eyebrow: "New in", title: "Soft cotton co-ords", href: "/categories/kids-sets", tone: "surface" },
    },
    {
      label: "Footwear",
      href: "/categories/footwear",
      groups: [
        {
          title: "Shoes",
          links: [
            { label: "Sneakers", href: "/categories/footwear-sneakers" },
            { label: "Casual Shoes", href: "/categories/footwear-casual" },
            { label: "Formal Shoes", href: "/categories/footwear-formal" },
            { label: "Sandals", href: "/categories/footwear-sandals" },
            { label: "Boots", href: "/categories/footwear-boots" },
          ],
        },
      ],
    },
    {
      label: "Accessories",
      href: "/categories/accessories",
      groups: [
        {
          title: "Accessories",
          links: [
            { label: "Bags", href: "/categories/accessories-bags" },
            { label: "Belts", href: "/categories/accessories-belts" },
            { label: "Caps", href: "/categories/accessories-caps" },
            { label: "Wallets", href: "/categories/accessories-wallets" },
            { label: "Sunglasses", href: "/categories/accessories-sunglasses" },
            { label: "Watches", href: "/categories/accessories-watches" },
          ],
        },
      ],
    },
    { label: "Sale", href: "/collections/sale", emphasis: "sale" },
  ],
};
