import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ROUTES } from "@/constants/routes";
import { getCollectionPage, hasProducts, listCollectionSlugs } from "@/features/catalog/services/browse.service";
import { ListingPageSkeleton, ListingView } from "@/features/catalog/views/listing-view";

export async function generateStaticParams() {
  return (await listCollectionSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getCollectionPage(slug);
  if (!page) return {};
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: ROUTES.collection(slug) },
    ...((await hasProducts(page)) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** The URL (slug) is read inside Suspense, so navigating here shows the skeleton instantly. */
export default function CollectionPage({ params, searchParams }: PageProps<"/collections/[slug]">) {
  return (
    <Suspense fallback={<ListingPageSkeleton />}>
      <Collection params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Collection({ params, searchParams }: PageProps<"/collections/[slug]">) {
  const { slug } = await params;
  const page = await getCollectionPage(slug);
  if (!page) notFound();

  return (
    <ListingView
      title={page.title}
      description={page.description}
      breadcrumbs={page.breadcrumbs}
      basePath={ROUTES.collection(slug)}
      searchParams={searchParams}
      scope={page.scope}
      hiddenFacets={page.hiddenFacets}
    />
  );
}
