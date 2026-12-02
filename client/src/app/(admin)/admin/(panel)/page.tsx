import { Dashboard } from "@/features/admin/views/dashboard";

export const metadata = { title: "Dashboard" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminDashboardPage() {
  return <Dashboard />;
}
