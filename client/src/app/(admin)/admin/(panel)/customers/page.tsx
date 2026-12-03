import { Suspense } from "react";
import { CustomersView } from "@/features/admin/views/customers-view";

export const metadata = { title: "Customers" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminCustomersPage() {
  // CustomersView reads the search, sort and page from the URL, which Next.js 16 requires inside <Suspense>.
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface" />}>
      <CustomersView />
    </Suspense>
  );
}
