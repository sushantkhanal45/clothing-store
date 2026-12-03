import {
  DEFAULT_COLLECTIONS,
  newCollectionSlug,
  type AdminCollection,
  type Collection,
  type CollectionSource,
  type collectionInputSchema,
  type reorderCollectionsSchema,
} from "@clothing-store/shared";
import type { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import { toAdminSummary } from "../products/admin-product.service.js";
import { Product, type ProductRecord } from "../products/product.model.js";
import { publicProductFilter } from "../settings/settings.service.js";
import { ProductCollection } from "./collection.model.js";

type Input = z.output<typeof collectionInputSchema>;
type Row = Collection & { position: number };
type StoredSource = { kind: CollectionSource["kind"]; flag?: string | null; tag?: string | null; productSlugs?: string[] | null };

/** The stored source, with only the fields its kind uses. */
function toSource(source: StoredSource): CollectionSource {
  switch (source.kind) {
    case "flag":
      return { kind: "flag", flag: source.flag as Extract<CollectionSource, { kind: "flag" }>["flag"] };
    case "tag":
      return { kind: "tag", tag: source.tag ?? "" };
    case "manual":
      return { kind: "manual", productSlugs: source.productSlugs ?? [] };
  }
}

const toCollection = ({ slug, title, description, visible, source }: Row): Collection => ({ slug, title, description, visible, source: toSource(source) });

const defaultRows = (): Row[] => DEFAULT_COLLECTIONS.map((collection, position) => ({ ...collection, position }));

/** Every collection in order: the saved ones, or the defaults while none are saved. */
async function rows(): Promise<Row[]> {
  const saved = await ProductCollection.find({}, { _id: 0, slug: 1, title: 1, description: 1, visible: 1, source: 1, position: 1 })
    .sort({ position: 1 })
    .lean<Row[]>();
  return saved.length ? saved : defaultRows();
}

/** Every collection, hidden ones included. */
export async function listCollections(): Promise<Collection[]> {
  return (await rows()).map(toCollection);
}

/** GET /api/v1/collections: the ones the shop shows, in order. Which products are in each is worked out by the shop from the product list. */
export async function listPublicCollections(): Promise<Collection[]> {
  return (await listCollections()).filter((collection) => collection.visible);
}

/** A database filter for the products in a collection. */
function productsIn(source: CollectionSource): Record<string, unknown> {
  switch (source.kind) {
    case "flag":
      return { [`flags.${source.flag}`]: true };
    case "tag":
      return { tags: source.tag };
    case "manual":
      return { slug: { $in: source.productSlugs } };
  }
}

/** The admin's list, with how many products the shop shows in each right now, and the hand-picked products. */
export async function listAdminCollections(): Promise<AdminCollection[]> {
  const [collections, shown] = await Promise.all([listCollections(), publicProductFilter()]);
  const pickedSlugs = collections.flatMap((c) => (c.source.kind === "manual" ? c.source.productSlugs : []));
  const [counts, pickedRecords] = await Promise.all([
    Promise.all(collections.map((c) => Product.countDocuments({ ...shown, ...productsIn(c.source) }))),
    pickedSlugs.length ? Product.find({ slug: { $in: [...new Set(pickedSlugs)] } }).lean<ProductRecord[]>() : [],
  ]);
  const picked = new Map(pickedRecords.map((record) => [record.slug, toAdminSummary(record)]));
  return collections.map((collection, i) => ({
    ...collection,
    products: counts[i] ?? 0,
    ...(collection.source.kind === "manual" ? { picked: collection.source.productSlugs.flatMap((slug) => picked.get(slug) ?? []) } : {}),
  }));
}

/** The first change saves the default collections, so it has something to change. */
async function ensureSaved(): Promise<void> {
  if (await ProductCollection.exists({})) return;
  try {
    await ProductCollection.insertMany(defaultRows(), { ordered: false });
  } catch (error) {
    // Another request saved them at the same moment.
    if ((error as { code?: number }).code !== 11000) throw error;
  }
}

async function assertExists(slug: string): Promise<void> {
  if (!(await ProductCollection.exists({ slug }))) throw AppError.notFound("That collection isn't in the shop any more. Reload the page.");
}

/** Two collections can't share a title: the admin and the shop would show two of the same. */
async function assertTitleFree(title: string, except?: string): Promise<void> {
  const others = await ProductCollection.find(except ? { slug: { $ne: except } } : {}, { title: 1 }).lean<{ title: string }[]>();
  if (!others.some((other) => other.title.toLowerCase() === title.toLowerCase())) return;
  const message = `There's already a collection called ${title}.`;
  throw new AppError(400, message, "VALIDATION_ERROR", [{ path: ["title"], message }]);
}

/** Hand-picked products that have since been deleted are dropped; the rest keep their order. */
async function cleanSource(source: CollectionSource): Promise<CollectionSource> {
  if (source.kind !== "manual" || !source.productSlugs.length) return source;
  const found = new Set(
    (await Product.find({ slug: { $in: source.productSlugs } }, { slug: 1 }).lean<{ slug: string }[]>()).map((product) => product.slug),
  );
  return { kind: "manual", productSlugs: source.productSlugs.filter((slug) => found.has(slug)) };
}

export async function createCollection(input: Input): Promise<AdminCollection[]> {
  await ensureSaved();
  await assertTitleFree(input.title);
  const all = await ProductCollection.find({}, { slug: 1, position: 1 }).lean<{ slug: string; position: number }[]>();
  try {
    await ProductCollection.create({
      slug: newCollectionSlug(input.title, new Set(all.map((row) => row.slug))),
      title: input.title,
      description: input.description,
      visible: input.visible,
      source: await cleanSource(input.source),
      position: all.length ? Math.max(...all.map((row) => row.position)) + 1 : 0,
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw AppError.conflict("Someone added a collection at the same moment. Try again.");
    throw error;
  }
  return listAdminCollections();
}

/** Changes everything but the slug, so links to the collection keep working. */
export async function updateCollection(slug: string, input: Input): Promise<AdminCollection[]> {
  await ensureSaved();
  await assertExists(slug);
  await assertTitleFree(input.title, slug);
  await ProductCollection.updateOne(
    { slug },
    // Replaced whole, so a source switched from tag to flag doesn't keep the old tag.
    { $set: { title: input.title, description: input.description, visible: input.visible, source: await cleanSource(input.source) } },
  );
  return listAdminCollections();
}

/** Its page goes; the products stay. Links to it elsewhere in the shop stop working, which the admin warns about. */
export async function deleteCollection(slug: string): Promise<AdminCollection[]> {
  await ensureSaved();
  await assertExists(slug);
  await ProductCollection.deleteOne({ slug });
  return listAdminCollections();
}

/** Puts every collection in the order given. */
export async function reorderCollections({ order }: z.output<typeof reorderCollectionsSchema>): Promise<AdminCollection[]> {
  await ensureSaved();
  const saved = new Set((await ProductCollection.find({}, { slug: 1 }).lean<{ slug: string }[]>()).map((row) => row.slug));
  const same = order.length === saved.size && new Set(order).size === order.length && order.every((slug) => saved.has(slug));
  if (!same) throw AppError.conflict("The collections changed since this page loaded. Reload the page and try again.");
  await ProductCollection.bulkWrite(order.map((slug, position) => ({ updateOne: { filter: { slug }, update: { $set: { position } } } })));
  return listAdminCollections();
}
