import type { Department } from "@clothing-store/shared";
import { ROUTES } from "@/constants/routes";
import type { NavGroup, NavItem } from "../models/store.model";

/** Menu items around the departments, and a promo card per department (by slug). Set in store.config.ts. */
export type MenuConfig = {
  start: NavItem[];
  end: NavItem[];
  promos: Record<string, NonNullable<NavItem["promo"]>>;
};

/** Most links in one column of a department's drop-down menu, until it needs a third column. */
const COLUMN = 6;

/**
 * The shop's menu: `start`, then each visible department with its visible categories (set in the
 * admin's Categories screen), then `end`. A department's categories fill up to two columns.
 */
export function buildNavigation(departments: Department[], { start, end, promos }: MenuConfig): NavItem[] {
  const visible = departments.filter((department) => department.visible);
  const shownPages = new Set(visible.flatMap((d) => [ROUTES.category(d.slug), ...d.children.filter((c) => c.visible).map((c) => ROUTES.category(c.slug))]));

  const items = visible.map((department): NavItem => {
    const links = department.children.filter((child) => child.visible).map((child) => ({ label: child.name, href: ROUTES.category(child.slug) }));
    const size = Math.max(COLUMN, Math.ceil(links.length / 2));
    const groups: NavGroup[] = [];
    for (let i = 0; i < links.length; i += size) groups.push({ title: i === 0 ? "Categories" : "More", links: links.slice(i, i + size) });
    const promo = promos[department.slug];
    // A promo that points at a hidden category would lead to a missing page.
    const promoShown = promo && (!promo.href.startsWith(ROUTES.category("")) || shownPages.has(promo.href));
    return { label: department.name, href: ROUTES.category(department.slug), groups, ...(promoShown ? { promo } : {}) };
  });
  return [...start, ...items, ...end];
}
