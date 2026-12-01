import { getSearchIndex } from "@/features/catalog/services/catalog.service";
import { SearchIsland } from "@/features/search/components/search-island";
import type { Store } from "@/features/store/models/store.model";
import { CategoryNav } from "./category-nav";
import { CartLink, WishlistLink } from "./header-actions";
import { MobileMenu } from "./mobile-menu";
import { StoreLogo } from "./store-logo";
import { ROUTES } from "@/constants/routes";

/**
 * Storefront header. Each control lives in exactly one place per breakpoint:
 * - Mobile (<1024px): logo · search island · menu. Cart and wishlist live in the bottom tab bar.
 * - Desktop: logo · search island · wishlist · cart, then the category bar with mega menus.
 */
export async function SiteHeader({ store }: { store: Store }) {
  // If the API is down, the header still renders (without instant results) and the
  // page below shows the error page with "Try again".
  const searchIndex = await getSearchIndex().catch(() => []);
  const categories = store.navigation.map(({ label, href }) => ({ label, href }));
  const search = { items: searchIndex, popularSearches: store.popularSearches, categories };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md supports-[backdrop-filter]:bg-background/85">
      {/* Mobile */}
      <div className="container-page flex h-[var(--header-height)] items-center justify-between gap-2 pr-1.5 lg:hidden">
        <StoreLogo name={store.name} href={ROUTES.home} />
        <div className="flex items-center gap-1">
          <SearchIsland variant="mobile" {...search} />
          <MobileMenu items={store.navigation} social={store.social} storeName={store.name} />
        </div>
      </div>

      {/* Desktop */}
      <div className="container-page hidden h-[var(--header-height)] items-center gap-8 lg:flex">
        <div className="w-56 shrink-0">
          <StoreLogo name={store.name} href={ROUTES.home} />
        </div>
        <div className="flex flex-1 justify-center">
          <SearchIsland variant="desktop" {...search} />
        </div>
        <div className="flex w-56 shrink-0 items-center justify-end gap-1">
          <WishlistLink />
          <CartLink />
        </div>
      </div>
      <CategoryNav items={store.navigation} />
    </header>
  );
}
