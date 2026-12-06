import type {
  AdminProduct,
  AdminProductList,
  ImportProductsInput,
  ImportProductsResult,
  ListProductsQuery,
  ProductInput,
  UpdateStockInput,
} from "@clothing-store/shared";
import { adminDownload, adminRequest } from "./admin-api";

function listParams(query: ListProductsQuery): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  if (query.category) params.set("category", query.category);
  if (query.stock) params.set("stock", query.stock);
  if (query.inShop) params.set("inShop", query.inShop);
  if (query.page && Number(query.page) > 1) params.set("page", String(query.page));
  return params.size ? `?${params}` : "";
}

/** GET /admin/products: every product (drafts and archived too), 20 per page, with counts per status. */
export function listProducts(query: ListProductsQuery, signal?: AbortSignal): Promise<AdminProductList> {
  return adminRequest<AdminProductList>(`/products${listParams(query)}`, { signal });
}

/** GET /admin/products/export: downloads the products the list shows (all pages) as a CSV file. */
export function exportProducts(query: Omit<ListProductsQuery, "page">): Promise<void> {
  return adminDownload(`/products/export${listParams(query)}`, "products.csv");
}

/** POST /admin/products/import: with `dryRun` it only checks. Each product gets its own result. */
export function importProducts(input: ImportProductsInput): Promise<ImportProductsResult> {
  return adminRequest<ImportProductsResult>("/products/import", { method: "POST", body: input });
}

export async function getProduct(id: string, signal?: AbortSignal): Promise<AdminProduct> {
  const { product } = await adminRequest<{ product: AdminProduct }>(`/products/${encodeURIComponent(id)}`, { signal });
  return product;
}

/** POST /admin/products (no id) or PUT /admin/products/:id. A 400 lists each problem with its field. */
export async function saveProduct(input: ProductInput, id?: string): Promise<AdminProduct> {
  const { product } = await adminRequest<{ product: AdminProduct }>(id ? `/products/${encodeURIComponent(id)}` : "/products", {
    method: id ? "PUT" : "POST",
    body: input,
  });
  return product;
}

/** PATCH /admin/products/:id/stock: send what the screen showed (`stockWas`) so sales meanwhile aren't lost. */
export async function updateStock(id: string, input: UpdateStockInput): Promise<AdminProduct> {
  const { product } = await adminRequest<{ product: AdminProduct }>(`/products/${encodeURIComponent(id)}/stock`, { method: "PATCH", body: input });
  return product;
}
