import { HomepageView } from "@/features/admin/views/homepage-view";

export const metadata = { title: "Homepage" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminHomepageViewPage() {
  return <HomepageView />;
}
