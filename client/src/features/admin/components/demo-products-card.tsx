"use client";

import type { AdminSettings } from "@clothing-store/shared";
import { ArrowRight, EyeOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, Toggle, useToast } from "@/components/admin/ui";
import { ADMIN_ROUTES } from "@/constants/routes";
import { refreshShopProducts } from "../actions/refresh-shop";
import { formatOrderDate } from "../lib/order-display";
import { AdminApiError } from "../services/admin-api";
import { getAdminSettings, updateAdminSettings } from "../services/admin-settings";

type Load = { status: "loading" } | { status: "ready"; settings: AdminSettings } | { status: "error"; message: string };

function useAdminSettings() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloads, setReloads] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getAdminSettings(controller.signal)
      .then((settings) => setLoad({ status: "ready", settings }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoad({ status: "error", message: error instanceof AdminApiError ? error.message : "Couldn't load the settings." });
      });
    return () => controller.abort();
  }, [reloads]);
  return {
    load,
    setSettings: (settings: AdminSettings) => setLoad({ status: "ready", settings }),
    reload: () => {
      setLoad({ status: "loading" });
      setReloads((n) => n + 1);
    },
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Show or hide the demo catalogue in the shop (Settings › General). Hide it when the store
 * is handed to the client; nothing is deleted, so it can be shown again.
 */
export function DemoProductsCard() {
  const toast = useToast();
  const { load, setSettings, reload } = useAdminSettings();
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (load.status === "loading") {
    return (
      <Card title="Demo products">
        <div className="h-12 animate-pulse rounded-xs bg-surface" aria-busy="true" />
      </Card>
    );
  }
  if (load.status === "error") {
    return (
      <Card title="Demo products">
        <p className="text-sm">{load.message}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={reload}>Try again</Button>
      </Card>
    );
  }

  const { settings } = load;

  async function save(showDemoProducts: boolean) {
    setSaving(true);
    setError(null);
    try {
      const updated = await updateAdminSettings({ showDemoProducts });
      setSettings(updated);
      setAsking(false);
      // The shop caches products for up to a minute; refresh it so the change shows now.
      await refreshShopProducts().catch(() => undefined);
      toast(showDemoProducts ? "Demo products are showing in the shop again" : "Demo products are hidden from the shop");
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function onToggle(show: boolean) {
    if (saving) return;
    // Hiding the demos with nothing of their own would leave an empty shop: ask first.
    if (!show && settings.ownProductCount === 0) setAsking(true);
    else void save(show);
  }

  return (
    <Card title="Demo products" description="Sample products that come with the store, so it doesn't look empty while it's set up.">
      <div className="grid gap-4">
        <Toggle
          label="Show demo products in the shop"
          description={`${plural(settings.demoProductCount, "demo product")} · ${plural(settings.ownProductCount, "product")} of your own`}
          checked={settings.showDemoProducts}
          onChange={onToggle}
        />

        {asking && (
          <div className="grid gap-3 rounded-sm bg-sale-surface/15 p-4">
            <p className="text-sm font-semibold">You haven&apos;t added any products of your own yet, so the shop will have no products. Hide the demo products anyway?</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => save(false)} disabled={saving}>
                <EyeOff /> {saving ? "Hiding…" : "Hide demo products"}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setAsking(false)} disabled={saving}>Keep showing</Button>
            </div>
          </div>
        )}

        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}

        <p className="text-xs text-muted-foreground">
          {settings.showDemoProducts
            ? "Turn this off before the store goes live. Nothing is deleted: you can turn it back on any time."
            : "Customers only see your own products. Demo products are kept, not deleted, and can't be ordered while hidden."}
          {settings.updatedBy && settings.updatedAt && ` Last changed by ${settings.updatedBy}, ${formatOrderDate(settings.updatedAt)}.`}
        </p>
      </div>
    </Card>
  );
}

/** Dashboard reminder while the demo products are still in the shop, linking to the switch. */
export function DemoProductsNotice() {
  const { load } = useAdminSettings();
  if (load.status !== "ready" || !load.settings.showDemoProducts || load.settings.demoProductCount === 0) return null;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-border bg-background px-5 py-4 text-sm">
      <p className="min-w-0 flex-1">
        <span className="font-semibold">Demo products are showing in your shop</span>{" "}
        <span className="text-muted-foreground">({load.settings.demoProductCount}). Hide them before the store goes live.</span>
      </p>
      <Link href={ADMIN_ROUTES.settings} className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4">
        Go to settings <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}
