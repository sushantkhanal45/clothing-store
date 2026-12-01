import { CatalogGroups } from "@/features/admin/views/catalog-groups";

export const metadata = { title: "Categories" };

export default function AdminCategoriesPage() {
  return <CatalogGroups kind="category" />;
}
