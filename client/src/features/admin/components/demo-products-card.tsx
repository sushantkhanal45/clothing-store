"use client";

import type { AdminSettings } from "@clothing-store/shared";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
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

/** The shop shows the demo products while the switch is on and there are some; otherwise the store's own. */
const showsDemos = (settings: AdminSettings) => settings.showDemoProducts && settings.demoProductCount > 0;

/**
 * The demo switch (Settings › General): the shop shows either the demo catalogue or the store's
 * own products, never both. Turn it off when the store is handed to the client; nothing is
 * deleted, so the demos can be shown again.
 */
export function DemoProductsCard({ settings, onSaved }: { settings: AdminSettings; onSaved: (settings: AdminSettings) => void }) {
  const toast = useToast();
  // A change waiting for a yes: hiding the demos with nothing to replace them, or showing them over the store's own.
  const [asking, setAsking] = useState<"hide" | "show" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(showDemoProducts: boolean) {
    setSaving(true);
    setError(null);
    try {
      const updated = await updateAdminSettings({ showDemoProducts });
      onSaved(updated);
      setAsking(null);
      // The shop caches products for up to a minute; refresh it (and open shop tabs) so the change shows now.
      await refreshShop();
      toast(showsDemos(updated) ? "The shop now shows the demo products" : "The shop now shows your own products");
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function onToggle(show: boolean) {
    if (saving) return;
    // Ask first when the change would leave the shop empty, or take the store's own products out of it.
    if (!show && settings.ownProductCount === 0) setAsking("hide");
    else if (show && settings.ownProductCount > 0 && settings.demoProductCount > 0) setAsking("show");
    else void save(show);
  }

  return (
    <Card
      title="Demo products"
      description="Sample products that come with the store, so it doesn't look empty while it's set up. The shop shows either these or your own products, never both."
    >
      <div className="grid gap-4">
        <Toggle
          label="Show demo products instead of your own"
          description={`${plural(settings.demoProductCount, "demo product")} · ${plural(settings.ownProductCount, "product")} of your own`}
          checked={settings.showDemoProducts}
          onChange={onToggle}
        />

        {asking === "hide" && (
          <div className="grid gap-3 rounded-sm bg-sale-surface/15 p-4">
            <p className="text-sm font-semibold">You haven&apos;t added any products of your own yet, so the shop will have no products. Hide the demo products anyway?</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => save(false)} disabled={saving}>
                <EyeOff /> {saving ? "Hiding…" : "Hide demo products"}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setAsking(null)} disabled={saving}>Keep showing</Button>
            </div>
          </div>
        )}

        {asking === "show" && (
          <div className="grid gap-3 rounded-sm bg-sale-surface/15 p-4">
            <p className="text-sm font-semibold">
              The shop will show only the {plural(settings.demoProductCount, "demo product")}, and your {plural(settings.ownProductCount, "product")} will be
              hidden until you turn this off. Show the demo products?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => save(true)} disabled={saving}>
                <Eye /> {saving ? "Showing…" : "Show demo products"}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setAsking(null)} disabled={saving}>Keep my products</Button>
            </div>
          </div>
        )}

        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}

        <p className="text-xs text-muted-foreground">
          {showsDemos(settings)
            ? "Customers see only the demo products. Your own products stay hidden, and can't be ordered, until you turn this off: do it before the store goes live."
            : settings.showDemoProducts
              ? "There are no demo products to show, so customers see your own products."
              : "Customers see only your own products. The demo products are kept, not deleted, and can't be ordered while hidden."}
        </p>
      </div>
    </Card>
  );
}

/**
 * Reminder while the shop shows the demo products, linking to the switch: on the dashboard, and
 * on the product list (`onlyIfHidingOwn`) while they keep products of the store's own out of the shop.
 */
export function DemoProductsNotice({ onlyIfHidingOwn = false }: { onlyIfHidingOwn?: boolean }) {
  const { load } = useAdminSettings();
  if (load.status !== "ready" || !showsDemos(load.settings)) return null;
  const { demoProductCount, ownProductCount } = load.settings;
  if (onlyIfHidingOwn && ownProductCount === 0) return null;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-border bg-background px-5 py-4 text-sm">
      <p className="min-w-0 flex-1">
        <span className="font-semibold">Your shop is showing the demo products</span>{" "}
        <span className="text-muted-foreground">
          ({demoProductCount}).{" "}
          {ownProductCount > 0 ? `Turn them off to show your ${plural(ownProductCount, "product")} instead.` : "Turn them off before the store goes live."}
        </span>
      </p>
      <Link href={ADMIN_ROUTES.settings} className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4">
        Go to settings <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}
