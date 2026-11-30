import type { ProductImage } from "@/features/catalog/models/product.model";

/**
 * A cart line. Prices are snapshotted at add time for display only;
 * the backend recalculates every price when the order is created.
 */
export type CartItem = {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  size: string;
  colour: string;
  quantity: number;
  unitPrice: number;
  image?: ProductImage;
};
