import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCollectionPage, listCollectionSlugs } from "@/features/catalog/services/browse.service";
import { ListingView } from "@/features/catalog/views/listing-view";
import { ROUTES } from "@/constants/routes";

export async function generateStaticParams() {
  return (await listCollectionSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const page = await getCollectionPage((await params).slug);
  return page ? { title: page.title, description: page.description } : {};
}

export default async function CollectionPage({ params, searchParams }: PageProps<"/collections/[slug]">) {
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
