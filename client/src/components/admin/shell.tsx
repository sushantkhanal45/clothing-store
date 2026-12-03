
"use client";

import {
  Bell,
  ExternalLink,
  FolderTree,
  ImageIcon,
  Images,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Search,
  Settings,
  Shirt,
  ShoppingBag,
  Store,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useNewOrdersCount } from "@/features/admin/hooks/use-new-orders-count";
import { useAdminSession } from "@/features/admin/session/admin-session";
import { ToastProvider } from "./ui";

const NAV = [
  { group: "Overview", items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard }] },
  {
    group: "Catalogue",
    items: [
      { label: "Products", href: "/admin/products", icon: Shirt },
      { label: "Categories", href: "/admin/categories", icon: FolderTree },
      { label: "Collections", href: "/admin/collections", icon: Layers },
    ],
  },
  {
    group: "Sales",
    items: [
      { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
      { label: "Customers", href: "/admin/customers", icon: Users },
    ],
  },
  {
    group: "Storefront",
    items: [
      { label: "Homepage", href: "/admin/homepage", icon: ImageIcon },
      { label: "Media library", href: "/admin/media", icon: Images },
    ],
  },
  { group: "Store", items: [{ label: "Settings", href: "/admin/settings", icon: Settings }] },
];

type Badges = Partial<Record<string, number | null>>;

function NavLinks({
  pathname,
  badges,
  onNavigate,
}: {
  pathname: string | null;
  badges: Badges;
  onNavigate?: () => void;
}) {
  const isActive = (href: string) =>
    pathname !== null &&
    (href === "/admin" ? pathname === href : pathname.startsWith(href));

  return (
    <nav
      className="flex-1 overflow-y-auto px-3 py-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      aria-label="Admin"
    >
      {NAV.map((section) => (
        <div key={section.group} className="mb-5">
          <p className="eyebrow mb-1.5 px-3 text-subtle-foreground">
            {section.group}
          </p>

          <ul className="grid gap-0.5">
            {section.items.map(({ label, href, icon: Icon }) => {
              const badge = badges[href];
              const active = isActive(href);

              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-sm px-3 text-sm font-semibold transition-colors",
                      active
                        ? "bg-surface text-foreground"
                        : "text-muted-foreground hover:bg-surface/70 hover:text-foreground",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-[1.125rem]",
                        active && "text-accent",
                      )}
                    />

                    {label}

                    {!!badge && (
                      <span
                        className="ml-auto rounded-full bg-accent px-1.5 text-2xs font-bold text-accent-foreground"
                        aria-label={`${badge} new`}
                      >
                        {badge > 99 ? "99+" : badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function ActiveNavLinks({
  badges,
  onNavigate,
}: {
  badges: Badges;
  onNavigate?: () => void;
}) {
  return (
    <NavLinks
      pathname={usePathname()}
      badges={badges}
      onNavigate={onNavigate}
    />
  );
}

function Sidebar({
  badges,
  onNavigate,
  storeName,
}: {
  badges: Badges;
  onNavigate?: () => void;
  storeName: string;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-border px-5">
        <Link
          href="/admin"
          className="heading-display text-[1.375rem] leading-none font-semibold tracking-[-0.02em]"
        >
          {storeName}<span className="text-accent">.</span>
        </Link>

        <span className="ml-2 rounded-xs bg-surface px-1.5 py-0.5 text-[0.625rem] font-bold tracking-wider text-muted-foreground uppercase">
          Admin
        </span>
      </div>

      <Suspense
        fallback={
          <NavLinks
            pathname={null}
            badges={badges}
            onNavigate={onNavigate}
          />
        }
      >
        <ActiveNavLinks badges={badges} onNavigate={onNavigate} />
      </Suspense>

      <AccountBox />
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);

  return (
    (parts[0]?.[0] ?? "") +
    (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
  ).toUpperCase() || "A";
}

function AccountBox() {
  const { admin, signOut } = useAdminSession();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <div className="border-t border-border p-3">
      <div className="flex items-center gap-3 rounded-sm px-2 py-1.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-xs font-bold text-background">
          {initials(admin.name)}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{admin.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {admin.email}
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            setSigningOut(true);
            await signOut();
          }}
          disabled={signingOut}
          aria-label="Sign out"
          title="Sign out"
          className="grid size-8 place-items-center rounded-sm text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-50"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** `storeName` is the name saved in Settings (the config file's until then). */
export function AdminShell({ children, storeName }: { children: ReactNode; storeName: string }) {
  const [open, setOpen] = useState(false);
  const badges: Badges = { "/admin/orders": useNewOrdersCount() };

  return (
    <ToastProvider>
      <div className="min-h-dvh lg:pl-64">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border bg-background lg:block">
          <Sidebar badges={badges} storeName={storeName} />
        </aside>

        {/* Mobile drawer */}
        <div
          className={cn(
            "fixed inset-0 z-50 lg:hidden",
            open ? "visible" : "invisible",
          )}
        >
          <div
            onClick={() => setOpen(false)}
            className={cn(
              "absolute inset-0 bg-foreground/40 transition-opacity",
              open ? "opacity-100" : "opacity-0",
            )}
          />

          <aside
            className={cn(
              "absolute inset-y-0 left-0 w-72 bg-background transition-transform duration-200",
              open ? "translate-x-0" : "-translate-x-full",
            )}
          >
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2.5 right-2"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
            >
              <X />
            </Button>

            <Sidebar
              badges={badges}
              onNavigate={() => setOpen(false)}
              storeName={storeName}
            />
          </aside>
        </div>

        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu />
          </Button>

          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />

            <input
              type="search"
              placeholder="Search products, orders, customers…"
              className="h-10 w-full rounded-xs border border-transparent bg-surface pr-3 pl-10 text-sm placeholder:text-subtle-foreground focus:border-accent focus:bg-background focus:outline-none"
            />
          </div>

          <div className="ml-auto flex items-center gap-1">
            {/* The shop is a separate app layout, so a plain link (not next/link). Icon only on phones. */}
            <a
              href="/"
              target="_blank"
              rel="noopener"
              title="Open the shop in a new tab"
              className="flex h-10 items-center gap-2 rounded-sm px-2.5 text-sm font-semibold text-muted-foreground hover:bg-surface hover:text-foreground sm:px-3"
            >
              <Store aria-hidden="true" className="size-[1.125rem] sm:hidden" />
              <span className="max-sm:sr-only">View store</span>
              <ExternalLink aria-hidden="true" className="size-3.5 max-sm:hidden" />
            </a>

            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              className="relative"
            >
              <Bell />
              <span className="absolute top-2.5 right-3 size-2 rounded-full bg-sale-surface" />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[84rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
