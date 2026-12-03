/** Sample data for the admin screens not connected to the API yet: categories, collections and the media library. */

const p = (file: string) => `/images/products/${file}.jpg`;

/* ---------- Categories & collections ---------- */

export type AdminCategory = { id: string; name: string; slug: string; products: number; visible: boolean; image?: string; children: { id: string; name: string; slug: string; products: number; visible: boolean }[] };

const kid = (parent: string, names: [string, number][]) =>
  names.map(([name, products]) => ({ id: `${parent}-${name}`.toLowerCase().replace(/\W+/g, "-"), name, slug: `${parent}-${name}`.toLowerCase().replace(/\W+/g, "-"), products, visible: true }));

export const categories: AdminCategory[] = [
  { id: "women", name: "Women", slug: "women", products: 142, visible: true, image: "/images/lifestyle/summer-floral-dress.jpg", children: kid("women", [["Tops", 24], ["T-shirts", 18], ["Shirts", 16], ["Dresses", 22], ["Jeans", 14], ["Trousers", 12], ["Skirts", 9], ["Jackets", 11], ["Hoodies", 8], ["Ethnic Wear", 28]]) },
  { id: "men", name: "Men", slug: "men", products: 118, visible: true, image: "/images/lifestyle/knit-sweater.jpg", children: kid("men", [["T-shirts", 26], ["Shirts", 22], ["Jeans", 16], ["Trousers", 14], ["Shorts", 8], ["Jackets", 12], ["Hoodies", 10], ["Ethnic Wear", 10]]) },
  { id: "kids", name: "Kids", slug: "kids", products: 64, visible: true, image: "/images/lifestyle/kids-yellow-sundress.jpg", children: kid("kids", [["Boys", 18], ["Girls", 20], ["Baby Clothing", 12], ["School Wear", 8], ["Kids Sets", 6]]) },
  { id: "footwear", name: "Footwear", slug: "footwear", products: 46, visible: true, image: p("everyday-chunky-sneakers"), children: kid("footwear", [["Sneakers", 16], ["Casual Shoes", 10], ["Formal Shoes", 8], ["Sandals", 6], ["Boots", 6]]) },
  { id: "accessories", name: "Accessories", slug: "accessories", products: 38, visible: false, image: p("leather-crossbody-bag"), children: kid("accessories", [["Bags", 12], ["Belts", 6], ["Caps", 8], ["Wallets", 7], ["Sunglasses", 5]]) },
];

export const collections = [
  { id: "c1", name: "New Arrivals", slug: "new-arrivals", products: 24, visible: true, image: "/images/campaigns/hero-desktop.jpg", description: "The latest pieces, updated weekly." },
  { id: "c2", name: "Festive Edit", slug: "festive", products: 18, visible: true, image: "/images/campaigns/festive-edit.jpg", description: "Kurta sets for Dashain & Tihar." },
  { id: "c3", name: "Winter Layers", slug: "winter", products: 31, visible: true, image: "/images/campaigns/winter-sale.jpg", description: "Jackets, hoodies and knits." },
  { id: "c4", name: "Sale", slug: "sale", products: 46, visible: true, image: "/images/campaigns/shop-the-look.jpg", description: "Reduced prices on selected styles." },
];

/* ---------- Media library ---------- */

export const mediaFiles = [
  ...["relaxed-linen-shirt", "pleated-wide-leg-trousers", "chikankari-cotton-kurta", "tie-dye-oversized-tee", "ribbed-knit-midi-dress", "heavyweight-fleece-hoodie", "straight-fit-denim-jeans", "cropped-utility-jacket", "everyday-chunky-sneakers", "leather-crossbody-bag", "floral-wrap-dress", "gloss-puffer-jacket", "kids-cotton-tee", "satin-slip-skirt"].map((n) => ({ name: `${n}.jpg`, url: p(n), folder: "Products", size: "142 KB", dims: "900 × 1200" })),
  ...["hero-desktop", "hero-mobile", "festive-edit", "winter-sale", "shop-the-look"].map((n) => ({ name: `${n}.jpg`, url: `/images/campaigns/${n}.jpg`, folder: "Campaigns", size: "186 KB", dims: "1600 × 1200" })),
  ...["bridal-lehenga", "kids-yellow-sundress", "knit-sweater", "summer-floral-dress"].map((n) => ({ name: `${n}.jpg`, url: `/images/lifestyle/${n}.jpg`, folder: "Lifestyle", size: "168 KB", dims: "1080 × 1080" })),
];
