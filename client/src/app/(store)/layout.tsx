import type { Metadata, Viewport } from "next";
import { Manrope, Playfair_Display } from "next/font/google";
import { Suspense } from "react";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { BottomNav, BottomNavFallback } from "@/components/layout/bottom-nav";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { MotionFeatures } from "@/components/motion/motion-features-provider";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { SITE_URL } from "@/constants/app";
import { ShopSync } from "@/features/store/components/shop-sync";
import { StoreSocialProvider } from "@/features/store/components/store-social-provider";
import { getStore } from "@/features/store/services/store.service";
import "../globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStore();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: store.tagline ? `${store.name} | ${store.tagline}` : store.name, template: `%s | ${store.name}` },
    description: store.tagline || `Shop ${store.name} online.`,
    openGraph: { siteName: store.name, type: "website" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const store = await getStore();

  return (
    <html lang="en" className={`${manrope.variable} ${playfair.variable}`}>
      <body className="flex min-h-dvh flex-col">
        {/* The animations' code loads after the page is up (motion/motion-features-provider). */}
        <MotionFeatures>
          <a
            href="#main"
            className="sr-only z-50 bg-foreground px-4 py-2 text-sm font-semibold text-background focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
          >
            Skip to content
          </a>
          <AnnouncementBar announcements={store.announcements} />
          <SiteHeader store={store} />
          <main id="main" className="flex-1">
            {/* Social links saved in the admin, for product notes deep in the page. */}
            <StoreSocialProvider social={store.social}>{children}</StoreSocialProvider>
          </main>
          {/* Bottom padding keeps the footer clear of the fixed mobile tab bar. */}
          <div className="pb-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] lg:pb-0">
            <SiteFooter store={store} />
          </div>
          <Suspense fallback={<BottomNavFallback />}>
            <BottomNav />
          </Suspense>
          <ScrollToTop />
          {/* Smooth wheel scrolling with a mouse or trackpad. Sections reveal themselves as you scroll (motion/scroll-reveal). */}
          <SmoothScroll />
          {/* Reloads this tab's data when the admin (same browser) changes something customers see. */}
          <ShopSync />
        </MotionFeatures>
      </body>
    </html>
  );
}
