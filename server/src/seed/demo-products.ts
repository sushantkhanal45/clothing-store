import type {
  GarmentKind,
  MerchandisingFlag,
  ProductAvailability,
  ProductColour,
  ProductImage,
  ProductSummary,
} from "@clothing-store/shared";

/**
 * Demo catalogue (source: DEMO), loaded into MongoDB by `npm run seed`.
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
  red: { name: "Red", hex: "#B4232A" },
  polka: { name: "White Polka", hex: "#ECE9E2" },
} satisfies Record<string, ProductColour>;

const APPAREL = ["XS", "S", "M", "L", "XL"];
const MENS = ["S", "M", "L", "XL", "XXL"];
const KIDS = ["2-3Y", "4-5Y", "6-7Y", "8-9Y"];
const BABY = ["0-6M", "6-12M", "12-18M", "18-24M"];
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
  /** Photo path, from P below. */
  photo?: string;
  price: number;
  original?: number;
  colours: ProductColour[];
  sizes: string[];
  flags?: MerchandisingFlag[];
  availability?: ProductAvailability;
  tags?: string[];
  /** Overrides the default copy for the garment type. */
  description?: string;
  /** Overrides the default details for the garment type. */
  details?: string[];
};

/** Default product page copy per garment type. */
const COPY: Record<GarmentKind, { description: string; details: string[] }> = {
  tshirt: { description: "A soft, everyday tee in breathable cotton that keeps its shape wash after wash.", details: ["100% combed cotton", "Relaxed fit", "Machine wash cold, dry in shade"] },
  shirt: { description: "An easy shirt that works buttoned up for the office or open over a tee at the weekend.", details: ["Breathable woven fabric", "Regular fit", "Machine wash cold, warm iron"] },
  hoodie: { description: "A heavyweight hoodie with a brushed-back fleece inside, made for valley winters.", details: ["Cotton-rich fleece, 380 gsm", "Oversized fit with dropped shoulders", "Machine wash cold, do not tumble dry"] },
  jacket: { description: "A layering jacket with deep pockets that takes you from cool mornings to evening plans.", details: ["Durable outer shell", "Boxy fit, sits at the hip", "Dry clean or gentle hand wash"] },
  dress: { description: "A flattering dress that moves with you, easy to dress up or down.", details: ["Soft, drapey fabric", "Midi length", "Hand wash cold, dry flat"] },
  kurta: { description: "A comfortable kurta with fine detailing, made for festivals, family gatherings and everyday wear.", details: ["Breathable cotton", "Straight cut, knee length", "Hand wash separately in cold water"] },
  trousers: { description: "Trousers with a clean line and an easy waist, comfortable from morning to night.", details: ["Mid-weight fabric with a little stretch", "Regular rise", "Machine wash cold, warm iron"] },
  skirt: { description: "A fluid skirt with a gentle sheen that catches the light as you move.", details: ["Satin-finish fabric", "Midi length, elasticated waist", "Hand wash cold, cool iron"] },
  sneaker: { description: "Comfortable sneakers with a cushioned sole for long days on your feet.", details: ["Cushioned rubber sole", "True to size", "Wipe clean with a damp cloth"] },
  boot: { description: "Classic chelsea boots with elastic sides that slip on easily and go with everything.", details: ["Genuine suede upper", "Rubber sole with grip", "Brush clean, use suede protector"] },
  bag: { description: "A practical bag sized for your phone, wallet and daily essentials.", details: ["Adjustable strap", "Zip closure with inner pocket", "Wipe clean"] },
  cap: { description: "A washed cotton cap with a soft, broken-in feel from day one.", details: ["100% cotton twill", "Adjustable back strap", "Hand wash cold"] },
  shawl: { description: "A generous shawl to wrap up in on cold evenings or drape over festive outfits.", details: ["Soft wool blend", "200 × 70 cm with fringed edges", "Dry clean only"] },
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
    brand: "Clothing Store",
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
    description: seed.description ?? COPY[seed.kind].description,
    details: seed.details ?? COPY[seed.kind].details,
    createdAt: publishedDate(seed, index),
  };
}

