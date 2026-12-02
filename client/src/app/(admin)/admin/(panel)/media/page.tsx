import { MediaView } from "@/features/admin/views/media-view";

export const metadata = { title: "Media library" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminMediaViewPage() {
  return <MediaView />;
}
