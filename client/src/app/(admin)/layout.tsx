import type { Metadata, Viewport } from "next";
import { Manrope, Playfair_Display } from "next/font/google";
import { getStore } from "@/features/store/services/store.service";
import "../globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], display: "swap" });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getStore();
  return { title: { default: `Admin | ${name}`, template: "%s | Admin" }, robots: { index: false, follow: false } };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f5f2ed" };

/** Separate root layout: the admin has none of the storefront header, footer or bottom nav. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${playfair.variable}`}>
      <body className="min-h-dvh bg-surface text-foreground">{children}</body>
    </html>
  );
}
