import { CategoriesView } from "@/features/admin/views/categories-view";

export const metadata = { title: "Categories" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminCategoriesPage() {
  return <CategoriesView />;
}
