import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getProductBySlug, getRelatedProducts, listProductSlugs } from "@/features/catalog/services/catalog.service";
import { ProductDetailSkeleton, ProductDetailView } from "@/features/catalog/views/product-detail-view";
import { getStore } from "@/features/store/services/store.service";
import { formatNPR } from "@/lib/money";

export async function generateStaticParams() {
  return (await listProductSlugs()).map((slug) => ({ slug }));
}

/** Title, description and image for search engines and social link previews. */
export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return {};
  const image = product.images[0]?.url;
  const description = `${formatNPR(product.sellingPrice)} · ${product.description}`;
  return {
    title: product.name,
    description,
    openGraph: { title: product.name, description, type: "website", images: image ? [{ url: image, alt: product.images[0]!.alt }] : [] },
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
