import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategoryPage, listCategorySlugs } from "@/features/catalog/services/browse.service";
import { ListingView } from "@/features/catalog/views/listing-view";
import { ROUTES } from "@/constants/routes";

export async function generateStaticParams() {
  return (await listCategorySlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const page = await getCategoryPage((await params).slug);
  return page ? { title: page.title, description: page.description } : {};
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/categories/[slug]">) {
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
