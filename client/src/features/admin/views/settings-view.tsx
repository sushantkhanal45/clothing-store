"use client";

import {
  SOCIAL_NETWORK_KEYS,
  SOCIAL_NETWORKS,
  storeProfileSchema,
  type AdminSettings,
  type SocialNetwork,
  type StoreProfileInput,
} from "@clothing-store/shared";
import { Info } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type ComponentType, type SVGProps } from "react";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon, YouTubeIcon } from "@/components/icons/brand-icons";
import { Card, PageHeader, Tabs, useToast } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DemoProductsCard } from "../components/demo-products-card";
import { useAdminSettings } from "../hooks/use-admin-settings";
import { formatOrderDate } from "../lib/order-display";
import { refreshShop } from "../lib/refresh-shop";
import { AdminApiError, type FieldIssue } from "../services/admin-api";
import { updateAdminSettings } from "../services/admin-settings";

type Tab = "general" | "social";
const TABS: { id: Tab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "social", label: "Social links" },
];

type ContactKey = keyof StoreProfileInput["contact"];
type SocialKey = keyof StoreProfileInput["social"];
/** A form field, named by its path in the store details ("contact.email"), the same as in the API's error details. */
type FieldPath = "name" | "tagline" | `contact.${ContactKey}` | `social.${SocialKey}`;
type Errors = Record<string, string>;

const FIELDS: FieldPath[] = [
  "name",
  "tagline",
  "contact.phone",
  "contact.email",
  "contact.address",
  "contact.hours",
  "contact.mapUrl",
  "social.whatsapp",
  "social.instagram",
  "social.facebook",
  "social.tiktok",
  "social.youtube",
];
const isField = (path: string): path is FieldPath => (FIELDS as string[]).includes(path);
const tabOf = (path: FieldPath): Tab => (path.startsWith("social.") ? "social" : "general");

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

/** The first problem with each field. */
function errorsFrom(issues: FieldIssue[]): Errors {
  const errors: Errors = {};
  for (const issue of issues) errors[issue.path.join(".")] ??= issue.message;
  return errors;
}

const SOCIAL_ICONS: Record<SocialNetwork, ComponentType<SVGProps<SVGSVGElement>>> = {
  instagram: InstagramIcon,
  facebook: FacebookIcon,
  tiktok: TikTokIcon,
  youtube: YouTubeIcon,
};

const FORM_ID = "store-details";

/**
 * Settings: the demo products switch, plus the store's name, contact details and social links.
 * The shop shows the saved details (header, footer, menu, Contact page, product pages) right after saving.
 */
