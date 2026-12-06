/**
 * Every image the storefront uses, in one place. Files live in client/public/images,
 * so a path like "/images/products/x.jpg" maps to client/public/images/products/x.jpg.
 *
 * To change a photo: add the new file under a NEW name and update the path here, as
 * browsers keep photos for a while. These files are shown as they are, not resized, so
 * compress a new one first: JPEG at quality 75 (mozjpeg), at most 1920 px wide. The
 * photos here were compressed that way with sharp, which halved them.
 * Unsplash and Cloudinary links also work, and those are resized (lib/images.ts).
 *
 * Demo photos are from Unsplash (free licence); sources are listed in docs/image-credits.md.
 * Replace product photos with the client's own before launch.
 */

const product = (file: string) => `/images/products/${file}`;
const campaign = (file: string) => `/images/campaigns/${file}`;
const lifestyle = (file: string) => `/images/lifestyle/${file}`;

export const IMAGES = {
  /** Product photos, portrait 3:4 (900 × 1200). */
  products: {
    relaxedLinenShirt: product("relaxed-linen-shirt.jpg"),
    pleatedWideLegTrousers: product("pleated-wide-leg-trousers.jpg"),
    chikankariCottonKurta: product("chikankari-cotton-kurta.jpg"),
    tieDyeOversizedTee: product("tie-dye-oversized-tee.jpg"),
    ribbedKnitMidiDress: product("ribbed-knit-midi-dress.jpg"),
    heavyweightFleeceHoodie: product("heavyweight-fleece-hoodie.jpg"),
    straightFitDenimJeans: product("straight-fit-denim-jeans.jpg"),
    croppedUtilityJacket: product("cropped-utility-jacket.jpg"),
    everydayChunkySneakers: product("everyday-chunky-sneakers.jpg"),
    leatherCrossbodyBag: product("leather-crossbody-bag.jpg"),
    kidsCottonTee: product("kids-cotton-tee.jpg"),
    floralPrintShawl: product("floral-print-shawl.jpg"),
    piquePoloShirt: product("pique-polo-shirt.jpg"),
    suedeChelseaBoots: product("suede-chelsea-boots.jpg"),
    washedCottonCap: product("washed-cotton-cap.jpg"),
    satinSlipSkirt: product("satin-slip-skirt.jpg"),
    glossPufferJacket: product("gloss-puffer-jacket.jpg"),
    brushedCottonOvershirt: product("brushed-cotton-overshirt.jpg"),
    mensCottonKurtaSet: product("mens-cotton-kurta-set.jpg"),
    corduroyCollarDenimJacket: product("corduroy-collar-denim-jacket.jpg"),
    cargoJoggers: product("cargo-joggers.jpg"),
    canvasMarketTote: product("canvas-market-tote.jpg"),
    floralWrapDress: product("floral-wrap-dress.jpg"),
    canvasHighTopSneakers: product("canvas-high-top-sneakers.jpg"),
    kidsBoysFleeceHoodie: product("kids-boys-fleece-hoodie.jpg"),
    kidsGirlsRufflePartyDress: product("kids-girls-ruffle-party-dress.jpg"),
    kidsGirlsUnicornTulleDress: product("kids-girls-unicorn-tulle-dress.jpg"),
    babyBunnyDungareeSet: product("baby-bunny-dungaree-set.jpg"),
    kidsSchoolShirtTieSet: product("kids-school-shirt-tie-set.jpg"),
    kidsPolkaDotCoOrd: product("kids-polka-dot-co-ord.jpg"),
  },

  /** Homepage campaign banners. */
  campaigns: {
    heroDesktop: campaign("hero-desktop.jpg"), // landscape 4:3 (1600 × 1200)
    heroMobile: campaign("hero-mobile.jpg"), // portrait 4:5 (1080 × 1350)
    festiveEdit: campaign("festive-edit.jpg"), // portrait 4:5 (1000 × 1250)
    winterSale: campaign("winter-sale.jpg"), // landscape 4:3 (1200 × 900)
    himalayaOffers: campaign("himalaya-offers.jpg"), // wide 16:10 (1920 × 1200), offers carousel background
    shopTheLook: campaign("shop-the-look.jpg"), // portrait 4:5 (1000 × 1250)
  },

  /** Lifestyle shots for category tiles and the Instagram grid. */
  lifestyle: {
    bridalLehenga: lifestyle("bridal-lehenga.jpg"), // 3:4
    knitSweater: lifestyle("knit-sweater.jpg"), // 1:1
    summerFloralDress: lifestyle("summer-floral-dress.jpg"), // 1:1
    kidsYellowSundress: lifestyle("kids-yellow-sundress.jpg"), // 3:4
  },
} as const;
