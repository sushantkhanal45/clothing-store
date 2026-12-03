import type { ProductSource } from "@/features/home/models/homepage.model";
import type { ProductSummary } from "../models/product.model";

/** All products matching a section's product source, in catalogue (or hand-picked) order. */
export function selectBySource(products: ProductSummary[], source: ProductSource): ProductSummary[] {
  switch (source.kind) {
    case "flag":
      return products.filter((product) => product.flags[source.flag]);
    case "manual":
      return source.productSlugs
        .map((slug) => products.find((product) => product.slug === slug))
        .filter((product): product is ProductSummary => Boolean(product));
    case "tag":
      return products.filter((product) => product.tags.includes(source.tag));
    case "collection":
      return []; // For home page sections that follow a collection; comes with the home page admin.
  }
}
