import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { getCatalog } from "@/features/catalog/services/catalog.service";
import { assignSectionProducts } from "@/features/home/lib/assign-section-products";
import { enabledSections, getHomepage } from "@/features/home/services/homepage.service";
import { HomeView } from "@/features/home/views/home-view";

/** The home page's one address, whatever is added to it (e.g. ?utm_source=…). */
export const metadata: Metadata = { alternates: { canonical: ROUTES.home } };

export default async function HomePage() {
  const [homepage, catalog] = await Promise.all([getHomepage(), getCatalog()]);
  const sections = enabledSections(homepage);
  return <HomeView sections={sections} sectionProducts={assignSectionProducts(sections, catalog)} />;
}
