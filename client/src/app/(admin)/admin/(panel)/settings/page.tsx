import { SettingsView } from "@/features/admin/views/settings-view";

export const metadata = { title: "Settings" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminSettingsViewPage() {
  return <SettingsView />;
}
