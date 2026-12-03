import type { DeliverySettings, Department, PaymentMethod } from "@clothing-store/shared";

/** Storefront configuration: one store per deployment, customised per client. */

export type NavLink = { label: string; href: string };

export type NavGroup = { title: string; links: NavLink[] };

export type NavItem = {
  label: string;
  href: string;
  /** Visual emphasis: "sale" renders in the sale colour. */
  emphasis?: "sale";
  groups?: NavGroup[];
  promo?: { eyebrow: string; title: string; href: string; tone: "editorial" | "inverse" | "surface" };
};

export type SocialChannels = {
  /** Full links. WhatsApp uses a wa.me link (https://wa.me/<number> once the client has one). */
  whatsapp?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  youtube?: string;
};

export type Store = {
  name: string;
  tagline: string;
  /** Rotating messages in the strip above the header (see Announcement). */
  announcements: Announcement[];
  /** Quick search chips shown when the search island opens. */
  popularSearches: string[];
  /** The menu: New Arrivals, the visible departments and their categories, Sale (see buildNavigation). */
  navigation: NavItem[];
  /** Departments and their categories as set in the admin (hidden ones too), or DEFAULT_CATEGORIES. */
  categories: Department[];
  social: SocialChannels;
  contact: { phone: string; email: string; address: string; hours: string; mapUrl?: string };
  /** Delivery fees and times: saved in the admin (Settings › Delivery & payment), else storeSettings in @clothing-store/shared. The API charges the same. */
  delivery: DeliverySettings;
  /** Ways customers may pay at checkout, in display order. Set in the same place. */
  paymentMethods: PaymentMethod[];
};

/** One message in the announcement bar. */
export type Announcement = {
  text: string;
  /** Optional: makes the message a link (e.g. to a sale collection). */
  href?: string;
};
