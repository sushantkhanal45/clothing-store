# System hardening: what was done and what's left

Last updated: 6 December 2026. Branch `sushant`: commits `749816a`, `2d0e9c8` and `c2d0878` (merged into `main` in pull request #36), `80c5f40` (Load more, one page at a time, merged in pull request #37), `204cbfa` (less JavaScript on phones, section 2, merged in pull request #38), then Vercel keeping the API's public answers (`d84596d`, section 4, merged in pull request #39), and at most 3 website orders a day per mobile number (`0fccd53`, section 4), then four smaller security fixes (`dac1f0d`, section 3).

This covers the pass you asked for: smoothness, lazy loading, security, rate limiting and traffic, plus compressed photos. Each part says what changed and why. At the end is the list of what's still left.

## In short

- **Photos:** the shop's own 40 photos are 46% smaller (6.2 MB down to 3.3 MB), with the same size in pixels. Photos from Unsplash (the 523 products you'll import) and Cloudinary now come in the right size for each screen, so phones download much less and big screens stay sharp.
- **Security:** every page now sends security headers. The admin can't sign in with the example secret on the live site. The shop's cache can't be emptied over and over by strangers. A few small leaks are closed. Later: signing out ends that sign-in everywhere, "Forgot password" no longer hints at which emails are admins, stock counts above 10 are private, and a mistyped API address stops the build with the reason.
- **Traffic:** "Load more" now fetches only the next 24 products (about 15 KB), instead of redrawing the whole list each time (4 MB by the tenth time), so shoppers can go through every product. One link can no longer make the server draw the whole catalogue. The wishlist no longer sends every product to the browser. Big imports go in batches of 100 with progress. Vercel's network now keeps the API's public answers for a minute, so most of the shop's requests never wake the API or the database; any change saved in the admin clears them at once. A mobile number can place at most 3 website orders in 24 hours, so fake cash-on-delivery orders can't pile up from one number.
- **Database:** the live API now builds the database indexes itself. Before, only a developer's computer did. Orders and product lists make fewer trips to the database.
- **Less JavaScript:** a shop page now starts with about a third less JavaScript (the shop and product pages: about 1,000 KB down to about 630 KB). The form-checking code loads only on the checkout, smooth scrolling's code only on computers with a mouse or trackpad, and the animation code just after the page is up. Every animation looks the same.
- **Checked:** all tests pass (server 149, shop 59, shared 54). A production build was checked in Chrome: no blocked content on 8 pages, and the headers are all there.

## 1. Photos: smaller, still sharp

**The shop's own photos** (`client/public/images`, 40 files):

- Re-saved as JPEG at quality 75 (mozjpeg, progressive) and converted to standard sRGB colour. They keep the same names and the same width and height.
- **Total: 6,173 KB down to 3,303 KB (46% smaller).** Each photo was compared side by side with the original before replacing it.
- Browsers keep them for 30 days (`Cache-Control` in `client/next.config.ts`), so returning shoppers don't download them again.

**Photos from Unsplash and Cloudinary** (`client/src/lib/images.ts`, `client/src/lib/image-loader.ts`):

- The shop asks Unsplash or Cloudinary for a copy the right width for the screen, in AVIF or WebP when the browser supports them. A phone gets a small copy and a large screen a large one.
- **Not blurry:** sizes go up to 2560 px wide, enough for a retina laptop showing a photo at full width. The browser picks the copy for its own screen and pixel density, so it never stretches a small photo.
- The product page now tells the browser how wide its main photo really is (`product-gallery.tsx`), so it picks the right copy.

Example: one Unsplash photo from the import files, at quality 75:

| Where it's shown | Before (the same 900 px photo everywhere) | Now |
| --- | --- | --- |
| Product card on a phone | 233 KB | 26 KB to 98 KB (384 to 640 px) |
| Main product photo, big retina screen | 233 KB, stretched to fit | about 660 KB (1440 px), sharp |

Big screens may download more than before, but they now show a sharp photo instead of a stretched one. Phones download much less.

**Adding new photos later:** the note at the top of `client/src/constants/images.ts` says how. In short: give a changed photo a new file name, so browsers don't keep showing the old one. Save it as JPEG quality 75, at most 1920 px wide.

