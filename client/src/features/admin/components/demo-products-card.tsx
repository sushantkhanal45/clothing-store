"use client";

import type { AdminSettings } from "@clothing-store/shared";
import { ArrowRight, EyeOff } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, Toggle, useToast } from "@/components/admin/ui";
import { ADMIN_ROUTES } from "@/constants/routes";
import { useAdminSettings } from "../hooks/use-admin-settings";
import { refreshShop } from "../lib/refresh-shop";
import { AdminApiError } from "../services/admin-api";
import { updateAdminSettings } from "../services/admin-settings";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Show or hide the demo catalogue in the shop (Settings › General). Hide it when the store
 * is handed to the client; nothing is deleted, so it can be shown again.
 */
export function DemoProductsCard({ settings, onSaved }: { settings: AdminSettings; onSaved: (settings: AdminSettings) => void }) {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(showDemoProducts: boolean) {
    setSaving(true);
    setError(null);
    try {
      const updated = await updateAdminSettings({ showDemoProducts });
      onSaved(updated);
      setAsking(false);
      // The shop caches products for up to a minute; refresh it (and open shop tabs) so the change shows now.
      await refreshShop();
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
