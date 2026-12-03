import { CollectionsView } from "@/features/admin/views/collections-view";

export const metadata = { title: "Collections" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminCollectionsPage() {
  return <CollectionsView />;
}
