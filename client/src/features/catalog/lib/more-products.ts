import { ROUTES } from "@/constants/routes";
import type { CardProduct } from "./card-product";

/** What GET /shop/more answers: one page of a product list, and how many products the list has now. */
export type MoreProducts = { products: CardProduct[]; total: number };

/**
 * The address of one page of a product list, from the list's own address for that page:
 * "/categories/women?size=M&page=11" → "/shop/more?size=M&page=11&from=%2Fcategories%2Fwomen".
 * The server works out which products the list covers from `from`, as the page itself does.
 */
export function moreProductsUrl(listHref: string): string {
  const [path = "", search = ""] = listHref.split("?");
  const params = new URLSearchParams(search);
  params.set("from", path);
  return `${ROUTES.moreProducts}?${params.toString()}`;
}

/** One page of a product list, from GET /shop/more (app/(store)/shop/more/route.ts). */
export async function fetchMoreProducts(listHref: string): Promise<MoreProducts> {
  const response = await fetch(moreProductsUrl(listHref));
  if (!response.ok) throw new Error(`More products: ${response.status}`);
  return (await response.json()) as MoreProducts;
}
