"use client";

import {
  deliverySettingsSchema,
  PAYMENT_METHOD_VALUES,
  SOCIAL_NETWORK_KEYS,
  SOCIAL_NETWORKS,
  storeProfileSchema,
  type AdminSettings,
  type DeliverySettings,
  type PaymentMethod,
  type SocialNetwork,
  type StoreProfile,
  type StoreProfileInput,
} from "@clothing-store/shared";
import { Info } from "lucide-react";
import { useCallback, useRef, useState, type ChangeEvent, type ComponentType, type SVGProps } from "react";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon, YouTubeIcon } from "@/components/icons/brand-icons";
import { Card, PageHeader, Tabs } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DemoProductsCard } from "../components/demo-products-card";
import { DeliveryCard } from "../components/settings/delivery-card";
import { PasswordCard } from "../components/settings/password-card";
import { PaymentCard } from "../components/settings/payment-card";
import { SaveStatus } from "../components/settings/save-status";
import { useAdminSettings } from "../hooks/use-admin-settings";
import { useAutosave } from "../hooks/use-autosave";
import { formatOrderDate } from "../lib/order-display";
import { refreshShop } from "../lib/refresh-shop";
import { checkPart, sameValue, toDeliveryForm, toDeliveryInput, type DeliveryForm, type Errors } from "../lib/settings-form";
import { updateAdminSettings } from "../services/admin-settings";

type Tab = "general" | "delivery" | "social" | "account";

type ContactKey = keyof StoreProfileInput["contact"];
type SocialKey = keyof StoreProfileInput["social"];
/** A store details box, named by its path ("contact.email"), the same as in the API's error details. */
type FieldPath = "name" | "tagline" | `contact.${ContactKey}` | `social.${SocialKey}`;
type DeliveryKey = Exclude<keyof DeliveryForm, "freeDelivery">;

/** The parts of the settings saved on their own (PATCH /admin/settings sends only the parts that changed). */
type Parts = { store: StoreProfile; delivery: DeliverySettings; paymentMethods: PaymentMethod[] };

function readField(values: StoreProfileInput, path: FieldPath): string {
  const [group, key] = path.split(".");
  if (group === "contact") return values.contact[key as ContactKey];
  if (group === "social") return values.social[key as SocialKey];
  return values[group as "name" | "tagline"];
}

function withField(values: StoreProfileInput, path: FieldPath, value: string): StoreProfileInput {
  const [group, key] = path.split(".");
  if (group === "contact") return { ...values, contact: { ...values.contact, [key as ContactKey]: value } };
  if (group === "social") return { ...values, social: { ...values.social, [key as SocialKey]: value } };
  return { ...values, [group as "name" | "tagline"]: value };
}

/** Only the problems with boxes the admin has finished with (left, or stopped typing in), keyed without `prefix`. */
function shown(errors: Errors, prefix: string, seen: ReadonlySet<string>): Errors {
  return Object.fromEntries(Object.entries(errors).filter(([path]) => seen.has(`${prefix}.${path}`)));
}

const SOCIAL_ICONS: Record<SocialNetwork, ComponentType<SVGProps<SVGSVGElement>>> = {
  instagram: InstagramIcon,
  facebook: FacebookIcon,
  tiktok: TikTokIcon,
  youtube: YouTubeIcon,
};

/** How long after the last keystroke a wrong box is marked, so it isn't flagged mid-word. */
const MARK_AFTER_MS = 800;

/** Runs the last function given once `ms` pass without another. */
function useLater(ms: number) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  return useCallback(
    (run: () => void) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(run, ms);
    },
    [ms],
  );
}

/**
 * Settings: the store's details, delivery charges, ways to pay, social links and the admin's
 * password. Everything except the password saves as it's edited, without a Save button: typing
 * saves once the admin pauses, switches save at once, and the status by the tabs says when
 * it's done. The shop shows the changes straight away.
 */
export function SettingsView({ defaults, orderPrefix }: { defaults: StoreProfileInput; orderPrefix: string }) {
  const { load, setSettings, reload } = useAdminSettings();

  if (load.status === "ready") return <SettingsForm settings={load.settings} onSettingsChange={setSettings} defaults={defaults} orderPrefix={orderPrefix} />;
  return (
    <>
      <PageHeader title="Settings" description="Your store's details, delivery, payment and social links." />
      {load.status === "loading" ? (
        <div className="grid max-w-3xl gap-6" aria-busy="true">
          <div className="h-11 animate-pulse rounded-xs bg-surface" />
          <div className="h-40 animate-pulse rounded-md bg-surface" />
          <div className="h-64 animate-pulse rounded-md bg-surface" />
        </div>
      ) : (
        <Card className="max-w-3xl">
          <p className="text-sm">{load.message}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={reload}>
            Try again
          </Button>
        </Card>
      )}
    </>
  );
}

