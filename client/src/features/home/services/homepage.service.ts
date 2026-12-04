
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { apiGet } from "@/lib/api";
import { homepageConfig } from "@/config/homepage.config";
import { storeConfig } from "@/config/store.config";
import { CACHE_TAGS } from "@/constants/app";
import { getStore } from "@/features/store/services/store.service";
import type {
  HomepageConfiguration,
  HomepageSection,
} from "../models/homepage.model";

type PublicHomepageResponse = {
  configuration: HomepageConfiguration | null;
};

export async function getHomepage(): Promise<HomepageConfiguration> {
  "use cache";

  cacheLife("minutes");
  cacheTag(CACHE_TAGS.homepage, CACHE_TAGS.store);

  // If the API can't be reached (or doesn't have this route yet, as during the first deploy),
  // the homepage falls back to homepage.config.ts, like getStore does.
  const [response, store] = await Promise.all([
    apiGet<PublicHomepageResponse>("/api/v1/homepage").catch(() => null),
    getStore(),
  ]);

  const configuration = response?.configuration ?? homepageConfig;
  const instagram = store.social.instagram;
  const configInstagram = storeConfig.social.instagram;

  return {
    ...configuration,
    sections: configuration.sections.map((section) =>
      section.type === "instagram"
        ? {
            ...section,
            enabled: section.enabled && Boolean(instagram),
            profileUrl: instagram ?? "",
            posts: section.posts.map((post) =>
              post.href === configInstagram || !post.href
                ? { ...post, href: instagram ?? "" }
                : post,
            ),
          }
        : section,
    ),
  };
}

export function enabledSections(
  config: HomepageConfiguration,
): HomepageSection[] {
  return config.sections.filter((section) => section.enabled);
}
