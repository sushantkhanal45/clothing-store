import type { Metadata } from "next";
import { ListingView } from "@/features/catalog/views/listing-view";
import { ROUTES } from "@/constants/routes";

export const metadata: Metadata = {
  title: "Shop all",
  description: "Browse the full collection: clothing, footwear and accessories.",
};

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return <ListingView title="Shop all" basePath={ROUTES.shop} searchParams={searchParams} />;
}
