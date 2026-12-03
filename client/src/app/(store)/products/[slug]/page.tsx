import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getProductBySlug, getRelatedProducts, listProductSlugs } from "@/features/catalog/services/catalog.service";
import { ProductDetailSkeleton, ProductDetailView } from "@/features/catalog/views/product-detail-view";
import { getStore } from "@/features/store/services/store.service";
import { formatNPR } from "@/lib/money";
import { ROUTES } from "@/constants/routes";

/**
 * Next.js 16 (Cache Components) needs at least one slug here. When the shop has no products
 * yet (e.g. the demo products are hidden and none have been added), a placeholder keeps the
 * build working; it isn't a real product, so it shows the not-found page.
 */
export async function generateStaticParams() {
  const slugs = await listProductSlugs();
  return slugs.length ? slugs.map((slug) => ({ slug })) : [{ slug: "__no-products__" }];
}

/** Title, description and image for search engines and social link previews. */
export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return {};
  const image = product.images[0]?.url;
  const description = `${formatNPR(product.sellingPrice)} · ${product.description}`;
  const url = ROUTES.product(product.slug);
  return {
    title: product.name,
    description,
    alternates: { canonical: url },
    openGraph: { title: product.name, description, type: "website", url, images: image ? [{ url: image, alt: product.images[0]!.alt }] : [] },
  };
}

/** The URL (slug) is read inside Suspense, so navigating here shows the skeleton instantly. */
export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <Product params={params} />
    </Suspense>
  );
}

async function Product({ params }: Pick<PageProps<"/products/[slug]">, "params">) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const [related, store] = await Promise.all([getRelatedProducts(product), getStore()]);
  return <ProductDetailView product={product} related={related} store={store} />;
}