export function SettingsView({ defaults, orderPrefix }: { defaults: StoreProfileInput; orderPrefix: string }) {
  const { load, setSettings, reload } = useAdminSettings();

  if (load.status === "ready") return <SettingsForm settings={load.settings} onSettingsChange={setSettings} defaults={defaults} orderPrefix={orderPrefix} />;
  return (
    <>
      <PageHeader title="Settings" description="Your store's details and social links." />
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
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("general");
  // What the shop shows now: the saved details, or the config file's until the first save.
  const [saved, setSaved] = useState<StoreProfileInput>(() => settings.store ?? defaults);
  const [values, setValues] = useState<StoreProfileInput>(() => settings.store ?? defaults);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reveal, setReveal] = useState(0);

  const changed = FIELDS.some((path) => readField(values, path) !== readField(saved, path));

  // After a failed save, bring the first problem into view (once its tab is showing).
  useEffect(() => {
    if (!reveal) return;
    const first = document.querySelector<HTMLElement>(`#${FORM_ID} [aria-invalid="true"]`);
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [reveal]);

  /** Changes one field and clears its error, so a fixed field stops showing as wrong. */
  function update(path: FieldPath, value: string) {
    setValues((current) => withField(current, path, value));
    if (errors[path]) setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => field !== path)));
  }

  /** Props for one text box: its value, change handler and error. */
  const field = (path: FieldPath) => ({
    name: path,
    value: readField(values, path),
    onChange: (event: ChangeEvent<HTMLInputElement>) => update(path, event.target.value),
    error: errors[path],
  });

  function showErrors(next: Errors) {
    setErrors(next);
    setFormError(null);
    const first = FIELDS.find((path) => next[path]);
    if (first) setTab(tabOf(first));
    setReveal((n) => n + 1);
  }

  async function save() {
    if (saving) return;
    // The first save always goes through: until then the shop shows the sample details.
    if (!changed && settings.store !== null) {
      toast("No changes to save");
      return;
    }
    const checked = storeProfileSchema.safeParse(values);
    if (!checked.success) return showErrors(errorsFrom(checked.error.issues as FieldIssue[]));

    const sent = values;
    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      const updated = await updateAdminSettings({ store: sent });
      onSettingsChange(updated);
      const store = updated.store ?? checked.data;
      setSaved(store);
      // Show the details as saved (links completed with https://, number tidied), unless they were edited meanwhile.
      setValues((current) => (current === sent ? store : current));
      // Refresh the shop's copy (and open shop tabs) so the new details show now.
      await refreshShop("store");
      toast("Store details saved");
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 400 && error.details.length) {
        // The API names fields from the request body ("store.social.instagram").
        showErrors(errorsFrom(error.details.map((issue) => ({ ...issue, path: issue.path[0] === "store" ? issue.path.slice(1) : issue.path }))));
      } else {
        setFormError(error instanceof AdminApiError ? error.message : "Couldn't save. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    setValues(saved);
    setErrors({});
    setFormError(null);
  }

  // Field problems give a summary at the top, naming the other tab if it has some too.
  const tabsWithErrors = TABS.filter(({ id }) => FIELDS.some((path) => errors[path] && tabOf(path) === id));
  const errorsHere = tabsWithErrors.some(({ id }) => id === tab);
  const elsewhere = tabsWithErrors.filter(({ id }) => id !== tab).map(({ label }) => label);
  const unplaced = Object.entries(errors).flatMap(([path, message]) => (isField(path) ? [] : [message]));
  const banner =
    formError ??
    ([
      errorsHere && "Please fix the highlighted fields.",
      elsewhere.length > 0 && (errorsHere ? `Also check the ${elsewhere.join(" and ")} tab.` : `Please check the ${elsewhere.join(" and ")} tab.`),
      ...unplaced,
    ]
      .filter(Boolean)
      .join(" ") || null);

  const saveLabel = saving ? "Saving…" : "Save changes";
  const lastChanged = settings.updatedBy && settings.updatedAt ? `Last changed by ${settings.updatedBy}, ${formatOrderDate(settings.updatedAt)}.` : undefined;

  return (
    <>
      <PageHeader
        title="Settings"
        description={lastChanged ?? "Your store's details and social links."}
        actions={
          <Button type="submit" form={FORM_ID} disabled={saving}>
            {saveLabel}
          </Button>
        }
      />
      <Tabs value={tab} onChange={setTab} tabs={TABS} />

      <div className="grid max-w-3xl gap-6">
        {banner && (
          <p role="alert" className="rounded-sm border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
            {banner}
          </p>
        )}

        {settings.store === null && tab === "general" && (
          <p className="flex gap-3 rounded-sm border border-border bg-surface px-4 py-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>These are the sample details the store was set up with. The shop shows them until you save your own.</span>
          </p>
        )}

        {tab === "general" && <DemoProductsCard settings={settings} onSaved={onSettingsChange} />}

        <form
          id={FORM_ID}
          noValidate
          autoComplete="off"
          className="grid gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {tab === "general" ? (
            <>
              <Card title="Store details">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Store name" hint="Shown in the header, footer and browser tab, and in order messages." {...field("name")} />
                  <Input label="Order prefix" value={orderPrefix} readOnly disabled hint={`Order numbers look like ${orderPrefix}-1048. Set when the store was set up.`} />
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
          ) : (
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

          <div className="flex flex-wrap items-center justify-end gap-2">
            {changed && (
              <Button variant="ghost" onClick={discard} disabled={saving}>
                Discard changes
              </Button>
            )}
            <Button type="submit" disabled={saving}>
              {saveLabel}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
