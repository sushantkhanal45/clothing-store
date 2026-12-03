/** Sample data for the admin screens not connected to the API yet: the media library. */

const p = (file: string) => `/images/products/${file}.jpg`;

/* ---------- Media library ---------- */

export const mediaFiles = [
  ...["relaxed-linen-shirt", "pleated-wide-leg-trousers", "chikankari-cotton-kurta", "tie-dye-oversized-tee", "ribbed-knit-midi-dress", "heavyweight-fleece-hoodie", "straight-fit-denim-jeans", "cropped-utility-jacket", "everyday-chunky-sneakers", "leather-crossbody-bag", "floral-wrap-dress", "gloss-puffer-jacket", "kids-cotton-tee", "satin-slip-skirt"].map((n) => ({ name: `${n}.jpg`, url: p(n), folder: "Products", size: "142 KB", dims: "900 × 1200" })),
  ...["hero-desktop", "hero-mobile", "festive-edit", "winter-sale", "shop-the-look"].map((n) => ({ name: `${n}.jpg`, url: `/images/campaigns/${n}.jpg`, folder: "Campaigns", size: "186 KB", dims: "1600 × 1200" })),
  ...["bridal-lehenga", "kids-yellow-sundress", "knit-sweater", "summer-floral-dress"].map((n) => ({ name: `${n}.jpg`, url: `/images/lifestyle/${n}.jpg`, folder: "Lifestyle", size: "168 KB", dims: "1080 × 1080" })),
];
