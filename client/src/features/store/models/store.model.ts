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
};

/** Delivery pricing. Kathmandu Valley is one zone, the rest of Nepal another. */
export type DeliverySettings = {
  insideValleyFee: number;
  outsideValleyFee: number;
  /** Orders at or above this subtotal ship free inside the valley. */
  freeInsideValleyOver: number;
  insideValleyTime: string;
  outsideValleyTime: string;
};

export type Store = {
  name: string;
  /** Prefix for order numbers, e.g. "CS" gives CS-261130-4821. */
  orderPrefix: string;
  tagline: string;
  announcements: string[];
  /** Quick search chips shown when the search island opens. */
  popularSearches: string[];
  navigation: NavItem[];
  social: SocialChannels;
  contact: { phone: string; email: string; address: string; hours: string; mapUrl?: string };
  delivery: DeliverySettings;
};