function SettingsForm({
  settings,
  onSettingsChange,
  defaults,
  orderPrefix,
}: {
  settings: AdminSettings;
  onSettingsChange: (settings: AdminSettings) => void;
  defaults: StoreProfileInput;
  orderPrefix: string;
}) {
  const [tab, setTab] = useState<Tab>("general");
  // What the boxes hold. The shop shows the saved details, or the config file's until the first change.
  const [profile, setProfile] = useState<StoreProfileInput>(() => settings.store ?? defaults);
  const [delivery, setDelivery] = useState<DeliveryForm>(() => toDeliveryForm(settings.delivery));
  const [payments, setPayments] = useState<PaymentMethod[]>(() => settings.paymentMethods);
  // Boxes whose problems are shown: left, or not typed in for a moment. "store.contact.email", "delivery.outsideValleyFee".
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  const later = useLater(MARK_AFTER_MS);

  // What's saved, so a part changed and changed back isn't sent. Updated from each save's answer.
  const saved = useRef<Partial<Parts>>({ store: settings.store ?? undefined, delivery: settings.delivery, paymentMethods: settings.paymentMethods });

  const autosave = useAutosave<Parts>(async (patch) => {
    const changes = Object.fromEntries(Object.entries(patch).filter(([part, value]) => !sameValue(value, saved.current[part as keyof Parts])));
    if (Object.keys(changes).length === 0) return;
    const updated = await updateAdminSettings(changes);
    saved.current = { store: updated.store ?? undefined, delivery: updated.delivery, paymentMethods: updated.paymentMethods };
    onSettingsChange(updated);
    // The shop (and its open tabs in this browser) shows the change now, not in a few minutes.
    await refreshShop("store");
  });

  // Each part as it would be saved now: boxes with a problem keep their saved value meanwhile.
  const savedProfile = settings.store ?? defaults;
  const profileCheck = checkPart(storeProfileSchema, profile, savedProfile);
  const deliveryCheck = checkPart(deliverySettingsSchema, toDeliveryInput(delivery), settings.delivery);
  const profileErrors = shown(profileCheck.errors, "store", seen);
  const deliveryErrors = shown(deliveryCheck.errors, "delivery", seen);

  function markSeen(key: string) {
    setSeen((current) => (current.has(key) ? current : new Set(current).add(key)));
  }
  function markSoon(key: string) {
    later(() => markSeen(key));
  }

  function changeProfile(path: FieldPath, value: string) {
    const next = withField(profile, path, value);
    setProfile(next);
    markSoon(`store.${path}`);
    const check = checkPart(storeProfileSchema, next, savedProfile);
    if (check.value) autosave.queue({ store: check.value });
  }

  function leaveProfile(path: FieldPath) {
    markSeen(`store.${path}`);
    // Show the box as it's saved (https:// added to a link, a WhatsApp number shortened to 10 digits).
    if (profileCheck.value && !profileCheck.errors[path]) {
      const tidy = readField(profileCheck.value, path);
      if (tidy !== readField(profile, path)) setProfile((current) => withField(current, path, tidy));
    }
    autosave.flush();
  }

  function changeDelivery(next: DeliveryForm, { now = false }: { now?: boolean } = {}) {
    const typed = (Object.keys(next) as (keyof DeliveryForm)[]).find((key) => next[key] !== delivery[key]);
    setDelivery(next);
    if (typed && typed !== "freeDelivery") markSoon(`delivery.${typed}`);
    const check = checkPart(deliverySettingsSchema, toDeliveryInput(next), settings.delivery);
    if (check.value) autosave.queue({ delivery: check.value }, { now });
  }

  function leaveDelivery(key: DeliveryKey) {
    markSeen(`delivery.${key}`);
    // "1,500" becomes "1500", times lose stray spaces.
    if (deliveryCheck.value && !deliveryCheck.errors[key]) {
      const tidy = key === "freeInsideValleyOver" ? String(deliveryCheck.value.freeInsideValleyOver ?? delivery[key]) : String(deliveryCheck.value[key]);
      if (tidy !== delivery[key]) setDelivery((current) => ({ ...current, [key]: tidy }));
    }
    autosave.flush();
  }

  function changePayment(method: PaymentMethod, on: boolean) {
    const next = PAYMENT_METHOD_VALUES.filter((value) => (value === method ? on : payments.includes(value)));
    if (next.length === 0) return;
    setPayments(next);
    autosave.queue({ paymentMethods: next }, { now: true });
  }

  /** Props for one store details box. */
  const field = (path: FieldPath) => ({
    name: path,
    value: readField(profile, path),
    onChange: (event: ChangeEvent<HTMLInputElement>) => changeProfile(path, event.target.value),
    onBlur: () => leaveProfile(path),
    error: profileErrors[path],
  });

  const problemsIn = (paths: string[]) => paths.length || undefined;
  const generalProblems = Object.keys(profileErrors).filter((path) => !path.startsWith("social."));
  const socialProblems = Object.keys(profileErrors).filter((path) => path.startsWith("social."));
  const deliveryProblems = Object.keys(deliveryErrors);
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "general", label: "General", count: problemsIn(generalProblems) },
    { id: "delivery", label: "Delivery & payment", count: problemsIn(deliveryProblems) },
    { id: "social", label: "Social links", count: problemsIn(socialProblems) },
    { id: "account", label: "Account" },
  ];
  const blocked = generalProblems.length + socialProblems.length + deliveryProblems.length > 0;
  const lastChanged = settings.updatedBy && settings.updatedAt ? `Last changed by ${settings.updatedBy}, ${formatOrderDate(settings.updatedAt)}.` : undefined;

  return (
    <>
      <PageHeader title="Settings" description={lastChanged ?? "Your store's details, delivery, payment and social links."} />

      {/* Stays in view while scrolling, so the save status is always visible. */}
      <div className="sticky top-16 z-10 mb-5 flex items-end gap-3 bg-surface/95 backdrop-blur-sm">
        <Tabs value={tab} onChange={setTab} tabs={tabs} className="mb-0 min-w-0 flex-1" />
        {/* The password has its own button, so on Account the status only shows while something else is saving or failed. */}
        {(tab !== "account" || autosave.status === "saving" || autosave.status === "error") && (
          <SaveStatus status={autosave.status} blocked={blocked} onRetry={() => void autosave.retry()} className="border-b border-border" />
        )}
      </div>

      <div className="grid max-w-3xl gap-6">
        {autosave.status === "error" && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-danger/30 bg-danger/5 px-4 py-3 text-sm">
            <p className="font-semibold text-danger">Your last change wasn&apos;t saved. {autosave.error}</p>
            <Button variant="secondary" size="sm" onClick={() => void autosave.retry()}>
              Try again
            </Button>
          </div>
        )}

        {tab === "general" && (
          <>
            {settings.store === null && (
              <p className="flex gap-3 rounded-sm border border-border bg-background px-4 py-3 text-sm">
                <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>These are the sample details the store was set up with. Change any of them and the shop shows yours.</span>
              </p>
            )}

            <DemoProductsCard settings={settings} onSaved={onSettingsChange} />

            <Card title="Store details">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Store name" hint="Shown in the header, footer and browser tab, and in order messages." {...field("name")} />
                <Input label="Order prefix" value={orderPrefix} readOnly disabled hint={`Order numbers look like ${orderPrefix}-261203-0001. Set when the store was set up.`} />
                <div className="sm:col-span-2">
                  <Input label="Tagline" placeholder="Everyday fashion, made for Kathmandu." hint="A short line about the store, shown in the footer and in search results." {...field("tagline")} />
                </div>
              </div>
            </Card>

            <Card title="Contact" description="Shown on the Contact page and in the footer. Leave a box empty to hide it.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Phone" type="tel" inputMode="tel" placeholder="+977 1-4400000" {...field("contact.phone")} />
                <Input label="Email" type="email" inputMode="email" placeholder="hello@yourshop.com" {...field("contact.email")} />
                <Input label="Address" placeholder="New Road, Kathmandu" {...field("contact.address")} />
                <Input label="Opening hours" placeholder="Sunday to Friday, 10 am to 7 pm" {...field("contact.hours")} />
                <div className="sm:col-span-2">
                  <Input
                    label="Map link"
                    type="url"
                    inputMode="url"
                    placeholder="https://maps.app.goo.gl/…"
                    hint="Find your shop in Google Maps, then Share › Copy link. The address on the Contact page opens this map."
                    {...field("contact.mapUrl")}
                  />
                </div>
              </div>
            </Card>
          </>
        )}

        {tab === "delivery" && (
          <>
            <DeliveryCard form={delivery} errors={deliveryErrors} preview={deliveryCheck.value ?? settings.delivery} onChange={changeDelivery} onBlur={leaveDelivery} />
            <PaymentCard methods={payments} onChange={changePayment} />
          </>
        )}

        {tab === "social" && (
          <Card title="Social links" description="Shown in the footer, the menu and on the Contact page. Leave a box empty to hide that link.">
            <div className="grid gap-4">
              <Input
                label="WhatsApp number"
                type="tel"
                inputMode="tel"
                placeholder="98XXXXXXXX"
                leading={<WhatsAppIcon />}
                hint="Customers can message you on WhatsApp from product pages, the Contact page and after ordering."
                {...field("social.whatsapp")}
              />
              {SOCIAL_NETWORK_KEYS.map((network) => {
                const Icon = SOCIAL_ICONS[network];
                return (
                  <Input
                    key={network}
                    label={SOCIAL_NETWORKS[network].label}
                    type="url"
                    inputMode="url"
                    placeholder={SOCIAL_NETWORKS[network].example}
                    leading={<Icon />}
                    {...field(`social.${network}`)}
                  />
                );
              })}
            </div>
          </Card>
        )}

        {tab === "account" && <PasswordCard />}
      </div>
    </>
  );
}