/** Demo photos, served by the storefront from client/public/images (paths match client/src/constants/images.ts). */
const P = {
  relaxedLinenShirt: "/images/products/relaxed-linen-shirt.jpg",
  pleatedWideLegTrousers: "/images/products/pleated-wide-leg-trousers.jpg",
  chikankariCottonKurta: "/images/products/chikankari-cotton-kurta.jpg",
  tieDyeOversizedTee: "/images/products/tie-dye-oversized-tee.jpg",
  ribbedKnitMidiDress: "/images/products/ribbed-knit-midi-dress.jpg",
  heavyweightFleeceHoodie: "/images/products/heavyweight-fleece-hoodie.jpg",
  straightFitDenimJeans: "/images/products/straight-fit-denim-jeans.jpg",
  croppedUtilityJacket: "/images/products/cropped-utility-jacket.jpg",
  everydayChunkySneakers: "/images/products/everyday-chunky-sneakers.jpg",
  leatherCrossbodyBag: "/images/products/leather-crossbody-bag.jpg",
  kidsCottonTee: "/images/products/kids-cotton-tee.jpg",
  floralPrintShawl: "/images/products/floral-print-shawl.jpg",
  piquePoloShirt: "/images/products/pique-polo-shirt.jpg",
  suedeChelseaBoots: "/images/products/suede-chelsea-boots.jpg",
  washedCottonCap: "/images/products/washed-cotton-cap.jpg",
  satinSlipSkirt: "/images/products/satin-slip-skirt.jpg",
  glossPufferJacket: "/images/products/gloss-puffer-jacket.jpg",
  brushedCottonOvershirt: "/images/products/brushed-cotton-overshirt.jpg",
  mensCottonKurtaSet: "/images/products/mens-cotton-kurta-set.jpg",
  corduroyCollarDenimJacket: "/images/products/corduroy-collar-denim-jacket.jpg",
  cargoJoggers: "/images/products/cargo-joggers.jpg",
  canvasMarketTote: "/images/products/canvas-market-tote.jpg",
  floralWrapDress: "/images/products/floral-wrap-dress.jpg",
  canvasHighTopSneakers: "/images/products/canvas-high-top-sneakers.jpg",
  kidsBoysFleeceHoodie: "/images/products/kids-boys-fleece-hoodie.jpg",
  kidsGirlsRufflePartyDress: "/images/products/kids-girls-ruffle-party-dress.jpg",
  kidsGirlsUnicornTulleDress: "/images/products/kids-girls-unicorn-tulle-dress.jpg",
  babyBunnyDungareeSet: "/images/products/baby-bunny-dungaree-set.jpg",
  kidsSchoolShirtTieSet: "/images/products/kids-school-shirt-tie-set.jpg",
  kidsPolkaDotCoOrd: "/images/products/kids-polka-dot-co-ord.jpg",
};

