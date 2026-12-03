import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ROUTES } from "@/constants/routes";
import { getCategoryPage, hasProducts, listCategorySlugs } from "@/features/catalog/services/browse.service";
import { ListingPageSkeleton, ListingView } from "@/features/catalog/views/listing-view";

export async function generateStaticParams() {
  return (await listCategorySlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getCategoryPage(slug);
  if (!page) return {};
  return {
    title: page.title,
    description: page.description,
    // Filtered, sorted and "Load more" versions all point search engines to the plain category page.
    alternates: { canonical: ROUTES.category(slug) },
    ...((await hasProducts(page)) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** The URL (slug) is read inside Suspense, so navigating here shows the skeleton instantly. */
export default function CategoryPage({ params, searchParams }: PageProps<"/categories/[slug]">) {
  return (
    <Suspense fallback={<ListingPageSkeleton />}>
      <Category params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Category({ params, searchParams }: PageProps<"/categories/[slug]">) {
  const { slug } = await params;
  const page = await getCategoryPage(slug);
  if (!page) notFound();

  return (
    <ListingView
      title={page.title}
      description={page.description}
      breadcrumbs={page.breadcrumbs}
      basePath={ROUTES.category(slug)}
      searchParams={searchParams}
      scope={page.scope}
      hiddenFacets={page.hiddenFacets}
    />
  );
}
