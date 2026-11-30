import "server-only";
import { demoHomepage } from "@/data/demo/homepage";
import type { HomepageConfiguration, HomepageSection } from "../models/homepage.model";

export async function getHomepage(): Promise<HomepageConfiguration> {
  "use cache";
  return demoHomepage;
}

/** Only enabled sections render, in configured order. */
export function enabledSections(config: HomepageConfiguration): HomepageSection[] {
  return config.sections.filter((section) => section.enabled);
}
