import { MessageCircle, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { WhatsAppIcon } from "@/components/icons/brand-icons";
import { Reveal } from "@/components/motion/scroll-reveal";
import { freeDeliveryText, offeredPaymentMethods, offersCashOnDelivery } from "@/features/store/lib/delivery-text";
import { socialProfiles } from "@/features/store/lib/social-profiles";
import type { Store } from "@/features/store/models/store.model";
import { ROUTES } from "@/constants/routes";

/** The strip above the footer. Delivery and payment follow the admin's Settings › Delivery & payment. */
function promises({ delivery, paymentMethods }: Store) {
  const wallets = offeredPaymentMethods(paymentMethods).filter((method) => method.value !== "cod");
  return [
    {
      icon: Truck,
      title: "Valley delivery",
      body: freeDeliveryText(delivery) ?? `${delivery.insideValleyTime} inside Kathmandu Valley`,
    },
    offersCashOnDelivery(paymentMethods)
      ? { icon: ShieldCheck, title: "Cash on delivery", body: "Pay at your door, anywhere in Nepal" }
      : { icon: ShieldCheck, title: "Easy payment", body: `Pay with ${wallets.map((method) => method.label).join(" or ")}` },
    { icon: RotateCcw, title: "Easy exchange", body: "Size swaps within 7 days of delivery" },
    { icon: MessageCircle, title: "Order on WhatsApp", body: "Real people, quick replies" },
  ];
}

export function SiteFooter({ store }: { store: Store }) {
  const columns = [
    { title: "Shop", links: store.navigation.map((item) => ({ label: item.label, href: item.href })) },
    {
      title: "Help",
      links: [
        { label: "Track your order", href: ROUTES.trackOrder },
        { label: "Delivery & returns", href: ROUTES.policies },
        { label: "Size guide", href: `${ROUTES.policies}#sizing` },
        { label: "Contact us", href: ROUTES.contact },
        { label: "Wishlist", href: ROUTES.wishlist },
      ],
    },
    {
      title: "About",
      links: [
        { label: "Our story", href: ROUTES.about },
        { label: "Privacy policy", href: `${ROUTES.policies}#privacy` },
        { label: "Terms of sale", href: `${ROUTES.policies}#terms` },
      ],
    },
  ];

  return (
    <footer className="mt-auto border-t border-border">
      <div className="bg-surface">
        <Reveal as="ul" variant="stagger" className="container-page grid grid-cols-2 gap-x-4 gap-y-6 py-8 lg:grid-cols-4 lg:py-10">
          {promises(store).map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex flex-col gap-2 sm:flex-row sm:gap-3">
              <Icon aria-hidden="true" className="size-5 shrink-0 text-editorial" strokeWidth={1.6} />
              <div>
                <p className="text-sm font-bold">{title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </Reveal>
      </div>

      <div className="container-page grid gap-10 py-10 lg:grid-cols-12 lg:py-14">
        <div className="lg:col-span-4">
          <p className="heading-display text-2xl font-semibold">
            {store.name}
            <span className="text-accent">.</span>
          </p>
          {store.tagline && <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">{store.tagline}</p>}
          {(store.contact.address || store.contact.phone) && (
            <address className="mt-5 grid gap-1 text-sm not-italic text-muted-foreground">
              {store.contact.address && <span>{store.contact.address}</span>}
              {store.contact.phone && (
                <a href={`tel:${store.contact.phone.replace(/[^\d+]/g, "")}`} className="hover:text-foreground">
                  {store.contact.phone}
                </a>
              )}
            </address>
          )}
          <div className="mt-5 flex gap-1">
            {store.social.whatsapp && (
              <a href={store.social.whatsapp} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="grid size-10 place-items-center border border-border transition-colors hover:border-foreground">
                <WhatsAppIcon className="size-[1.125rem]" />
              </a>
            )}
            {socialProfiles(store.social).map(({ key, label, href, Icon }) => (
              <a key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="grid size-10 place-items-center border border-border transition-colors hover:border-foreground">
                <Icon className="size-[1.125rem]" />
              </a>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
          {columns.map((column) => (
            <div key={column.title}>
              <p className="eyebrow mb-4 text-muted-foreground">{column.title}</p>
              <ul className="grid gap-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="text-sm text-foreground transition-colors hover:text-accent">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-3 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 {store.name}. Prices in NPR, inclusive of VAT.</p>
          <ul className="flex flex-wrap gap-1.5" aria-label="Payment methods">
            {offeredPaymentMethods(store.paymentMethods).map((method) => (
              <li key={method.value} className="rounded-xs border border-border px-2 py-1 text-2xs font-semibold text-foreground">
                {method.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
