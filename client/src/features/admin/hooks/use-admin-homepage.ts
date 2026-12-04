"use client";

import type { HomepageConfiguration } from "@clothing-store/shared";
import { useCallback, useEffect, useState } from "react";
import { homepageConfig } from "@/config/homepage.defaults";
import { AdminApiError } from "../services/admin-api";
import {
  getAdminHomepage,
  updateAdminHomepage,
} from "../services/admin-homepage.service";
import { refreshShop } from "../lib/refresh-shop";

export type AdminHomepageLoad =
  | { status: "loading" }
  | {
      status: "ready";
      configuration: HomepageConfiguration;
      updatedAt?: string;
      updatedBy?: string;
      isPublished: boolean;
    }
  | { status: "error"; message: string };

export function useAdminHomepage() {
  const [load, setLoad] = useState<AdminHomepageLoad>({
    status: "loading",
  });

  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getAdminHomepage(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;

        setLoad({
          status: "ready",
          configuration:
response.configuration ?? homepageConfig,
          updatedAt: response.updatedAt,
          updatedBy: response.updatedBy,
          isPublished: response.configuration !== null,
        });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoad({
            status: "error",
            message:
              error instanceof AdminApiError
                ? error.message
                : "Couldn't load the homepage configuration.",
          });
        }
      });

    return () => controller.abort();
  }, [reloads]);

  const setConfiguration = useCallback(
    (configuration: HomepageConfiguration) => {
      setLoad((current) =>
        current.status === "ready"
          ? { ...current, configuration }
          : current,
      );
    },
    [],
  );

  const publish = useCallback(async () => {
    if (load.status !== "ready") {
      throw new Error("Homepage configuration is not ready.");
    }

    const response = await updateAdminHomepage(load.configuration);

    setLoad({
      status: "ready",
      configuration: response.configuration ?? load.configuration,
      updatedAt: response.updatedAt,
      updatedBy: response.updatedBy,
      isPublished: true,
    });

    await refreshShop("homepage");

    return response;
  }, [load]);

  const reload = useCallback(() => {
    setLoad({ status: "loading" });
    setReloads((current) => current + 1);
  }, []);

  return {
    load,
    setConfiguration,
    publish,
    reload,
  };
}