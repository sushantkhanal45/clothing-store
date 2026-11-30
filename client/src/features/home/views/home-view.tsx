import type { HomepageSection } from "../models/homepage.model";
import { HeroSection } from "../components/sections/hero-section";

/** Renders configured homepage sections in order. Adding a section type = model + component + one case here. */
function renderSection(section: HomepageSection) {
  switch (section.type) {
    case "hero":
      return <HeroSection section={section} />;
  }
}

export function HomeView({ sections }: { sections: HomepageSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <div key={section.id} data-section={section.type}>
          {renderSection(section)}
        </div>
      ))}
    </>
  );
}
