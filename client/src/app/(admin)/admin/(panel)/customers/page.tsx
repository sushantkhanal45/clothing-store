import { CustomersView } from "@/features/admin/views/customers-view";

export const metadata = { title: "Customers" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminCustomersViewPage() {
  return <CustomersView />;
}
