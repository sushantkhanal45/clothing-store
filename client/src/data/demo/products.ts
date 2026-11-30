import "server-only";
import type {
  GarmentKind,
  MerchandisingFlag,
  ProductAvailability,
  ProductColour,
  ProductSummary,
} from "@/features/catalog/models/product.model";

/**
 * Demo catalogue for the sample storefront (source: DEMO).
 * Replaced by the client's real catalogue once their products are imported and published.
 */

const C = {
  sand: { name: "Sand", hex: "#D8C6A8" },
  white: { name: "White", hex: "#F4F2EE" },
  olive: { name: "Olive", hex: "#6B6A45" },
  black: { name: "Black", hex: "#232323" },
  taupe: { name: "Taupe", hex: "#A89A8A" },
  maroon: { name: "Maroon", hex: "#6E2633" },
  mustard: { name: "Mustard", hex: "#C99A2E" },
  violet: { name: "Violet", hex: "#6D3CCB" },
  brown: { name: "Cocoa", hex: "#7A563F" },
  charcoal: { name: "Charcoal", hex: "#3B3B3D" },
  oat: { name: "Oat", hex: "#DCCFBC" },
  indigo: { name: "Indigo", hex: "#2F3E5C" },
  lightWash: { name: "Light Wash", hex: "#8EA3BF" },
  cream: { name: "Cream", hex: "#EDE3D1" },
  tan: { name: "Tan", hex: "#B07A4E" },
  sky: { name: "Sky", hex: "#9CC3DD" },
  peach: { name: "Peach", hex: "#F2B89A" },
  camel: { name: "Camel", hex: "#BF9468" },
  grey: { name: "Stone Grey", hex: "#9C9A97" },
  navy: { name: "Navy", hex: "#24324A" },
  champagne: { name: "Champagne", hex: "#E3CFAE" },
  rust: { name: "Rust", hex: "#A4502C" },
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
  kind: GarmentKind;
  price: number;
  original?: number;
  colours: ProductColour[];
  sizes: string[];
  flags?: MerchandisingFlag[];
  availability?: ProductAvailability;
  tags?: string[];
};

function build(seed: Seed): ProductSummary {
  const [primary, secondary] = seed.colours;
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
    images: [
      { alt: `${seed.name} in ${primary!.name}, front view`, art: { kind: seed.kind, colour: primary!.hex } },
      {
        alt: `${seed.name} in ${(secondary ?? primary)!.name}, back view`,
        art: { kind: seed.kind, colour: (secondary ?? primary)!.hex, view: "back" },
      },
    ],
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
  };
}

