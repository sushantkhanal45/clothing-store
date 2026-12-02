/** Placeholder data for the admin design. Replace these with API calls when the backend is ready. */

const p = (file: string) => `/images/products/${file}.jpg`;

export type ProductStatus = "Active" | "Draft" | "Out of stock" | "Coming soon" | "Archived";

export type AdminProduct = {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  originalPrice?: number;
  stock: number;
  status: ProductStatus;
  image: string;
  updated: string;
};

export const PRODUCT_STATUSES: ProductStatus[] = ["Active", "Draft", "Out of stock", "Coming soon", "Archived"];

export const products: AdminProduct[] = [
  { id: "p1", name: "Relaxed Linen Shirt", sku: "CS-LS-001", category: "Men / Shirts", price: 2490, stock: 64, status: "Active", image: p("relaxed-linen-shirt"), updated: "Today" },
  { id: "p2", name: "Pleated Wide-Leg Trousers", sku: "CS-WT-002", category: "Women / Trousers", price: 3290, stock: 41, status: "Active", image: p("pleated-wide-leg-trousers"), updated: "Today" },
  { id: "p3", name: "Chikankari Cotton Kurta", sku: "CS-WK-003", category: "Women / Ethnic Wear", price: 3990, originalPrice: 4790, stock: 7, status: "Active", image: p("chikankari-cotton-kurta"), updated: "Yesterday" },
  { id: "p4", name: "Tie-Dye Oversized Tee", sku: "CS-TD-004", category: "Women / T-shirts", price: 1490, stock: 120, status: "Active", image: p("tie-dye-oversized-tee"), updated: "2 days ago" },
  { id: "p5", name: "Ribbed Knit Midi Dress", sku: "CS-RD-005", category: "Women / Dresses", price: 4290, stock: 0, status: "Out of stock", image: p("ribbed-knit-midi-dress"), updated: "3 days ago" },
  { id: "p6", name: "Heavyweight Fleece Hoodie", sku: "CS-HF-006", category: "Men / Hoodies", price: 3490, originalPrice: 3990, stock: 28, status: "Active", image: p("heavyweight-fleece-hoodie"), updated: "3 days ago" },
  { id: "p7", name: "Straight Fit Denim Jeans", sku: "CS-DJ-007", category: "Men / Jeans", price: 3190, stock: 5, status: "Active", image: p("straight-fit-denim-jeans"), updated: "Last week" },
  { id: "p8", name: "Cropped Utility Jacket", sku: "CS-UJ-008", category: "Women / Jackets", price: 5490, stock: 18, status: "Draft", image: p("cropped-utility-jacket"), updated: "Last week" },
  { id: "p9", name: "Everyday Chunky Sneakers", sku: "CS-SN-009", category: "Footwear / Sneakers", price: 4990, stock: 33, status: "Active", image: p("everyday-chunky-sneakers"), updated: "Last week" },
  { id: "p10", name: "Leather Crossbody Bag", sku: "CS-BG-010", category: "Accessories / Bags", price: 5990, stock: 12, status: "Coming soon", image: p("leather-crossbody-bag"), updated: "2 weeks ago" },
  { id: "p11", name: "Kids Girls Ruffle Party Dress", sku: "CS-KD-011", category: "Kids / Girls", price: 2290, stock: 22, status: "Active", image: p("kids-girls-ruffle-party-dress"), updated: "2 weeks ago" },
  { id: "p12", name: "Suede Chelsea Boots", sku: "CS-BT-012", category: "Footwear / Boots", price: 6490, stock: 9, status: "Archived", image: p("suede-chelsea-boots"), updated: "1 month ago" },
];

export const productStatusTone = (s: ProductStatus) =>
  ({ Active: "green", Draft: "grey", "Out of stock": "red", "Coming soon": "violet", Archived: "dark" } as const)[s];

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

/* ---------- Orders & customers ---------- */

// The orders screens use the real API now (services/admin-orders.ts). These sample orders only
// feed the dashboard until it is connected too.
export type OrderStatus = "Pending" | "Confirmed" | "Shipped" | "Delivered" | "Cancelled";
export const orderStatusTone = (s: OrderStatus) =>
  ({ Pending: "amber", Confirmed: "violet", Shipped: "violet", Delivered: "green", Cancelled: "red" } as const)[s];

export type AdminOrder = {
  id: string;
  date: string;
  customer: string;
  phone: string;
  city: string;
  address: string;
  items: { name: string; variant: string; qty: number; price: number; image: string }[];
  delivery: number;
  payment: "Cash on delivery" | "eSewa" | "Khalti" | "Bank transfer";
  status: OrderStatus;
};

const item = (name: string, variant: string, qty: number, price: number, image: string) => ({ name, variant, qty, price, image: p(image) });

