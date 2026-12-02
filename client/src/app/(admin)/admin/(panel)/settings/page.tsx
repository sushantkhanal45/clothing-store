import { storeSettings } from "@clothing-store/shared";
import { configStoreProfile } from "@/features/admin/lib/store-profile-defaults";
import { SettingsView } from "@/features/admin/views/settings-view";

export const metadata = { title: "Settings" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminSettingsViewPage() {
  // The config files are server-only, so their store details are read here for the form's starting values.
  return <SettingsView defaults={configStoreProfile()} orderPrefix={storeSettings.orderPrefix} />;
}