const seeds: Seed[] = [
  {
    id: "p01", name: "Relaxed Linen Shirt", slug: "relaxed-linen-shirt", sku: "CS-MSH-001",
    category: ["men-shirts", "Shirts"], kind: "shirt", photo: P.relaxedLinenShirt, price: 2450, original: 2950,
    colours: [C.navy, C.sand, C.white], sizes: MENS, flags: ["newArrival", "trending"], tags: ["linen", "summer"],
  },
  {
    id: "p02", name: "Pleated Wide-Leg Trousers", slug: "pleated-wide-leg-trousers", sku: "CS-WTR-002",
    category: ["women-trousers", "Trousers"], kind: "trousers", photo: P.pleatedWideLegTrousers, price: 3200,
    colours: [C.olive, C.black], sizes: APPAREL, flags: ["newArrival", "featured"], tags: ["workwear"],
  },
  {
    id: "p03", name: "Chikankari Cotton Kurta", slug: "chikankari-cotton-kurta", sku: "CS-WEW-003",
    category: ["women-ethnic-wear", "Ethnic Wear"], kind: "kurta", photo: P.chikankariCottonKurta, price: 4850,
    colours: [C.white, C.pink], sizes: APPAREL, flags: ["bestSeller", "featured"], tags: ["festive", "kurta"],
  },
  {
    id: "p04", name: "Tie-Dye Oversized Tee", slug: "tie-dye-oversized-tee", sku: "CS-MTS-004",
    category: ["men-t-shirts", "T-shirts"], kind: "tshirt", photo: P.tieDyeOversizedTee, price: 1290, original: 1590,
    colours: [C.tieDye, C.white], sizes: MENS, flags: ["trending", "bestSeller"], tags: ["streetwear", "graphic"],
  },
  {
    id: "p05", name: "Ribbed Knit Midi Dress", slug: "ribbed-knit-midi-dress", sku: "CS-WDR-005",
    category: ["women-dresses", "Dresses"], kind: "dress", photo: P.ribbedKnitMidiDress, price: 3650,
    colours: [C.lavender, C.black], sizes: APPAREL, flags: ["newArrival", "trending"], tags: ["knit"],
  },
  {
    id: "p06", name: "Heavyweight Fleece Hoodie", slug: "heavyweight-fleece-hoodie", sku: "CS-MHD-006",
    category: ["men-hoodies", "Hoodies"], kind: "hoodie", photo: P.heavyweightFleeceHoodie, price: 3450,
    colours: [C.charcoal, C.oat], sizes: MENS, flags: ["bestSeller"], tags: ["winter"],
  },
  {
    id: "p07", name: "Straight-Fit Denim Jeans", slug: "straight-fit-denim-jeans", sku: "CS-WJN-007",
    category: ["women-jeans", "Jeans"], kind: "trousers", photo: P.straightFitDenimJeans, price: 2990,
    colours: [C.indigo, C.lightWash], sizes: APPAREL, flags: ["bestSeller"], tags: ["denim"],
  },
  {
    id: "p08", name: "Cropped Utility Jacket", slug: "cropped-utility-jacket", sku: "CS-WJK-008",
    category: ["women-jackets", "Jackets"], kind: "jacket", photo: P.croppedUtilityJacket, price: 4200, original: 5250,
    colours: [C.olive, C.black], sizes: APPAREL, flags: ["trending"], tags: ["winter", "layering"],
  },
  {
    id: "p09", name: "Everyday Chunky Sneakers", slug: "everyday-chunky-sneakers", sku: "CS-FSN-009",
    category: ["footwear-sneakers", "Sneakers"], kind: "sneaker", photo: P.everydayChunkySneakers, price: 4500,
    colours: [C.cream, C.black], sizes: SHOES, flags: ["newArrival", "bestSeller"],
  },
  {
    id: "p10", name: "Leather Crossbody Bag", slug: "leather-crossbody-bag", sku: "CS-ABG-010",
    category: ["accessories-bags", "Bags"], kind: "bag", photo: P.leatherCrossbodyBag, price: 3800,
    colours: [C.tan, C.black], sizes: ONE_SIZE, flags: ["featured", "trending"],
  },
  {
    id: "p11", name: "Kids Cotton Tee", slug: "kids-cotton-tee", sku: "CS-KST-011",
    category: ["kids-sets", "Kids Sets"], kind: "tshirt", photo: P.kidsCottonTee, price: 950,
    colours: [C.white, C.sky], sizes: KIDS, flags: ["newArrival"],
  },
  {
    id: "p12", name: "Floral Print Shawl", slug: "floral-print-shawl", sku: "CS-WEW-012",
    category: ["women-ethnic-wear", "Ethnic Wear"], kind: "shawl", photo: P.floralPrintShawl, price: 5500, original: 6200,
    colours: [C.floral, C.camel], sizes: ONE_SIZE, flags: ["bestSeller", "featured"], tags: ["festive", "winter"],
  },
  {
    id: "p13", name: "Piqué Polo Shirt", slug: "pique-polo-shirt", sku: "CS-MTS-013",
    category: ["men-t-shirts", "T-shirts"], kind: "tshirt", photo: P.piquePoloShirt, price: 1850,
    colours: [C.white, C.navy], sizes: MENS, flags: ["newArrival"],
  },
  {
    id: "p14", name: "Suede Chelsea Boots", slug: "suede-chelsea-boots", sku: "CS-FBT-014",
    category: ["footwear-boots", "Boots"], kind: "boot", photo: P.suedeChelseaBoots, price: 6200,
    colours: [C.tan, C.black], sizes: SHOES, flags: ["featured"], availability: "COMING_SOON",
  },
  {
    id: "p15", name: "Washed Cotton Cap", slug: "washed-cotton-cap", sku: "CS-ACP-015",
    category: ["accessories-caps", "Caps"], kind: "cap", photo: P.washedCottonCap, price: 850, original: 990,
    colours: [C.mustard, C.black], sizes: ONE_SIZE, flags: ["trending"],
  },
  {
    id: "p16", name: "Satin Slip Skirt", slug: "satin-slip-skirt", sku: "CS-WSK-016",
    category: ["women-skirts", "Skirts"], kind: "skirt", photo: P.satinSlipSkirt, price: 2350, original: 2800,
    colours: [C.champagne, C.black], sizes: APPAREL, flags: ["trending", "featured"], tags: ["festive"],
  },
  {
    id: "p17", name: "Gloss Puffer Jacket", slug: "gloss-puffer-jacket", sku: "CS-MJK-017",
    category: ["men-jackets", "Jackets"], kind: "jacket", photo: P.glossPufferJacket, price: 5900, original: 7400,
    colours: [C.black, C.rust], sizes: MENS, flags: ["bestSeller"], tags: ["winter"],
  },
  {
    id: "p18", name: "Brushed Cotton Overshirt", slug: "brushed-cotton-overshirt", sku: "CS-MSH-018",
    category: ["men-shirts", "Shirts"], kind: "shirt", photo: P.brushedCottonOvershirt, price: 3900,
    colours: [C.brown, C.charcoal], sizes: MENS, flags: ["newArrival"], availability: "OUT_OF_STOCK",
  },
  {
    id: "p19", name: "Men's Cotton Kurta Set", slug: "mens-cotton-kurta-set", sku: "CS-MEW-019",
    category: ["men-ethnic-wear", "Ethnic Wear"], kind: "kurta", photo: P.mensCottonKurtaSet, price: 3950,
    colours: [C.royal, C.white], sizes: MENS, flags: ["trending"], tags: ["festive", "kurta"],
  },
  {
    id: "p20", name: "Corduroy Collar Denim Jacket", slug: "corduroy-collar-denim-jacket", sku: "CS-WJK-020",
    category: ["women-jackets", "Jackets"], kind: "jacket", photo: P.corduroyCollarDenimJacket, price: 4600, original: 5400,
    colours: [C.indigo, C.lightWash], sizes: APPAREL, flags: ["trending"], tags: ["denim", "layering"],
  },
  {
    id: "p21", name: "Cargo Joggers", slug: "cargo-joggers", sku: "CS-MTR-021",
    category: ["men-trousers", "Trousers"], kind: "trousers", photo: P.cargoJoggers, price: 2100, original: 2600,
    colours: [C.black, C.olive], sizes: MENS, tags: ["streetwear", "loungewear"],
  },
  {
    id: "p22", name: "Canvas Market Tote", slug: "canvas-market-tote", sku: "CS-ABG-022",
    category: ["accessories-bags", "Bags"], kind: "bag", photo: P.canvasMarketTote, price: 1450, original: 1800,
    colours: [C.sand, C.black], sizes: ONE_SIZE,
  },
  {
    id: "p23", name: "Floral Wrap Dress", slug: "floral-wrap-dress", sku: "CS-WDR-023",
    category: ["women-dresses", "Dresses"], kind: "dress", photo: P.floralWrapDress, price: 3300,
    colours: [C.cream, C.navy], sizes: APPAREL, flags: ["trending"], tags: ["floral", "summer"],
  },
  {
    id: "p24", name: "Canvas High-Top Sneakers", slug: "canvas-high-top-sneakers", sku: "CS-FSN-024",
    category: ["footwear-sneakers", "Sneakers"], kind: "sneaker", photo: P.canvasHighTopSneakers, price: 2800, original: 3400,
    colours: [C.green, C.white], sizes: SHOES,
  },
  {
    id: "p25", name: "Boys Fleece Hoodie", slug: "kids-boys-fleece-hoodie", sku: "CS-KBH-025",
    category: ["kids-boys", "Boys"], kind: "hoodie", photo: P.kidsBoysFleeceHoodie, price: 1650,
    colours: [C.white, C.charcoal], sizes: KIDS, flags: ["newArrival"], tags: ["kids", "winter"],
    description: "A cosy pullover hoodie in soft fleece for school runs, playgrounds and chilly evenings.",
    details: ["Soft cotton-rich fleece", "Roomy fit with space to grow", "Machine wash cold"],
  },
  {
    id: "p26", name: "Girls Ruffle Party Dress", slug: "kids-girls-ruffle-party-dress", sku: "CS-KGD-026",
    category: ["kids-girls", "Girls"], kind: "dress", photo: P.kidsGirlsRufflePartyDress, price: 2450, original: 2900,
    colours: [C.red, C.navy], sizes: KIDS, flags: ["featured"], tags: ["kids", "festive", "party"],
    description: "A twirly tiered dress with ruffled sleeves, made for birthdays, weddings and festivals.",
    details: ["Soft cotton blend, fully lined", "Tiered ruffle skirt, knee length", "Hand wash cold"],
  },
  {
    id: "p27", name: "Girls Unicorn Tulle Dress", slug: "kids-girls-unicorn-tulle-dress", sku: "CS-KGD-027",
    category: ["kids-girls", "Girls"], kind: "dress", photo: P.kidsGirlsUnicornTulleDress, price: 2200,
    colours: [C.navy, C.pink], sizes: KIDS, flags: ["newArrival", "trending"], tags: ["kids", "party"],
    description: "A soft long-sleeved top with a sparkly ombré tulle skirt and a unicorn print.",
    details: ["Cotton jersey bodice, tulle skirt", "Knee length", "Hand wash cold, dry flat"],
  },
  {
    id: "p28", name: "Baby Bunny Dungaree Set", slug: "baby-bunny-dungaree-set", sku: "CS-KBB-028",
    category: ["kids-baby", "Baby Clothing"], kind: "tshirt", photo: P.babyBunnyDungareeSet, price: 1450,
    colours: [C.sky, C.navy], sizes: BABY, flags: ["newArrival"], tags: ["baby", "kids"],
    description: "A two-piece set: printed long-sleeve top with bunny dungarees in soft, gentle cotton.",
    details: ["100% soft cotton", "Snap buttons for easy changes", "Machine wash cold"],
  },
  {
    id: "p29", name: "School Shirt & Tie Set", slug: "kids-school-shirt-tie-set", sku: "CS-KSW-029",
    category: ["kids-school-wear", "School Wear"], kind: "shirt", photo: P.kidsSchoolShirtTieSet, price: 1250,
    colours: [C.white, C.sky], sizes: KIDS, flags: ["bestSeller"], tags: ["kids", "school", "uniform"],
    description: "A crisp long-sleeve school shirt with a matching clip-on tie, made to last the term.",
    details: ["Easy-iron poly-cotton", "Clip-on tie included", "Machine wash warm"],
  },
  {
    id: "p30", name: "Kids Polka Dot Co-ord", slug: "kids-polka-dot-co-ord", sku: "CS-KST-030",
    category: ["kids-sets", "Kids Sets"], kind: "shirt", photo: P.kidsPolkaDotCoOrd, price: 1850,
    colours: [C.polka, C.pink], sizes: KIDS, flags: ["trending"], tags: ["kids", "summer"],
    description: "A loose polka-dot blouse paired with denim shorts, an easy outfit for warm days.",
    details: ["Cotton blouse with denim shorts", "Elasticated waist", "Machine wash cold"],
  },
];

/** Demo dates relative to when the seed runs: new arrivals in the last two weeks, everything else 1–4 months ago. */
function publishedDate(seed: Seed, index: number): string {
  const daysAgo = seed.flags?.includes("newArrival") ? 1 + (index % 14) : 30 + index * 4;
  return new Date(Date.now() - daysAgo * 86_400_000).toISOString();
}

export const demoProducts: ProductSummary[] = seeds.map(build);
