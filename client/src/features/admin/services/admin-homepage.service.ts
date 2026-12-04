import { adminRequest } from "./admin-api";
import type { HomepageConfiguration } from "@clothing-store/shared";

export type AdminHomepageResponse = {
  configuration: HomepageConfiguration | null;
  updatedAt?: string;
  updatedBy?: string;
};

/**
 * Always retrieve the latest saved homepage configuration.
 */
export function getAdminHomepage(
  signal?: AbortSignal,
): Promise<AdminHomepageResponse> {
  return adminRequest<AdminHomepageResponse>("/homepage", {
    signal,
    cache: "no-store",
  });
}

/**
 * Save the complete homepage configuration.
 */
export function updateAdminHomepage(
  configuration: HomepageConfiguration,
): Promise<AdminHomepageResponse> {
  return adminRequest<AdminHomepageResponse>("/homepage", {
    method: "PUT",
    body: configuration,
  });
}