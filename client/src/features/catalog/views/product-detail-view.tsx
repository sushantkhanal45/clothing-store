import { ChevronDown, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { ROUTES } from "@/constants/routes";
import { ProductCarousel } from "@/features/home/components/product-carousel";
import { chargeText, paymentShortText, valleyChargeText } from "@/features/store/lib/delivery-text";
import type { Store } from "@/features/store/models/store.model";
import { ProductCard } from "../components/product-card";
import { Price } from "../components/price";
import { ProductGallery } from "../components/product/product-gallery";
import { PurchasePanel } from "../components/product/purchase-panel";
import { SelectedColourProvider } from "../components/product/selected-colour";
import type { ProductSummary } from "../models/product.model";

type ProductDetailViewProps = {
  product: ProductSummary;
  related: ProductSummary[];
  store: Store;
};

/** Product detail page: gallery, purchase panel, details and related products. */
export function ProductDetailView({ product, related, store }: ProductDetailViewProps) {
  const department = store.navigation.find((item) => item.href === ROUTES.category(product.categorySlug.split("-")[0]!));
  const { delivery } = store;
  const firstColour = product.colours[0]?.name ?? "";

  return (
    <div className="pb-24 lg:pb-0">
      <div className="container-page pt-4 lg:pt-8">
        <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href={ROUTES.home} className="hover:text-foreground">Home</Link>
            </li>
            {department && (
              <>
                <li aria-hidden="true">/</li>
                <li>
                  <Link href={department.href} className="hover:text-foreground">{department.label}</Link>
                </li>
              </>
            )}
            <li aria-hidden="true">/</li>
            <li>
              <Link href={ROUTES.category(product.categorySlug)} className="hover:text-foreground">{product.categoryName}</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-foreground">{product.name}</li>
          </ol>
        </nav>

        {/* The colour picked in the purchase panel picks the gallery's photos. */}
        <SelectedColourProvider initial={firstColour}>
        <div className="mt-4 grid gap-8 lg:mt-6 lg:grid-cols-12 lg:gap-12">
          {/* Gallery */}
          <div className="lg:col-span-7">
            <ProductGallery images={product.images} initialColour={firstColour} />
          </div>

          {/* Info */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)]">
              <div className="flex flex-wrap gap-1.5">
                {product.flags.newArrival && <Badge tone="new" className="border border-border">New</Badge>}
                {product.flags.bestSeller && <Badge tone="bestseller">Bestseller</Badge>}
                {product.flags.onSale && product.availability === "ACTIVE" && <Badge tone="sale">Sale</Badge>}
              </div>
              <p className="mt-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{product.categoryName}</p>
              <h1 className="heading-display mt-1 text-display-sm lg:text-display-md">{product.name}</h1>
              <Price sellingPrice={product.sellingPrice} originalPrice={product.originalPrice} size="lg" className="mt-3" />
              <p className="mt-1 text-xs text-muted-foreground">Inclusive of VAT. Delivery calculated at checkout.</p>

              <div className="mt-6 border-t border-border pt-6">
                <PurchasePanel product={product} whatsapp={store.social.whatsapp} />
              </div>

              <ul className="mt-6 grid gap-3 rounded-xs bg-surface p-4 text-sm">
                <li className="flex gap-3">
                  <Truck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-editorial" />
                  <span>
                    Kathmandu Valley: {delivery.insideValleyTime}, {valleyChargeText(delivery)}. Rest of Nepal: {delivery.outsideValleyTime},{" "}
                    {chargeText(delivery.outsideValleyFee)}.
                  </span>
                </li>
                <li className="flex gap-3">
                  <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-editorial" />
                  <span>{paymentShortText(store.paymentMethods)}.</span>
                </li>
                <li className="flex gap-3">
                  <RotateCcw aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-editorial" />
                  <span>
                    Easy size exchange within 7 days.{" "}
                    <Link href={`${ROUTES.policies}#returns`} className="font-semibold underline underline-offset-4 hover:text-accent">
                      Details
                    </Link>
                  </span>
                </li>
              </ul>

              <div className="mt-6 divide-y divide-border border-y border-border">
                <Disclosure title="Description" defaultOpen>
                  <p>{product.description}</p>
                </Disclosure>
                {product.specs && product.specs.length > 0 && (
                  <Disclosure title="Specifications">
                    <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 gap-y-2">
                      {product.specs.map((spec) => (
                        <Fragment key={spec.label}>
                          <dt className="font-semibold text-foreground">{spec.label}</dt>
                          <dd>{spec.value}</dd>
                        </Fragment>
                      ))}
                    </dl>
                  </Disclosure>
                )}
                <Disclosure title="Details and care">
                  <ul className="list-disc space-y-1 pl-5">
                    {product.details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                    <li>SKU: {product.sku}</li>
                  </ul>
                </Disclosure>
                <Disclosure title="Delivery and returns">
                  <p>
                    We confirm every order by phone or WhatsApp before dispatch. Read our{" "}
                    <Link href={`${ROUTES.policies}#delivery`} className="font-semibold underline underline-offset-4">
                      delivery
                    </Link>{" "}
                    and{" "}
                    <Link href={`${ROUTES.policies}#returns`} className="font-semibold underline underline-offset-4">
                      returns
                    </Link>{" "}
                    policies.
                  </p>
                </Disclosure>
              </div>
            </div>
          </div>
        </div>
        </SelectedColourProvider>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="container-page section-y">
          <h2 id="related-title" className="heading-display mb-5 text-display-sm lg:mb-7">
            You may also like
          </h2>
          <ProductCarousel label="You may also like">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </ProductCarousel>
        </section>
      )}
    </div>
  );
}

function Disclosure({ title, defaultOpen, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="group py-4 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold select-none">
        {title}
        <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="pt-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </details>
  );
}

/** Product page placeholder while the product loads. */
export function ProductDetailSkeleton() {
  return (
    <div className="container-page pt-4 pb-24 lg:pt-8 lg:pb-16" aria-busy="true">
      <div className="h-3 w-48 animate-pulse bg-surface" />
      <div className="mt-4 grid gap-6 lg:mt-6 lg:grid-cols-12 lg:gap-12">
        <div className="aspect-[3/4] animate-pulse bg-surface lg:col-span-7" />
        <div className="space-y-4 lg:col-span-5">
          <div className="h-8 w-3/4 animate-pulse bg-surface" />
          <div className="h-5 w-32 animate-pulse bg-surface" />
          <div className="mt-6 flex gap-2.5">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="size-9 animate-pulse rounded-full bg-surface" />
            ))}
          </div>
          <div className="flex gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-11 w-12 animate-pulse bg-surface" />
            ))}
          </div>
          <div className="h-12 w-full animate-pulse rounded-full bg-surface" />
        </div>
      </div>
    </div>
  );
}
