import "server-only";
import { homepageConfig } from "@/config/homepage.config";
import type { HomepageConfiguration, HomepageSection } from "../models/homepage.model";

export async function getHomepage(): Promise<HomepageConfiguration> {
  "use cache";
  return homepageConfig;
}

/** Only enabled sections render, in configured order. */
export function enabledSections(config: HomepageConfiguration): HomepageSection[] {
  return config.sections.filter((section) => section.enabled);
}
