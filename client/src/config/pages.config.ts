import "server-only";

/**
 * CLIENT SETTINGS: copy for the About and Policies pages.
 * Plain text paragraphs; edit freely for each client.
 */

export const aboutPage = {
  eyebrow: "Our story",
  title: "Made in the valley",
  intro:
    "Clothing Store started in a small Kathmandu workshop with one idea: everyday clothes that feel good, last, and suit the way people in Nepal actually live.",
  sections: [
    {
      heading: "Designed here, made here",
      body: "Most of our pieces are cut and finished by tailors in the Kathmandu Valley. We work in small batches, so new styles arrive every week and nothing sits in a warehouse for long.",
    },
    {
      heading: "Fabrics for every season",
      body: "Breathable linen and cotton for the monsoon months, fleece and wool blends for valley winters, and festive fabrics for Dashain and Tihar.",
    },
    {
      heading: "Shopping made simple",
      body: "Order online without an account, pay cash on delivery, and talk to a real person on WhatsApp whenever you have a question.",
    },
  ],
  stats: [
    { value: "2019", label: "Founded in Kathmandu" },
    { value: "77", label: "Districts we deliver to" },
    { value: "7 days", label: "Easy size exchange" },
  ],
};

export type PolicySection = { id: string; title: string; paragraphs: string[] };

export const policySections: PolicySection[] = [
  {
    id: "delivery",
    title: "Delivery",
    paragraphs: [
      "We deliver to all 77 districts of Nepal. Delivery charges and estimated times are shown at checkout before you place your order.",
      // Left out while the store doesn't offer free delivery (see policies/page.tsx).
      "Inside Kathmandu Valley (Kathmandu, Lalitpur, Bhaktapur), delivery is free on orders over the amount shown at checkout.",
      "Our team confirms every order by phone or WhatsApp before it is dispatched.",
    ],
  },
  {
    id: "returns",
    title: "Returns and exchanges",
    paragraphs: [
      "Wrong size? You can exchange unworn items with tags attached within 7 days of delivery. Message us on WhatsApp with your order number to arrange it.",
      "Sale items can be exchanged for size but are not refundable. Innerwear and accessories cannot be returned for hygiene reasons.",
      "If an item arrives damaged or incorrect, tell us within 48 hours and we will replace it at no cost.",
    ],
  },
  {
    id: "payment",
    title: "Payment",
    // Written from the ways to pay set in the admin (Settings › Delivery & payment); see policies/page.tsx.
    paragraphs: [],
  },
  {
    id: "sizing",
    title: "Size guide",
    paragraphs: [
      "Measurements are body measurements in inches. If you are between sizes, choose the larger size for a relaxed fit. Ask us on WhatsApp if you are unsure.",
    ],
  },
  {
    id: "privacy",
    title: "Privacy",
    paragraphs: [
      "We only collect the details needed to deliver your order: your name, phone number and address. We never sell your information.",
      "Your details are used to confirm, deliver and support your order, and are stored securely.",
    ],
  },
  {
    id: "terms",
    title: "Terms of sale",
    paragraphs: [
      "Prices are in Nepali rupees and include VAT. An order is confirmed once our team has verified it with you.",
      "Product colours may look slightly different on screen. We reserve the right to cancel orders for items that become unavailable, and will tell you if this happens.",
    ],
  },
];

/** Body measurements in inches for the size guide. */
export const sizeChart = {
  columns: ["Size", "Chest", "Waist", "Hip"],
  rows: [
    ["XS", "32–33", "26–27", "34–35"],
    ["S", "34–35", "28–29", "36–37"],
    ["M", "36–38", "30–32", "38–40"],
    ["L", "39–41", "33–35", "41–43"],
    ["XL", "42–44", "36–38", "44–46"],
    ["XXL", "45–47", "39–41", "47–49"],
  ],
};