const seeds: Seed[] = [
  {
    id: "p01", name: "Relaxed Linen Shirt", slug: "relaxed-linen-shirt", sku: "KS-MSH-001",
    category: ["men-shirts", "Shirts"], kind: "shirt", price: 2450, original: 2950,
    colours: [C.sand, C.white, C.olive], sizes: MENS, flags: ["newArrival", "trending"], tags: ["linen", "summer"],
  },
  {
    id: "p02", name: "Pleated Wide-Leg Trousers", slug: "pleated-wide-leg-trousers", sku: "KS-WTR-002",
    category: ["women-trousers", "Trousers"], kind: "trousers", price: 3200,
    colours: [C.black, C.taupe], sizes: APPAREL, flags: ["newArrival", "featured"], tags: ["workwear"],
  },
  {
    id: "p03", name: "Dhaka Print Kurta Set", slug: "dhaka-print-kurta-set", sku: "KS-WEW-003",
    category: ["women-ethnic-wear", "Ethnic Wear"], kind: "kurta", price: 4850,
    colours: [C.maroon, C.mustard], sizes: APPAREL, flags: ["bestSeller", "featured"], tags: ["festive", "dhaka"],
  },
  {
    id: "p04", name: "Oversized Graphic Tee", slug: "oversized-graphic-tee", sku: "KS-MTS-004",
    category: ["men-t-shirts", "T-shirts"], kind: "tshirt", price: 1290, original: 1590,
    colours: [C.black, C.white, C.violet], sizes: MENS, flags: ["trending", "bestSeller"], tags: ["streetwear"],
  },
  {
    id: "p05", name: "Ribbed Knit Midi Dress", slug: "ribbed-knit-midi-dress", sku: "KS-WDR-005",
    category: ["women-dresses", "Dresses"], kind: "dress", price: 3650,
    colours: [C.brown, C.black], sizes: APPAREL, flags: ["newArrival", "trending"], tags: ["knit"],
  },
  {
    id: "p06", name: "Heavyweight Fleece Hoodie", slug: "heavyweight-fleece-hoodie", sku: "KS-MHD-006",
    category: ["men-hoodies", "Hoodies"], kind: "hoodie", price: 3450,
    colours: [C.charcoal, C.oat], sizes: MENS, flags: ["bestSeller"], tags: ["winter"],
  },
  {
    id: "p07", name: "Straight-Fit Denim Jeans", slug: "straight-fit-denim-jeans", sku: "KS-WJN-007",
    category: ["women-jeans", "Jeans"], kind: "trousers", price: 2990,
    colours: [C.indigo, C.lightWash], sizes: APPAREL, flags: ["bestSeller"], tags: ["denim"],
  },
  {
    id: "p08", name: "Cropped Utility Jacket", slug: "cropped-utility-jacket", sku: "KS-WJK-008",
    category: ["women-jackets", "Jackets"], kind: "jacket", price: 4200, original: 5250,
    colours: [C.olive, C.black], sizes: APPAREL, flags: ["trending"], tags: ["winter", "layering"],
  },
  {
    id: "p09", name: "Everyday Chunky Sneakers", slug: "everyday-chunky-sneakers", sku: "KS-FSN-009",
    category: ["footwear-sneakers", "Sneakers"], kind: "sneaker", price: 4500,
    colours: [C.cream, C.black], sizes: SHOES, flags: ["newArrival", "bestSeller"],
  },
  {
    id: "p10", name: "Leather Crossbody Bag", slug: "leather-crossbody-bag", sku: "KS-ABG-010",
    category: ["accessories-bags", "Bags"], kind: "bag", price: 3800,
    colours: [C.tan, C.black], sizes: ONE_SIZE, flags: ["featured", "trending"],
  },
  {
    id: "p11", name: "Kids Cotton Co-ord Set", slug: "kids-cotton-co-ord-set", sku: "KS-KST-011",
    category: ["kids-sets", "Kids Sets"], kind: "tshirt", price: 1650,
    colours: [C.sky, C.peach], sizes: KIDS, flags: ["newArrival"],
  },
  {
    id: "p12", name: "Pashmina Blend Shawl", slug: "pashmina-blend-shawl", sku: "KS-WEW-012",
    category: ["women-ethnic-wear", "Ethnic Wear"], kind: "shawl", price: 5500, original: 6200,
    colours: [C.camel, C.grey], sizes: ONE_SIZE, flags: ["bestSeller", "featured"], tags: ["festive", "winter"],
  },
  {
    id: "p13", name: "Piqué Polo Shirt", slug: "pique-polo-shirt", sku: "KS-MTS-013",
    category: ["men-t-shirts", "T-shirts"], kind: "tshirt", price: 1850,
    colours: [C.navy, C.white], sizes: MENS, flags: ["newArrival"],
  },
  {
    id: "p14", name: "Suede Chelsea Boots", slug: "suede-chelsea-boots", sku: "KS-FBT-014",
    category: ["footwear-boots", "Boots"], kind: "boot", price: 6200,
    colours: [C.brown, C.black], sizes: SHOES, flags: ["featured"], availability: "COMING_SOON",
  },
  {
    id: "p15", name: "Washed Cotton Cap", slug: "washed-cotton-cap", sku: "KS-ACP-015",
    category: ["accessories-caps", "Caps"], kind: "cap", price: 850, original: 990,
    colours: [C.black, C.oat], sizes: ONE_SIZE, flags: ["trending"],
  },
  {
    id: "p16", name: "Satin Slip Skirt", slug: "satin-slip-skirt", sku: "KS-WSK-016",
    category: ["women-skirts", "Skirts"], kind: "skirt", price: 2350, original: 2800,
    colours: [C.champagne, C.black], sizes: APPAREL, flags: ["trending", "featured"], tags: ["festive"],
  },
  {
    id: "p17", name: "Quilted Puffer Jacket", slug: "quilted-puffer-jacket", sku: "KS-MJK-017",
    category: ["men-jackets", "Jackets"], kind: "jacket", price: 5900, original: 7400,
    colours: [C.rust, C.black], sizes: MENS, flags: ["bestSeller"], tags: ["winter"],
  },
  {
    id: "p18", name: "Wool Blend Overshirt", slug: "wool-blend-overshirt", sku: "KS-MSH-018",
    category: ["men-shirts", "Shirts"], kind: "shirt", price: 3900,
    colours: [C.camel, C.charcoal], sizes: MENS, flags: ["newArrival"], availability: "OUT_OF_STOCK",
  },
  {
    id: "p19", name: "Men's Cotton Kurta Set", slug: "mens-cotton-kurta-set", sku: "KS-MEW-019",
    category: ["men-ethnic-wear", "Ethnic Wear"], kind: "kurta", price: 3950,
    colours: [C.white, C.sand], sizes: MENS, flags: ["trending"], tags: ["festive"],
  },
  {
    id: "p20", name: "Oversized Denim Jacket", slug: "oversized-denim-jacket", sku: "KS-WJK-020",
    category: ["women-jackets", "Jackets"], kind: "jacket", price: 4600, original: 5400,
    colours: [C.indigo, C.lightWash], sizes: APPAREL, flags: ["trending"], tags: ["denim", "layering"],
  },
  {
    id: "p21", name: "Relaxed Fleece Joggers", slug: "relaxed-fleece-joggers", sku: "KS-MTR-021",
    category: ["men-trousers", "Trousers"], kind: "trousers", price: 2100, original: 2600,
    colours: [C.charcoal, C.oat], sizes: MENS, tags: ["winter", "loungewear"],
  },
  {
    id: "p22", name: "Canvas Market Tote", slug: "canvas-market-tote", sku: "KS-ABG-022",
    category: ["accessories-bags", "Bags"], kind: "bag", price: 1450, original: 1800,
    colours: [C.cream, C.black], sizes: ONE_SIZE,
  },
  {
    id: "p23", name: "Floral Wrap Dress", slug: "floral-wrap-dress", sku: "KS-WDR-023",
    category: ["women-dresses", "Dresses"], kind: "dress", price: 3300,
    colours: [C.rust, C.navy], sizes: APPAREL, flags: ["trending"],
  },
  {
    id: "p24", name: "Canvas Low-Top Sneakers", slug: "canvas-low-top-sneakers", sku: "KS-FSN-024",
    category: ["footwear-sneakers", "Sneakers"], kind: "sneaker", price: 2800, original: 3400,
    colours: [C.white, C.navy], sizes: SHOES,
  },
];

export const demoProducts: ProductSummary[] = seeds.map(build);
