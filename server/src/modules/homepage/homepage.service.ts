import type {
  HomepageConfiguration,
  HomepageConfigurationInput,
} from "@clothing-store/shared";

import type { AuthenticatedAdmin } from "../../core/middleware/authenticate-admin.js";

import { AppError } from "../../core/errors/app-error.js";

import {
  HOMEPAGE_CONFIGURATION_ID,
  HomepageConfigurationModel,
} from "./homepage.model.js";

export type HomepageResponse = {
  configuration: HomepageConfiguration | null;
  updatedAt?: string;
  updatedBy?: string;
};

/**
 * Get the current homepage configuration.
 */
export async function getHomepageConfiguration(): Promise<HomepageResponse> {
  const record = await HomepageConfigurationModel.findById(
    HOMEPAGE_CONFIGURATION_ID,
  ).lean();

  if (!record) {
    return {
      configuration: null,
    };
  }

  return {
    configuration: record.configuration as HomepageConfiguration,
    updatedAt: record.updatedAt?.toISOString(),
    updatedBy: record.updatedBy?.name ?? undefined,
  };
}

/**
 * Save the homepage configuration.
 */
export async function saveHomepageConfiguration(
  configuration: HomepageConfigurationInput,
  admin: AuthenticatedAdmin,
): Promise<HomepageResponse> {
  await HomepageConfigurationModel.updateOne(
    {
      _id: HOMEPAGE_CONFIGURATION_ID,
    },
    {
      $set: {
        configuration,
        updatedBy: {
          id: admin.id,
          name: admin.name,
        },
      },
    },
    {
      upsert: true,
      runValidators: true,
    },
  );

  const saved = await getHomepageConfiguration();

  if (!saved.configuration) {
    throw new AppError(
      500,
      "Homepage configuration could not be saved",
      "INTERNAL_ERROR",
    );
  }

  return saved;
}