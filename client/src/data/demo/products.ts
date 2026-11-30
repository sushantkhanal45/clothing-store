import "server-only";
import { IMAGES } from "@/constants/images";
import type {
  GarmentKind,
  MerchandisingFlag,
  ProductAvailability,
  ProductColour,
  ProductImage,
  ProductSummary,
} from "@/features/catalog/models/product.model";

/**
 * Demo catalogue for the sample storefront (source: DEMO).
 * Replaced by the client's real catalogue once their products are imported and published.
 * Each product's first colour matches its photo.
 */

const C = {
  sand: { name: "Sand", hex: "#D8C6A8" },
  white: { name: "White", hex: "#F4F2EE" },
  olive: { name: "Olive", hex: "#6B6A45" },
  black: { name: "Black", hex: "#232323" },
  mustard: { name: "Mustard", hex: "#E2A60F" },
  brown: { name: "Cocoa", hex: "#7A563F" },
  charcoal: { name: "Charcoal", hex: "#3B3B3D" },
  oat: { name: "Oat", hex: "#DCCFBC" },
  indigo: { name: "Indigo", hex: "#2F3E5C" },
  lightWash: { name: "Light Wash", hex: "#8EA3BF" },
  cream: { name: "Cream", hex: "#EDE3D1" },
  tan: { name: "Tan", hex: "#B07A4E" },
  sky: { name: "Sky", hex: "#9CC3DD" },
  pink: { name: "Blush", hex: "#F3C1C6" },
  camel: { name: "Camel", hex: "#BF9468" },
  navy: { name: "Navy", hex: "#24324A" },
  champagne: { name: "Champagne", hex: "#E3CFAE" },
  rust: { name: "Rust", hex: "#A4502C" },
  lavender: { name: "Lavender", hex: "#B9ADC6" },
  royal: { name: "Royal Blue", hex: "#2C4E9A" },
  green: { name: "Green", hex: "#3F8F4E" },
  floral: { name: "Black Floral", hex: "#2E3328" },
  tieDye: { name: "Black Tie-Dye", hex: "#4A4A4A" },
} satisfies Record<string, ProductColour>;

const APPAREL = ["XS", "S", "M", "L", "XL"];
const MENS = ["S", "M", "L", "XL", "XXL"];
const KIDS = ["2-3Y", "4-5Y", "6-7Y", "8-9Y"];
const SHOES = ["38", "39", "40", "41", "42", "43"];
const ONE_SIZE = ["One Size"];

type Seed = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  category: [slug: string, name: string];
  /** Drawn fallback used when there's no photo. */
  kind: GarmentKind;
  /** Photo path from IMAGES (src/constants/images.ts). */
  photo?: string;
  price: number;
  original?: number;
  colours: ProductColour[];
  sizes: string[];
  flags?: MerchandisingFlag[];
  availability?: ProductAvailability;
  tags?: string[];
};

function imagesFor(seed: Seed): ProductImage[] {
  const [primary, secondary] = seed.colours;
  if (seed.photo) return [{ url: seed.photo, alt: `${seed.name} in ${primary!.name}` }];
  return [
    { alt: `${seed.name} in ${primary!.name}, front view`, art: { kind: seed.kind, colour: primary!.hex } },
    {
      alt: `${seed.name} in ${(secondary ?? primary)!.name}, back view`,
      art: { kind: seed.kind, colour: (secondary ?? primary)!.hex, view: "back" },
    },
  ];
}

function build(seed: Seed, index: number): ProductSummary {
  const flagSet = new Set(seed.flags ?? []);
  return {
    id: seed.id,
    slug: seed.slug,
    sku: seed.sku,
    name: seed.name,
    brand: "Kapada Studio",
    categorySlug: seed.category[0],
    categoryName: seed.category[1],
    sellingPrice: seed.price,
    originalPrice: seed.original,
    images: imagesFor(seed),
    colours: seed.colours,
    sizes: seed.sizes,
    variants: seed.colours.flatMap((colour, ci) =>
      seed.sizes.map((size, si) => ({
        id: `${seed.id}-${ci}-${si}`,
        sku: `${seed.sku}-${colour.name.slice(0, 3).toUpperCase()}-${size.replace(/\s/g, "")}`,
        size,
        colour: colour.name,
        // Deterministic stock so the demo is stable; edge sizes run low.
        stock: seed.availability === "OUT_OF_STOCK" ? 0 : si === 0 || si === seed.sizes.length - 1 ? 2 : 8,
      })),
    ),
    availability: seed.availability ?? "ACTIVE",
    source: "DEMO",
    flags: {
      newArrival: flagSet.has("newArrival"),
      bestSeller: flagSet.has("bestSeller"),
      trending: flagSet.has("trending"),
      featured: flagSet.has("featured"),
      onSale: flagSet.has("onSale") || Boolean(seed.original && seed.original > seed.price),
    },
    tags: seed.tags ?? [],
    createdAt: publishedDate(seed, index),
  };
}

