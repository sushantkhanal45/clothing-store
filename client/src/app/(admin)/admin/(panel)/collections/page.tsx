import { CatalogGroups } from "@/features/admin/views/catalog-groups";

export const metadata = { title: "Collections" };

export default function AdminCollectionsPage() {
  return <CatalogGroups kind="collection" />;
}
