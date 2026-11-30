import { getCatalog } from "@/features/catalog/services/catalog.service";
import { assignSectionProducts } from "@/features/home/lib/assign-section-products";
import { enabledSections, getHomepage } from "@/features/home/services/homepage.service";
import { HomeView } from "@/features/home/views/home-view";

export default async function HomePage() {
  const [homepage, catalog] = await Promise.all([getHomepage(), getCatalog()]);
  const sections = enabledSections(homepage);
  return <HomeView sections={sections} sectionProducts={assignSectionProducts(sections, catalog)} />;
}
