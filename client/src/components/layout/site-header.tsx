import type { Store } from "@/features/store/models/store.model";
import { CategoryNav } from "./category-nav";
import { CartLink, WishlistLink } from "./header-actions";
import { MobileMenu } from "./mobile-menu";
import { MobileSearch } from "./mobile-search";
import { SearchForm } from "./search-form";
import { StoreLogo } from "./store-logo";

/**
 * Storefront header.
 * Mobile (<1024px): logo · search · cart · menu, with the bottom nav carrying Home/Shop/Wishlist/Cart.
 * Desktop: logo · search bar · wishlist · cart, then the category bar with mega menus.
 */
export function SiteHeader({ store }: { store: Store }) {

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md supports-[backdrop-filter]:bg-background/85">
      {/* Mobile */}
      <div className="container-page relative flex h-[var(--header-height)] items-center justify-between gap-2 pr-1.5 lg:hidden">
        <StoreLogo name={store.name} href="/" />
        <div className="flex items-center">
          <MobileSearch />
          <CartLink />
          <MobileMenu items={store.navigation} social={store.social} storeName={store.name} />
        </div>
      </div>

      {/* Desktop */}
      <div className="container-page hidden h-[var(--header-height)] items-center gap-8 lg:flex">
        <div className="w-56 shrink-0">
          <StoreLogo name={store.name} href="/" />
        </div>
        <SearchForm action="/search" className="mx-auto w-full max-w-xl flex-1" />
        <div className="flex w-56 shrink-0 items-center justify-end gap-1">
          <WishlistLink />
          <CartLink />
        </div>
      </div>
      <CategoryNav items={store.navigation} />
    </header>
  );
}
