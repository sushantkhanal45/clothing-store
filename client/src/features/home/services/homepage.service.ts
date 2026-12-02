import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { homepageConfig } from "@/config/homepage.config";
import { storeConfig } from "@/config/store.config";
import { CACHE_TAGS } from "@/constants/app";
import { getStore } from "@/features/store/services/store.service";
import type { HomepageConfiguration, HomepageSection } from "../models/homepage.model";

/**
 * Homepage sections from homepage.config.ts. The Instagram section links to the store's
 * Instagram as saved in the admin (Settings › Social links), and is hidden when there's none.
 */
export async function getHomepage(): Promise<HomepageConfiguration> {
  "use cache";
  // Same lifetime and tag as getStore, so saving Settings refreshes the Instagram links too.
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.store);
  const instagram = (await getStore()).social.instagram;
  const configInstagram = storeConfig.social.instagram;
  return {
    ...homepageConfig,
    sections: homepageConfig.sections.map((section) =>
      section.type === "instagram"
        ? {
            ...section,
            enabled: section.enabled && Boolean(instagram),
            profileUrl: instagram ?? "",
            // Posts that point at the profile follow the new link; links to single posts stay.
            posts: section.posts.map((post) => (post.href === configInstagram || !post.href ? { ...post, href: instagram ?? "" } : post)),
          }
        : section,
    ),
  };
}

/** Only enabled sections render, in configured order. */
export function enabledSections(config: HomepageConfiguration): HomepageSection[] {
  return config.sections.filter((section) => section.enabled);
}
