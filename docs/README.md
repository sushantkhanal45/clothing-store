# Documentation

| Document | What it covers |
| --- | --- |
| [Progress log](progress-log/) | What was built each day, decisions made, and what's next. One file per day, named `YYYY-MM-DD.md`. |
| [Image credits](image-credits.md) | Source and licence of every demo photo in `client/public/images/`. |
| [API](api.md) | The Express API's public endpoints (products, orders), how an order is created, and error codes. |
| [Admin accounts plan](admin-accounts-plan.md) | For review: a super admin for support, temporary passwords instead of email resets, and the options for support access ("ghost login"). Nothing built yet. |
| [Product import template](product-import-template.xlsx) | Excel template for adding products in bulk: 34 columns, one row per colour and size, with a filled-in example and a guide to every column. Saved as CSV, it's imported from Products › Import. A copy for download from the admin is in `client/public/templates/`: keep the two the same. The admin's download fills its Category list with the store's own categories. |
| [Status report, 3 December 2026](status-report-2026-12-03.docx) | Word file: how complete the frontend and backend are, what's left in priority order, open decisions and risks. |

## Progress log entries

- [2026-11-30](progress-log/2026-11-30.md): Project setup, design foundation, homepage, search island, shop, full storefront UI, products and orders API
- [2026-12-01](progress-log/2026-12-01.md): Clearer behaviour when the database is unreachable (API retries, storefront error page)
, light search, offers carousel, admin build fix
- [2026-12-02](progress-log/2026-12-02.md): Admin sign-in connected and admin pages protected, Swagger API docs, admin orders, demo products switch, products and stock admin, store details and social links; homepage hero carousel, deals filter, GSAP and smooth scrolling, desktop search panel
- [2026-12-03](progress-log/2026-12-03.md): Admin dashboard with real numbers: sales for 7 or 30 days in Nepal time, orders to handle, products running low, best sellers, recent orders; customers from orders, Running low filter, glass product cards, status report; bulk import and export of products, specifications and photos per colour; settings that save themselves, delivery charges, ways to pay, password change; Track your order page for shoppers; categories managed in the admin
- [2026-12-04](progress-log/2026-12-04.md): Homepage saved from the admin and shown in the shop, custom announcement bar messages; Create order for WhatsApp, phone and in-shop orders; checkout key and cancel fixes; deployed to Vercel; Media library mock-up removed
- [2026-12-05](progress-log/2026-12-05.md): Password reset by email; category photos and Shop by category tiles chosen on the Homepage screen; Sujal's security fixes merged (shared limits, safe links, even sign-in timing); steadier server tests; cancelling orders whose size or product was removed; API docs caught up; homepage photos from other sites
- [2026-12-06](progress-log/2026-12-06.md): Photos show on the live site: served as they are, as Vercel doesn't resize them in this setup; the admin's "can't reach the database" fixed (reconnects after the API sits idle); the demo switch shows the demo products or the store's own, never both

## Writing a new entry

Add `progress-log/YYYY-MM-DD.md` for each working day, using the same headings as the existing entries:

1. **Summary**: two or three sentences on the day's outcome
2. **Done**: what changed, grouped by area
3. **Decisions**: choices that affect future work, with the reason
4. **Commits**: hash and message, oldest first
5. **Open items / next**: known gaps and the planned next step

Then add a line for it in the list above (newest at the bottom).
