import { enabledSections, getHomepage } from "@/features/home/services/homepage.service";
import { HomeView } from "@/features/home/views/home-view";

export default async function HomePage() {
  const homepage = await getHomepage();
  return <HomeView sections={enabledSections(homepage)} />;
}