## 2. Speed and smoothness

- **Product cards carry less data.** Each card's quick-add button now gets only what it needs (name, prices, sizes, colours, photos), not the whole product. The shop page with 24 products is 603 KB before compression (it was 629 KB). **Over the network it's 53 KB**, since the hosting compresses it.
- **The second (hover) photo on each card isn't downloaded on phones.** Phones can't hover, so that photo was wasted data.
- **Lazy loading** was already in place: photos below the first screen load only as you scroll to them. The new photo sizes work with it.
- **Wishlist:** the page used to send every product in the shop to the browser and pick out the saved ones there. With 523 products that's a very heavy page. Now it asks only for the saved products (`/wishlist/items`, up to 100 at a time), and the browser keeps the answer for 30 seconds.

### Less JavaScript on phones

A phone has to download, read and run a page's JavaScript before the page answers taps. Every shop page started with about 1 MB of it (about 400 KB compressed). Three things were in it on every page without being needed there:

- **The form-checking library (zod, 106 KB, plus 37 KB of shared rules).** It came along with one number, the most of one item a cart can hold (`MAX_LINE_QUANTITY`), which the cart takes from the shared package. Only the checkout's form and the admin use zod.
- **GSAP and Lenis (133 KB),** for smooth wheel scrolling and for sections fading in as you scroll. Smooth scrolling is switched off on phones, but phones downloaded it anyway.
- **motion (148 KB),** for the header's animations (the announcement bar, the category menu, the search panel) and the wishlist hearts.

What changed:

- **Shared package** (`shared/`): the values the shop's pages use in the browser (the cart limit, the ways to pay, the delivery charges) are in files without zod (`store-settings.ts`, `payment-methods.ts`, `delivery.ts`). The package is marked free of side effects (`"sideEffects": false`), so a page gets only the files it uses. A test (`browser-modules.test.ts`) fails if zod finds its way back into those files.
- **Track order and order confirmation** read the last order from its own small file (`features/checkout/lib/last-order.ts`), so they no longer load the checkout's form rules.
- **Smooth scrolling** loads Lenis and GSAP just after the page is up, and only on computers with a mouse or trackpad. Phones never download Lenis.
- **Sections fading in as you scroll** are now drawn by the browser's own transitions (CSS in `globals.css`), with the same timing and curves as before. They no longer need GSAP, and browsers run them without holding up the page, which is smoother on cheap phones. Also fixed: a section you jump past (the End key, a link further down the page) used to stay hidden until you scrolled back up to it.
- **motion** uses its light components, and its animation code (about 100 KB) loads just after the page is up (`components/motion/motion-features-provider.tsx`). The animations are the same.
- **GSAP stays on the home page only,** for the hero slideshow, the offer strip and the photo that drifts behind it. The home page is the one page that animates from the first second.

JavaScript each page loads before it's usable (before compression; compressed in brackets). Measured with `next analyze` on the same code before and after:

| Page | Before | After | Smaller by |
| --- | --- | --- | --- |
| Home | 996 KB (396 KB) | 738 KB (297 KB) | 26% |
| Shop, categories, collections, search | 1,005 KB (399 KB) | 633 KB (255 KB) | 37% |
| Product | 993 KB (395 KB) | 621 KB (251 KB) | 37% |
| Cart | 981 KB (389 KB) | 611 KB (245 KB) | 38% |
| Checkout | 1,026 KB (405 KB) | 764 KB (297 KB) | 26% |
| Order confirmation, track order | 981 to 985 KB | 608 to 612 KB | 38% |
| Wishlist, about, contact, policies | 971 to 988 KB | 599 to 617 KB | 38% |

Of what's left on a shop page, 457 KB is Next.js and React themselves.

