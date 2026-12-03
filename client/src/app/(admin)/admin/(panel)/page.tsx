import { Suspense } from "react";
import { Dashboard } from "@/features/admin/views/dashboard";

export const metadata = { title: "Dashboard" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminDashboardPage() {
  // The dashboard reads the date range from the URL, which Next.js 16 requires inside <Suspense>.
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface" />}>
      <Dashboard />
    </Suspense>
  );
}
