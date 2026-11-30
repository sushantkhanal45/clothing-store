/** Nepal's 7 provinces and their 77 districts, for checkout address fields. */
export const NEPAL_PROVINCES = [
  {
    name: "Koshi",
    districts: [
      "Bhojpur", "Dhankuta", "Ilam", "Jhapa", "Khotang", "Morang", "Okhaldhunga",
      "Panchthar", "Sankhuwasabha", "Solukhumbu", "Sunsari", "Taplejung", "Terhathum", "Udayapur",
    ],
  },
  {
    name: "Madhesh",
    districts: ["Bara", "Dhanusha", "Mahottari", "Parsa", "Rautahat", "Saptari", "Sarlahi", "Siraha"],
  },
  {
    name: "Bagmati",
    districts: [
      "Bhaktapur", "Chitwan", "Dhading", "Dolakha", "Kathmandu", "Kavrepalanchok", "Lalitpur",
      "Makwanpur", "Nuwakot", "Ramechhap", "Rasuwa", "Sindhuli", "Sindhupalchok",
    ],
  },
  {
    name: "Gandaki",
    districts: [
      "Baglung", "Gorkha", "Kaski", "Lamjung", "Manang", "Mustang", "Myagdi",
      "Nawalpur", "Parbat", "Syangja", "Tanahun",
    ],
  },
  {
    name: "Lumbini",
    districts: [
      "Arghakhanchi", "Banke", "Bardiya", "Dang", "Gulmi", "Kapilvastu", "Palpa",
      "Parasi", "Pyuthan", "Rolpa", "Rukum East", "Rupandehi",
    ],
  },
  {
    name: "Karnali",
    districts: ["Dailekh", "Dolpa", "Humla", "Jajarkot", "Jumla", "Kalikot", "Mugu", "Rukum West", "Salyan", "Surkhet"],
  },
  {
    name: "Sudurpashchim",
    districts: ["Achham", "Baitadi", "Bajhang", "Bajura", "Dadeldhura", "Darchula", "Doti", "Kailali", "Kanchanpur"],
  },
] as const;

export type ProvinceName = (typeof NEPAL_PROVINCES)[number]["name"];

/** Kathmandu Valley districts (usually a cheaper, faster delivery zone). */
export const KATHMANDU_VALLEY_DISTRICTS = ["Kathmandu", "Lalitpur", "Bhaktapur"] as const;

/** Largest ward number in any Nepali municipality. */
export const MAX_WARD_NUMBER = 35;

/**
 * Nepali mobile numbers: 10 digits starting 96, 97 or 98, optionally prefixed with +977 / 977.
 * Spaces and dashes are ignored before matching.
 */
export const NEPAL_MOBILE_PATTERN = /^(?:\+?977)?9[678]\d{8}$/;
