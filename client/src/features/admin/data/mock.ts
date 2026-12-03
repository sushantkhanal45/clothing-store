/** Sample data for the admin screens not connected to the API yet: collections and the media library. */

const p = (file: string) => `/images/products/${file}.jpg`;

/* ---------- Collections ---------- */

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
