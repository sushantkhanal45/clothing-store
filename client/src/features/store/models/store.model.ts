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
  whatsapp?: string; // country code + number without "+", e.g. 9779800000000
  instagram?: string; // handle without "@"
  facebook?: string; // page username
};

export type Store = {
  name: string;
  tagline: string;
  announcements: string[];
  /** Quick search chips shown when the search island opens. */
  popularSearches: string[];
  navigation: NavItem[];
  social: SocialChannels;
  contact: { phone: string; email: string; address: string };
};
