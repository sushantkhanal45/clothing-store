import "server-only";
import { IMAGES } from "@/constants/images";
import { ROUTES } from "@/constants/routes";
import type { HomepageConfiguration } from "@/features/home/models/homepage.model";
import { storeConfig } from "./store.config";

/**
 * CLIENT SETTINGS: homepage sections, in display order (the footer's delivery and payment strip follows the last one).
 * Set `enabled: false` to hide a section; edit headings, copy, product sources and limits here.
 * Photos come from IMAGES (src/constants/images.ts). Leave a photo out to show the drawn fallback (`art`).
 */

const instagramProfile = storeConfig.social.instagram ?? "";

export const homepageConfig: HomepageConfiguration = {
  sections: [
    {
      id: "hero",
      type: "hero",
      enabled: true,
      heading: "New season clothing, delivered across Nepal",
      interval: 6,
      slides: [
        {
          id: "winter",
          tone: "inverse",
          eyebrow: "Winter 2026 Collection",
          title: "Layers for the valley cold",
          subtitle: "Soft knits, linen and wool blends, cut for Kathmandu winters. New pieces every week.",
          primaryCta: { label: "Shop new arrivals", href: ROUTES.collection("new-arrivals") },
          secondaryCta: { label: "Explore women", href: ROUTES.category("women") },
          visual: {
            kind: "photo",
            media: {
              desktopUrl: IMAGES.campaigns.heroDesktop,
              mobileUrl: IMAGES.campaigns.heroMobile,
              alt: "Woman in a fur hat and dark winter coat against a snowy sky",
              art: [
                { kind: "dress", colour: "#E9DCCB" },
                { kind: "jacket", colour: "#191919" },
                { kind: "hoodie", colour: "#C9A487" },
              ],
            },
          },
        },
        {
          id: "wedding",
          tone: "editorial",
          eyebrow: "Wedding season",
          title: "Dressed for every ceremony",
          subtitle: "Lehengas, saris and kurta sets in rich reds and golds, for the Mangsir and Magh weddings.",
          primaryCta: { label: "Shop ethnic wear", href: ROUTES.category("women-ethnic-wear") },
          secondaryCta: { label: "The festive edit", href: ROUTES.collection("festive") },
          visual: {
            kind: "photo",
            media: {
              desktopUrl: IMAGES.lifestyle.bridalLehenga,
              alt: "Bride in a red and gold embroidered lehenga with traditional jewellery",
              focus: "50% 24%",
              art: [{ kind: "kurta", colour: "#8E1F2B" }, { kind: "shawl", colour: "#C9A15A" }],
            },
          },
        },
        {
          // Shows the three newest arrivals; each opens its product page.
          id: "new-in",
          tone: "surface",
          eyebrow: "New this week",
          title: "Fresh drops, every Friday",
          subtitle: "Just landed from our Kathmandu tailors. Tap a piece to see it up close.",
          primaryCta: { label: "See what's new", href: ROUTES.collection("new-arrivals") },
          secondaryCta: { label: "Shop everything", href: ROUTES.shop },
          visual: { kind: "products", source: { kind: "flag", flag: "newArrival" } },
        },
      ],
    },
    {
      id: "new-arrivals",
      type: "product-rail",
      enabled: true,
      eyebrow: "Just landed",
      heading: "New arrivals",
      source: { kind: "flag", flag: "newArrival" },
      limit: 8,
      layout: "carousel",
      viewAll: { label: "View all", href: ROUTES.collection("new-arrivals") },
    },
    {
      id: "categories",
      type: "category-tiles",
      enabled: true,
      heading: "Shop by category",
      viewAll: { label: "View all", href: ROUTES.shop },
      tiles: [
        { label: "Women", href: ROUTES.category("women"), image: IMAGES.products.pleatedWideLegTrousers },
        { label: "Men", href: ROUTES.category("men"), image: IMAGES.products.glossPufferJacket },
        { label: "Ethnic Wear", href: ROUTES.category("women-ethnic-wear"), image: IMAGES.lifestyle.bridalLehenga },
        { label: "Kids", href: ROUTES.category("kids"), image: IMAGES.lifestyle.kidsYellowSundress },
        { label: "Footwear", href: ROUTES.category("footwear"), image: IMAGES.products.suedeChelseaBoots },
        { label: "Accessories", href: ROUTES.category("accessories"), image: IMAGES.products.leatherCrossbodyBag },
      ],
    },
    {
      id: "best-sellers",
      type: "product-rail",
      enabled: true,
      eyebrow: "Customer favourites",
      heading: "Best sellers",
      source: { kind: "flag", flag: "bestSeller" },
      limit: 4,
      layout: "grid",
      viewAll: { label: "View all", href: ROUTES.collection("best-sellers") },
    },
    {
      // Offers showcase: sale items glide right to left over a Himalayan landscape; each one opens its product page.
      id: "special-offers",
      type: "offer-carousel",
      enabled: true,
      eyebrow: "Special offers",
      heading: "Deals worth the trip",
      subheading: "Handpicked pieces at their best prices this season.",
      background: { url: IMAGES.campaigns.himalayaOffers, alt: "Snow-capped Himalayan peaks above green hills" },
      source: { kind: "flag", flag: "onSale" },
      limit: 16,
      viewAll: { label: "View all offers", href: ROUTES.collection("sale") },
      departmentFilter: true,
    },
    {
      id: "trending",
      type: "product-rail",
      enabled: true,
      eyebrow: "What everyone's wearing",
      heading: "Trending now",
      source: { kind: "flag", flag: "trending" },
      limit: 8,
      layout: "carousel",
      viewAll: { label: "View all", href: ROUTES.collection("trending") },
    },
    {
      id: "shop-the-look",
      type: "shop-the-look",
      enabled: true,
      eyebrow: "Shop the look",
      heading: "Weekend in Kathmandu",
      media: {
        desktopUrl: IMAGES.campaigns.shopTheLook,
        alt: "Outfit: olive utility jacket over a white tee with light denim jeans",
        art: [{ kind: "jacket", colour: "#6B6A45" }, { kind: "trousers", colour: "#232323" }, { kind: "bag", colour: "#B07A4E" }],
      },
      // Hotspot positions are percentages of the photo.
      items: [
        { productSlug: "cropped-utility-jacket", x: 68, y: 62 },
        { productSlug: "straight-fit-denim-jeans", x: 48, y: 95 },
      ],
    },
    {
      id: "featured-festive",
      type: "featured-collection",
      enabled: true,
      eyebrow: "Featured collection",
      heading: "The Festive Edit",
      body: "Saris, kurtas, shawls and satin. Dressing for Dashain, Tihar and every family gathering in between.",
      cta: { label: "Shop the edit", href: ROUTES.collection("festive") },
      media: {
        desktopUrl: IMAGES.campaigns.festiveEdit,
        alt: "Woman in a red and gold sari with traditional jewellery",
        art: [{ kind: "kurta", colour: "#6E2633" }, { kind: "shawl", colour: "#BF9468" }],
      },
      source: { kind: "flag", flag: "featured" },
      limit: 4,
    },
    {
      id: "winter-campaign",
      type: "campaign-banner",
      enabled: true,
      tone: "inverse",
      label: "Up to 25% off",
      eyebrow: "Limited time",
      heading: "Winter layers sale",
      body: "Puffers, overshirts and fleece, marked down for the season. Ends 15 December.",
      cta: { label: "Shop the sale", href: ROUTES.collection("sale") },
      media: {
        desktopUrl: IMAGES.campaigns.winterSale,
        alt: "Woman in a white puffer jacket laughing in a snowy forest",
        art: [{ kind: "jacket", colour: "#A4502C" }, { kind: "hoodie", colour: "#3B3B3D" }],
      },
    },
    {
      id: "instagram",
      type: "instagram",
      enabled: true,
      heading: "Seen on Instagram",
      profileUrl: instagramProfile,
      posts: [
        { href: instagramProfile, alt: "Cream knit sweater", image: IMAGES.lifestyle.knitSweater },
        { href: instagramProfile, alt: "Floral summer dress", image: IMAGES.lifestyle.summerFloralDress },
        { href: instagramProfile, alt: "Red and gold sari for the festive season", image: IMAGES.campaigns.festiveEdit },
        { href: instagramProfile, alt: "Tan suede chelsea boots", image: IMAGES.products.suedeChelseaBoots },
        { href: instagramProfile, alt: "Champagne satin skirt styled for evening", image: IMAGES.products.satinSlipSkirt },
        { href: instagramProfile, alt: "Charcoal fleece hoodie on a sunny day", image: IMAGES.products.heavyweightFleeceHoodie },
      ],
    },
    {
      id: "brand-story",
      type: "brand-story",
      enabled: false,
      eyebrow: "Our story",
      heading: "Made in the valley",
      body: "Clothing Store started in a small Kathmandu workshop. Every piece is cut and finished by local tailors.",
      cta: { label: "About us", href: ROUTES.about },
    },
  ],
};