const P = IMAGES.products;

const seeds: Seed[] = [
  {
    id: "p01", name: "Relaxed Linen Shirt", slug: "relaxed-linen-shirt", sku: "KS-MSH-001",
    category: ["men-shirts", "Shirts"], kind: "shirt", photo: P.relaxedLinenShirt, price: 2450, original: 2950,
    colours: [C.navy, C.sand, C.white], sizes: MENS, flags: ["newArrival", "trending"], tags: ["linen", "summer"],
  },
  {
    id: "p02", name: "Pleated Wide-Leg Trousers", slug: "pleated-wide-leg-trousers", sku: "KS-WTR-002",
    category: ["women-trousers", "Trousers"], kind: "trousers", photo: P.pleatedWideLegTrousers, price: 3200,
    colours: [C.olive, C.black], sizes: APPAREL, flags: ["newArrival", "featured"], tags: ["workwear"],
  },
  {
    id: "p03", name: "Chikankari Cotton Kurta", slug: "chikankari-cotton-kurta", sku: "KS-WEW-003",
    category: ["women-ethnic-wear", "Ethnic Wear"], kind: "kurta", photo: P.chikankariCottonKurta, price: 4850,
    colours: [C.white, C.pink], sizes: APPAREL, flags: ["bestSeller", "featured"], tags: ["festive", "kurta"],
  },
  {
    id: "p04", name: "Tie-Dye Oversized Tee", slug: "tie-dye-oversized-tee", sku: "KS-MTS-004",
    category: ["men-t-shirts", "T-shirts"], kind: "tshirt", photo: P.tieDyeOversizedTee, price: 1290, original: 1590,
    colours: [C.tieDye, C.white], sizes: MENS, flags: ["trending", "bestSeller"], tags: ["streetwear", "graphic"],
  },
  {
    id: "p05", name: "Ribbed Knit Midi Dress", slug: "ribbed-knit-midi-dress", sku: "KS-WDR-005",
    category: ["women-dresses", "Dresses"], kind: "dress", photo: P.ribbedKnitMidiDress, price: 3650,
    colours: [C.lavender, C.black], sizes: APPAREL, flags: ["newArrival", "trending"], tags: ["knit"],
  },
  {
    id: "p06", name: "Heavyweight Fleece Hoodie", slug: "heavyweight-fleece-hoodie", sku: "KS-MHD-006",
    category: ["men-hoodies", "Hoodies"], kind: "hoodie", photo: P.heavyweightFleeceHoodie, price: 3450,
    colours: [C.charcoal, C.oat], sizes: MENS, flags: ["bestSeller"], tags: ["winter"],
  },
  {
    id: "p07", name: "Straight-Fit Denim Jeans", slug: "straight-fit-denim-jeans", sku: "KS-WJN-007",
    category: ["women-jeans", "Jeans"], kind: "trousers", photo: P.straightFitDenimJeans, price: 2990,
    colours: [C.indigo, C.lightWash], sizes: APPAREL, flags: ["bestSeller"], tags: ["denim"],
  },
  {
    id: "p08", name: "Cropped Utility Jacket", slug: "cropped-utility-jacket", sku: "KS-WJK-008",
    category: ["women-jackets", "Jackets"], kind: "jacket", photo: P.croppedUtilityJacket, price: 4200, original: 5250,
    colours: [C.olive, C.black], sizes: APPAREL, flags: ["trending"], tags: ["winter", "layering"],
  },
  {
    id: "p09", name: "Everyday Chunky Sneakers", slug: "everyday-chunky-sneakers", sku: "KS-FSN-009",
    category: ["footwear-sneakers", "Sneakers"], kind: "sneaker", photo: P.everydayChunkySneakers, price: 4500,
    colours: [C.cream, C.black], sizes: SHOES, flags: ["newArrival", "bestSeller"],
  },
  {
    id: "p10", name: "Leather Crossbody Bag", slug: "leather-crossbody-bag", sku: "KS-ABG-010",
    category: ["accessories-bags", "Bags"], kind: "bag", photo: P.leatherCrossbodyBag, price: 3800,
    colours: [C.tan, C.black], sizes: ONE_SIZE, flags: ["featured", "trending"],
  },
  {
    id: "p11", name: "Kids Cotton Tee", slug: "kids-cotton-tee", sku: "KS-KST-011",
    category: ["kids-sets", "Kids Sets"], kind: "tshirt", photo: P.kidsCottonTee, price: 950,
    colours: [C.white, C.sky], sizes: KIDS, flags: ["newArrival"],
  },
  {
    id: "p12", name: "Floral Print Shawl", slug: "floral-print-shawl", sku: "KS-WEW-012",
    category: ["women-ethnic-wear", "Ethnic Wear"], kind: "shawl", photo: P.floralPrintShawl, price: 5500, original: 6200,
    colours: [C.floral, C.camel], sizes: ONE_SIZE, flags: ["bestSeller", "featured"], tags: ["festive", "winter"],
  },
  {
    id: "p13", name: "Piqué Polo Shirt", slug: "pique-polo-shirt", sku: "KS-MTS-013",
    category: ["men-t-shirts", "T-shirts"], kind: "tshirt", photo: P.piquePoloShirt, price: 1850,
    colours: [C.white, C.navy], sizes: MENS, flags: ["newArrival"],
  },
  {
    id: "p14", name: "Suede Chelsea Boots", slug: "suede-chelsea-boots", sku: "KS-FBT-014",
    category: ["footwear-boots", "Boots"], kind: "boot", photo: P.suedeChelseaBoots, price: 6200,
    colours: [C.tan, C.black], sizes: SHOES, flags: ["featured"], availability: "COMING_SOON",
  },
  {
    id: "p15", name: "Washed Cotton Cap", slug: "washed-cotton-cap", sku: "KS-ACP-015",
    category: ["accessories-caps", "Caps"], kind: "cap", photo: P.washedCottonCap, price: 850, original: 990,
    colours: [C.mustard, C.black], sizes: ONE_SIZE, flags: ["trending"],
  },
  {
    id: "p16", name: "Satin Slip Skirt", slug: "satin-slip-skirt", sku: "KS-WSK-016",
    category: ["women-skirts", "Skirts"], kind: "skirt", photo: P.satinSlipSkirt, price: 2350, original: 2800,
    colours: [C.champagne, C.black], sizes: APPAREL, flags: ["trending", "featured"], tags: ["festive"],
  },
  {
    id: "p17", name: "Gloss Puffer Jacket", slug: "gloss-puffer-jacket", sku: "KS-MJK-017",
    category: ["men-jackets", "Jackets"], kind: "jacket", photo: P.glossPufferJacket, price: 5900, original: 7400,
    colours: [C.black, C.rust], sizes: MENS, flags: ["bestSeller"], tags: ["winter"],
  },
  {
    id: "p18", name: "Brushed Cotton Overshirt", slug: "brushed-cotton-overshirt", sku: "KS-MSH-018",
    category: ["men-shirts", "Shirts"], kind: "shirt", photo: P.brushedCottonOvershirt, price: 3900,
    colours: [C.brown, C.charcoal], sizes: MENS, flags: ["newArrival"], availability: "OUT_OF_STOCK",
  },
  {
    id: "p19", name: "Men's Cotton Kurta Set", slug: "mens-cotton-kurta-set", sku: "KS-MEW-019",
    category: ["men-ethnic-wear", "Ethnic Wear"], kind: "kurta", photo: P.mensCottonKurtaSet, price: 3950,
    colours: [C.royal, C.white], sizes: MENS, flags: ["trending"], tags: ["festive", "kurta"],
  },
  {
    id: "p20", name: "Corduroy Collar Denim Jacket", slug: "corduroy-collar-denim-jacket", sku: "KS-WJK-020",
    category: ["women-jackets", "Jackets"], kind: "jacket", photo: P.corduroyCollarDenimJacket, price: 4600, original: 5400,
    colours: [C.indigo, C.lightWash], sizes: APPAREL, flags: ["trending"], tags: ["denim", "layering"],
  },
  {
    id: "p21", name: "Cargo Joggers", slug: "cargo-joggers", sku: "KS-MTR-021",
    category: ["men-trousers", "Trousers"], kind: "trousers", photo: P.cargoJoggers, price: 2100, original: 2600,
    colours: [C.black, C.olive], sizes: MENS, tags: ["streetwear", "loungewear"],
  },
  {
    id: "p22", name: "Canvas Market Tote", slug: "canvas-market-tote", sku: "KS-ABG-022",
    category: ["accessories-bags", "Bags"], kind: "bag", photo: P.canvasMarketTote, price: 1450, original: 1800,
    colours: [C.sand, C.black], sizes: ONE_SIZE,
  },
  {
    id: "p23", name: "Floral Wrap Dress", slug: "floral-wrap-dress", sku: "KS-WDR-023",
    category: ["women-dresses", "Dresses"], kind: "dress", photo: P.floralWrapDress, price: 3300,
    colours: [C.cream, C.navy], sizes: APPAREL, flags: ["trending"], tags: ["floral", "summer"],
  },
  {
    id: "p24", name: "Canvas High-Top Sneakers", slug: "canvas-high-top-sneakers", sku: "KS-FSN-024",
    category: ["footwear-sneakers", "Sneakers"], kind: "sneaker", photo: P.canvasHighTopSneakers, price: 2800, original: 3400,
    colours: [C.green, C.white], sizes: SHOES,
  },
];

/** Deterministic demo dates: new arrivals in the last two weeks, everything else 1–4 months ago. */
function publishedDate(seed: Seed, index: number): string {
  const daysAgo = seed.flags?.includes("newArrival") ? 1 + (index % 14) : 30 + index * 4;
  return new Date(Date.UTC(2026, 10, 30 - daysAgo)).toISOString();
}

export const demoProducts: ProductSummary[] = seeds.map(build);