Downloaded by a phone in Chrome before the page is usable, on the live site before and after the change (pull request #38):

| Page | Before | After | Smaller by |
| --- | --- | --- | --- |
| Home | 336 KB | 251 KB | 25% |
| Shop | 337 KB | 242 KB | 28% |
| Product | 334 KB | 203 KB | 39% |
| Cart | 330 KB | 201 KB | 39% |

The shop page comes out higher than the product and cart pages because its 24 photos hold back the moment the browser counts the page as loaded, so about 40 KB of code that arrives just after the page is up gets counted too. The page itself asks for about as much script as they do, with no GSAP and no Lenis.

After the page is up, every page fetches motion's animation code (about 40 KB compressed), and computers with a mouse also fetch Lenis and GSAP. Next.js also fetches, in the background, the pages that visible links point to, so a tap opens them at once. For the home page's link that includes GSAP, even though the page you're on doesn't use it.

**Checked** on a production build in Chrome, as a phone and as a laptop (25 checks, all passing, no errors in the browser):

- A phone never downloads Lenis. The shop, product and cart pages don't load GSAP for themselves.
- Sections wait hidden below the screen, ease in when scrolled to, and end exactly as drawn. Jumping past them shows them.
- The search panel opens on a phone and on a laptop (the pill grows into the panel). The category menu fades in on hover, the wishlist heart springs, and the announcement bar rotates.
- On a laptop, the wheel glides, and the photo behind the offer strip drifts as the page scrolls.
- With reduced motion turned on, nothing waits hidden and Lenis isn't loaded.
- An order placed through the checkout reached the confirmation page, and track order filled itself in and found the order.

**On the live site,** after the merge, the same 25 checks ran again (without placing an order, which would be a real one there): 24 passed, with no errors in the browser. The one miss is the photo effect above: on a laptop, Lenis started downloading before the shop page's photos had finished, so the check counted it at the start. The page's HTML doesn't ask for Lenis or GSAP; they arrive after the page is up, as they should.

## 3. Security

**Security headers on every page** (`client/next.config.ts`):

| Header | What it stops |
| --- | --- |
| Content-Security-Policy | Scripts from other sites, the shop shown inside another site's frame, forms sending data elsewhere, plugins |
| Strict-Transport-Security (2 years) | Browsers opening the shop over plain `http://` |
| X-Frame-Options: DENY | Another site hiding the shop in a frame to trick clicks |
| X-Content-Type-Options: nosniff | Browsers guessing a file's type and running it as a script |
| Referrer-Policy | Full page addresses leaking to other sites |
| Permissions-Policy | Camera, microphone and location, which the shop never needs |

The `X-Powered-By: Next.js` header is gone too, so the site doesn't advertise what it runs on. The API already had the same protection (`helmet`).

**Other fixes:**

- **The example secret is refused.** If `JWT_SECRET` on the live site is still the example from `.env.example` (it starts with `change-me`), admin sign-in is switched off, with a clear message. That example is public, so anyone could have made their own admin login with it. **Check yours before merging (see "What's left").**
- **The shop's cache can't be abused.** Refreshing the shop's cache was open to anyone, so a script could empty it over and over and send every visitor's page to the database. Now only your signed-in admin refreshes it straight away. Anyone else's request does it at most once every 30 seconds, in the background, while shoppers keep getting the cached pages.
- **The admin's name is no longer public.** The homepage data the shop reads said which admin last published it. Only the admin screens show it now.
- **Changing the password cancels old reset links.** Before, a "forgot password" link sent earlier still worked after you changed the password.
- **Plain database error for shoppers.** When the database is down, the live site no longer shows the developer hint about Atlas's IP list.
- **The homepage photo "focus" field accepts only a position** (like `50% 30%` or `center top`), so nothing else can be slipped into the page's styles through it.
- **Sign-in survives small clock differences.** Vercel runs several servers. If one's clock is a few seconds ahead, its sign-ins are no longer refused by another.
- **The admin's sign-in cookie now covers the whole site** (it was limited to `/api/v1`). That's what lets the shop's server recognise your cache refreshes. The old cookie is cleared when you sign in.
- **Personal details:** two home IP addresses were removed from the 1 December progress log.

### Four smaller fixes, later the same day

- **Signing out ends that sign-in everywhere.** It used to clear the cookie in that browser only, so a copy of it (taken from a shared computer, say) kept working for up to a day. Now each sign-in has its own id, and signing out records it, so the API refuses that sign-in from anywhere. Your other sign-ins (your phone, say) carry on; changing the password still ends them all. The record is deleted by the database once the sign-in would have run out anyway. Sign-ins made before this was added run out within a day, as before.
- **"Forgot password" takes the same time for every email.** It answered a little slower for an admin's email, since it saved the link and sent the email first, which hinted at which emails are admins. Now it answers before looking the email up, and does the rest just after (Vercel keeps it running until the email is sent). Asking twice at the same moment still sends one email.
- **Stock counts above 10 are private.** The shop was told the exact count of every size and colour, so anyone could read your stock. Now it's told the exact count up to 10, and "10" above that. Nothing changes for shoppers: 10 is the most one order line can hold, and "Only 2 left" still shows. The admin still sees the real counts.
- **Mistyped addresses in the settings fail clearly.**
  - The shop's `API_URL` is checked before the build. If it's missing on Vercel, isn't a web address, or ends in `/api/v1`, the build stops and says what to fix, and the last good deployment stays live. Before, the build went on and every page failed with "Couldn't reach the API".
  - The API's `CORS_ORIGINS`: a trailing slash is dropped (with it, the entry never matched), and an entry that isn't a site's address is left out with a message in the log. It doesn't stop the API, since the shop calls the API on its own address and rarely needs this list.
  - If email is set up but `SITE_URL` isn't, the log says the reset links would point to localhost.

## 4. Traffic and rate limiting

**Already in place before this pass:**

| What | Limit |
| --- | --- |
| Whole API | 300 requests a minute per IP |
| Admin sign-in | 10 wrong passwords per 15 minutes per IP (correct ones don't count) |
| Placing orders | 20 per 10 minutes per IP |
| Order lookup | 10 failed lookups per 15 minutes per IP |
| Password reset | 5 emails and 10 failed resets per 15 minutes per IP |
| Request size | 1 MB (10 MB for the product import) |
| Double orders | A double click or a retry can't place the same order twice (checkout key) |

The sign-in, order, lookup and reset counts are kept in the database, so they hold across all of Vercel's copies of the API. The 300-a-minute limit is counted by each copy on its own; it's only there to stop floods.

**Added in this pass:**

- **"Load more" fetches one page at a time.** It used to redraw every product shown so far on each click: with your 523 products, the tenth click sent 4.2 MB. Now it asks `/shop/more` for the next 24 products only (about 15 KB, answered in 10 to 20 ms once warm) and adds them in the browser. There's no limit to how far a shopper can go. The address follows (`?page=12`), so a reload comes back to about the same place. Opening a product and coming back keeps everything loaded. Without the page's scripts, Load more is still a normal link.
- **A page load draws at most 10 pages (240 products).** That's for a reload after many Load mores, or a link like `?page=1000`, which would otherwise make the server draw the whole catalogue at once. Load more carries on from there.
- Checked in Chrome with your 523 products: 11 Load mores reached 288 products with no product shown twice. Coming back from a product kept all 288, a reload drew 240 and Load more carried on, and a new sort started the list again.
- **The wishlist lookup** takes at most 100 products per request, and browsers reuse its answer for 30 seconds.
- **The cache refresh** is limited to once per 30 seconds for anyone but the admin (see Security).
- **Big imports go in batches.** The admin's Import dialog sends 100 products at a time and shows "Importing… N of M products done". If the connection drops halfway, the products already saved stay saved. The rest are listed as not imported. Importing the same file again skips the saved ones, since their product codes are taken, and adds the rest.

### Vercel keeps the public answers

Every page the shop draws needs the products, the store details, the collections and the homepage from the API. Each of those requests woke the API in Washington, which then asked the database (about 0.2 seconds a trip). On the live site the product list took 1.4 seconds, and with your 523 products it's a much bigger answer. Now Vercel's network keeps a copy of those answers (`server/src/core/cache/public-cache.ts`):

- **For a minute,** the time the shop keeps its own copy. The shop's server gets the answer in milliseconds, without waking the API or the database, and those requests don't count towards the 300-a-minute limit.
- **Your changes still show at once.** Any change saved in the admin deletes every copy before the admin gets its answer, so the shop's refresh straight after finds the new data. A new order deletes them too, since stock went down, in the background so the shopper doesn't wait.
- **If the API or the database fails,** Vercel serves the last good copy for up to a day instead of an error.
- **Never kept:** errors, the health check, anything from the admin, and orders.

Nothing is kept on a computer or in the tests, so 8 new tests check the headers and the clearing. The copies are cleared before an admin's answer goes out. A refused change or a sign-in clears nothing. A change still goes through if clearing fails, and it waits 3 seconds at most. An order sent twice clears once. On the live site, after pull request #39, the second request for each public answer came from Vercel's copy (`X-Vercel-Cache: HIT`), and the product list came in about 0.25 seconds instead of 1.4. Whether an admin save clears them there is still to check (see What's left).

### 3 website orders a day per mobile number

The order limit above counts by IP address, and a phone gets a new one by switching between Wi-Fi and mobile data. A fake cash-on-delivery order costs you a delivery trip, so the API now also counts by mobile number (`WEBSITE_ORDERS_PER_PHONE` in `server/src/modules/orders/order.service.ts`):

- **3 website orders in any 24 hours** per mobile number, whatever the way to pay. The 4th is refused, and the checkout says: "You've already placed 3 orders in the last 24 hours with this mobile number. To order more, message us on WhatsApp." Nothing is saved and no stock is held.
- **Not counted:** cancelled orders, and orders you enter in the admin (**Create order**), which are never limited. A real customer who wants a 4th order can message you and you enter it, or you cancel a fake one, which frees a place.
- **A checkout sent again** (a double click, or a retry after a dropped connection) still gets its order back, as before.
- **Sending orders all at once doesn't get round it.** The count is checked again inside the database transaction that saves the order, and orders for one number are saved one after the other there. In the tests, 6 orders sent at the same moment gave exactly 3 saved and 3 refused, with stock held for the 3 only.

5 new tests cover these. Another number is never affected.

### Product lists: measured, left as they are

The product list sends every detail of each product, and the question was whether a smaller list would help. Measured with your 523 products, it doesn't, for now:

- The whole list is 532 KB, but only 38 KB as it travels (compressed).
- Fields only the product page needs are about 11% of it, and fields nothing uses about 13%: about 5 KB compressed, a few milliseconds.
- The shop draws every product page from that one list. Fetching each product separately instead would make 523 more requests to the API on every deploy, over its 300-a-minute limit.
- Vercel's 4.5 MB limit on one answer fits about 4,000 products at this size, so there's plenty of room. Worth revisiting only if the catalogue grows towards that.

## 5. Database

- **The live API now builds the database indexes.** It was set to build them only on a developer's computer. So the live database had only the indexes a developer's computer built while connected to it, and none for anything added since. Without an index, finding a product by its link or listing a category reads every product. Duplicate product links, product codes and checkout keys are then stopped only by the API's own checks, not by the database. The API now builds any missing index once it connects. If one can't be built (for example, two products already share a link), it's logged and the others are still built.
- **Fewer trips to the database.** The database is far from the API (about 0.2 seconds a trip), so each trip counts:
  - Placing an order checks for a repeated order at the same time as it loads the products, not after. That's one trip less per order.
  - The demo switch check, made for every product list and product page, reads the setting and looks for demo products at the same time.
  - The import works out all the new products' links in one query, and saves 8 products at a time instead of one after another.
- Earlier today: the API reconnects to the database straight away after Vercel lets the connection drop, instead of answering "can't reach the database" (see the progress log).

## How it was checked

- **Tests:** server 149, shop 59, shared 54, all passing. New tests cover the photo sizes, the cache refresh rules, the wishlist lookup, index building, the import's links in file order, each security fix above, Load more's `/shop/more`, the shared files the shop's pages load in the browser, Vercel's copies of the public answers, and the limit per mobile number, signing out, "Forgot password" answering before its lookup, the stock shoppers see, and the settings checks. Type checks and lint are clean.
- **A production build, run locally:**
  - Chrome loaded 8 pages (home, shop, a product, wishlist, cart, about, order tracking, a category) with no content blocked by the new security rules.
  - All the headers were present, and photos came in the expected sizes.
  - The wishlist lookup returned the saved products in order and ignored unknown ones.

## What's left

### You need to do these (settings, not code)

1. **Sign out of the admin on the live site and sign in again.** That gives you the new cookie; until then, your own saves reach the shop within 30 seconds instead of at once. It also checks `JWT_SECRET`: if sign-in says it's off because the secret is the example, replace it in Vercel (the project's Settings, then Environment Variables) and redeploy. To make a new one, run:
   `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
2. **Watch the first deploy after importing your products.** Each deploy builds a page for every product (607 pages with your 523). Locally that took 84 seconds, but the first try had 16 product pages that took over a minute and had to be retried; two more builds were clean. If a deploy on Vercel fails or gets very slow, tell me: the fix is to build only some product pages ahead and the rest on their first visit. The import itself is fine at 100 products a file: nothing in the code sets a time limit, so the API gets Vercel's default of 300 seconds a request, far more than a file needs.
3. **Tell me where your MongoDB Atlas database is** (Atlas: your cluster's region, for example Mumbai or Singapore). The API runs in Washington, USA (Vercel's default), so every database trip takes about 0.2 seconds. Moving the API next to the database is the **biggest speed improvement left**, for the shop and the admin. It's a small setting once I know the region.
4. **Remove the `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` lines from `server/.env` on your computer.** The admin account exists, and only the create-admin script reads them, on a brand-new database. The password doesn't need to sit in a file.
5. **Save one change in the admin and tell me.** Vercel now keeps the public answers on the live site. Any change you'd make anyway will do. I'll check from outside that it cleared Vercel's copies. That's the one part the tests can't show, since nothing is kept on a computer.

### Code work left, most important first

1. **The shop's own server and the 300-a-minute limit.** When a page isn't cached, the shop's server asks the API for data, and those requests can all come from the same Vercel address. Most are now answered by Vercel's copies (section 4) and never reach the API, so a busy hour is much less likely to hit the limit. If pages still fail in a busy hour after going live, let the shop's own server through with a secret header.
2. **Smoothness on cheap phones:**
   - Pause the offer strip's animation while it's off screen.
   - Don't download hero slides before they're shown.
   - Replace Next's `priority` photo option, which this Next version marks as deprecated.
   - Make the cart and wishlist redraw less.
   - Lighten the frosted-glass (blur) effect, which is heavy for cheap phones.
   - The home page still starts with GSAP (111 KB) for its hero slideshow. It could load just after the first slide shows, if the home page feels slow on cheap phones.
3. **Monitoring.**
   - **Is the site up:** `/api/v1/health` now asks the database itself and answers `503` when it doesn't answer, so an uptime check only needs the status. UptimeRobot (free) can open it and the home page every 5 minutes and email you when either fails. Ready for later: it needs only your account, no more code.
   - **What broke:** nothing tells you yet when a page or the API fails for one shopper while the site is up. Error tracking (Sentry has a free plan) would; put off for now.
4. **Outside scripts:** if you add any later (analytics, chat, eSewa or Khalti widgets), the security headers must be updated to allow them, or browsers will block them.
5. **The IP addresses removed from the 1 December log are still in git history.** That matters only if the repository is public.

### Photo upload from the admin (your request)

You asked that photos uploaded from the admin panel be compressed, and not blurry.

- **Today the admin has no photo upload.** Products take photo links, and upload has been on hold since 3 December.
- **Here's how it would work:**
  1. The browser shrinks the photo before uploading. The longest side becomes at most 2560 px, and photos are never enlarged. It's saved at quality 85. A 5 MB phone photo usually ends up under 1 MB, with no visible difference.
  2. The photo is stored on Cloudinary (free plan).
  3. The shop asks Cloudinary for the right size for each screen. That part is already built, the same way as for Unsplash photos now.
- **Not blurry:** 2560 px is more than any page needs. A product page's main photo is at most 672 px wide on a computer (1,344 px on a retina screen), and on a phone it's the screen's width (about 1,200 px on a sharp phone). Quality 85 looks the same as the original.
- **What's needed:** a free Cloudinary account (its cloud name and an upload setting), and your go-ahead to restart the photo upload work.
