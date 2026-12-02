import { CatalogGroups } from "@/features/admin/views/catalog-groups";

export const metadata = { title: "Collections" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminCollectionsPage() {
  return <CatalogGroups kind="collection" />;
}