export const orders: AdminOrder[] = [
  { id: "CS-1048", date: "1 Dec 2026, 10:42 am", customer: "Sita Gurung", phone: "+977 984-1000001", city: "Kathmandu", address: "Baneshwor-10, Kathmandu", items: [item("Chikankari Cotton Kurta", "White / M", 1, 3990, "chikankari-cotton-kurta"), item("Pleated Wide-Leg Trousers", "Black / M", 1, 3290, "pleated-wide-leg-trousers")], delivery: 0, payment: "eSewa", status: "Pending" },
  { id: "CS-1047", date: "1 Dec 2026, 9:15 am", customer: "Bikash Shrestha", phone: "+977 984-1000002", city: "Lalitpur", address: "Jawalakhel, Lalitpur", items: [item("Heavyweight Fleece Hoodie", "Charcoal / L", 2, 3490, "heavyweight-fleece-hoodie")], delivery: 100, payment: "Cash on delivery", status: "Pending" },
  { id: "CS-1046", date: "30 Nov 2026, 6:30 pm", customer: "Anita Rai", phone: "+977 984-1000003", city: "Pokhara", address: "Lakeside-6, Pokhara", items: [item("Everyday Chunky Sneakers", "White / 39", 1, 4990, "everyday-chunky-sneakers")], delivery: 200, payment: "Khalti", status: "Confirmed" },
  { id: "CS-1045", date: "30 Nov 2026, 2:05 pm", customer: "Rohan Thapa", phone: "+977 984-1000004", city: "Bhaktapur", address: "Suryabinayak, Bhaktapur", items: [item("Relaxed Linen Shirt", "Sand / L", 1, 2490, "relaxed-linen-shirt"), item("Straight Fit Denim Jeans", "Indigo / 32", 1, 3190, "straight-fit-denim-jeans")], delivery: 100, payment: "Cash on delivery", status: "Shipped" },
  { id: "CS-1044", date: "29 Nov 2026, 11:20 am", customer: "Mina Tamang", phone: "+977 984-1000005", city: "Kathmandu", address: "Koteshwor, Kathmandu", items: [item("Kids Girls Ruffle Party Dress", "Pink / 4-5Y", 2, 2290, "kids-girls-ruffle-party-dress")], delivery: 100, payment: "eSewa", status: "Delivered" },
  { id: "CS-1043", date: "28 Nov 2026, 4:48 pm", customer: "Prakash Karki", phone: "+977 984-1000006", city: "Biratnagar", address: "Main Road, Biratnagar", items: [item("Leather Crossbody Bag", "Tan", 1, 5990, "leather-crossbody-bag")], delivery: 200, payment: "Bank transfer", status: "Delivered" },
  { id: "CS-1042", date: "27 Nov 2026, 1:10 pm", customer: "Sunita Magar", phone: "+977 984-1000007", city: "Kathmandu", address: "Thamel, Kathmandu", items: [item("Tie-Dye Oversized Tee", "Black / S", 3, 1490, "tie-dye-oversized-tee")], delivery: 100, payment: "Cash on delivery", status: "Cancelled" },
  { id: "CS-1041", date: "26 Nov 2026, 8:55 am", customer: "Dipesh Adhikari", phone: "+977 984-1000008", city: "Lalitpur", address: "Kupondole, Lalitpur", items: [item("Ribbed Knit Midi Dress", "Cream / M", 1, 4290, "ribbed-knit-midi-dress")], delivery: 100, payment: "Khalti", status: "Delivered" },
];

export const orderTotal = (o: AdminOrder) => o.items.reduce((s, i) => s + i.price * i.qty, 0) + o.delivery;

export const customers = [
  { id: "u1", name: "Sita Gurung", email: "sita@example.com", phone: "+977 984-1000001", city: "Kathmandu", orders: 6, spent: 28450, joined: "Mar 2026" },
  { id: "u2", name: "Bikash Shrestha", email: "bikash@example.com", phone: "+977 984-1000002", city: "Lalitpur", orders: 3, spent: 11280, joined: "Apr 2026" },
  { id: "u3", name: "Anita Rai", email: "anita@example.com", phone: "+977 984-1000003", city: "Pokhara", orders: 4, spent: 19760, joined: "May 2026" },
  { id: "u4", name: "Rohan Thapa", email: "rohan@example.com", phone: "+977 984-1000004", city: "Bhaktapur", orders: 2, spent: 8870, joined: "Jun 2026" },
  { id: "u5", name: "Mina Tamang", email: "mina@example.com", phone: "+977 984-1000005", city: "Kathmandu", orders: 8, spent: 34120, joined: "Jan 2026" },
  { id: "u6", name: "Prakash Karki", email: "prakash@example.com", phone: "+977 984-1000006", city: "Biratnagar", orders: 1, spent: 6190, joined: "Nov 2026" },
  { id: "u7", name: "Sunita Magar", email: "sunita@example.com", phone: "+977 984-1000007", city: "Kathmandu", orders: 5, spent: 15930, joined: "Feb 2026" },
];

/* ---------- Media library ---------- */

export const mediaFiles = [
  ...["relaxed-linen-shirt", "pleated-wide-leg-trousers", "chikankari-cotton-kurta", "tie-dye-oversized-tee", "ribbed-knit-midi-dress", "heavyweight-fleece-hoodie", "straight-fit-denim-jeans", "cropped-utility-jacket", "everyday-chunky-sneakers", "leather-crossbody-bag", "floral-wrap-dress", "gloss-puffer-jacket", "kids-cotton-tee", "satin-slip-skirt"].map((n) => ({ name: `${n}.jpg`, url: p(n), folder: "Products", size: "142 KB", dims: "900 × 1200" })),
  ...["hero-desktop", "hero-mobile", "festive-edit", "winter-sale", "shop-the-look"].map((n) => ({ name: `${n}.jpg`, url: `/images/campaigns/${n}.jpg`, folder: "Campaigns", size: "186 KB", dims: "1600 × 1200" })),
  ...["bridal-lehenga", "kids-yellow-sundress", "knit-sweater", "summer-floral-dress"].map((n) => ({ name: `${n}.jpg`, url: `/images/lifestyle/${n}.jpg`, folder: "Lifestyle", size: "168 KB", dims: "1080 × 1080" })),
];
