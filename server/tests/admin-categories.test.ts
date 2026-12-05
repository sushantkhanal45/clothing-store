import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { useTestDatabase } from "./setup-db.js";

// Admin sessions are signed with JWT_SECRET; set one before the app loads.
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");
const { Admin } = await import("../src/modules/admins/admin.model.js");
const { hashPassword } = await import("../src/core/security/password.js");
const { Product } = await import("../src/modules/products/product.model.js");
const { Category } = await import("../src/modules/categories/category.model.js");

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";

type Item = { slug: string; name: string; visible: boolean; products: number; description: string; image: string };
type Dept = Item & { children: Item[] };

const shirt = (overrides: Record<string, unknown> = {}) => ({
  name: "Linen Shirt",
  category: { slug: "men-shirts", name: "Shirts" },
  sellingPrice: 2000,
  images: [],
  colours: [{ name: "Navy", hex: "#1f2a44" }],
  sizes: ["M"],
  variants: [{ size: "M", colour: "Navy", stock: 5 }],
  availability: "ACTIVE",
  flags: { newArrival: false, bestSeller: false, trending: false, featured: false, onSale: false },
  tags: [],
  description: "",
  specs: [],
  details: [],
  ...overrides,
});

let passwordHash: string;
beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});
beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Admin.deleteMany({}), Category.deleteMany({})]);
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  expect((await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD })).status).toBe(200);
  return agent;
}

const dept = (departments: Dept[], slug: string) => departments.find((d) => d.slug === slug)!;
const shopCategories = async () => (await request(app).get("/api/v1/store")).body.categories as Dept[];

describe("admin categories", () => {
  it("are for signed-in admins only", async () => {
    expect((await request(app).get("/api/v1/admin/categories")).status).toBe(401);
    expect((await request(app).post("/api/v1/admin/categories").send({ name: "Sarees", parent: "women" })).status).toBe(401);
  });

  it("start as the default menu, with how many products are in each", async () => {
    const agent = await signedIn();
    await agent.post("/api/v1/admin/products").send(shirt());
    const { departments } = (await agent.get("/api/v1/admin/categories")).body as { departments: Dept[] };
    expect(departments.map((d) => d.name)).toEqual(["Women", "Men", "Kids", "Footwear", "Accessories"]);
    expect(dept(departments, "men")).toMatchObject({ products: 1, visible: true });
    expect(dept(departments, "men").children.find((c) => c.slug === "men-shirts")).toMatchObject({ name: "Shirts", products: 1 });
    // The shop gets the same list, from GET /store.
    expect((await shopCategories()).map((d) => d.slug)).toEqual(["women", "men", "kids", "footwear", "accessories"]);
    expect(await Category.countDocuments()).toBe(0); // nothing saved until the first change
  });

  it("add departments and categories, keeping the defaults, and refuse a name used twice", async () => {
    const agent = await signedIn();
    let res = await agent.post("/api/v1/admin/categories").send({ name: "Sarees & Lehengas", parent: "women", description: "Wedding season." });
    expect(res.status).toBe(201);
    expect(dept(res.body.departments, "women").children.at(-1)).toMatchObject({ slug: "women-sarees-lehengas", name: "Sarees & Lehengas", description: "Wedding season.", visible: true });

    res = await agent.post("/api/v1/admin/categories").send({ name: "Home & Living" });
    expect(res.status).toBe(201);
    expect((res.body.departments as Dept[]).at(-1)).toMatchObject({ slug: "homeliving", name: "Home & Living", children: [] });
    expect(res.body.departments).toHaveLength(6);

    res = await agent.post("/api/v1/admin/categories").send({ name: "tops", parent: "women" });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ path: ["name"], message: "This department already has a category called tops." }]);
    // Same name in another department is fine.
    expect((await agent.post("/api/v1/admin/categories").send({ name: "Tops", parent: "homeliving" })).status).toBe(201);
    // Categories only go one level deep.
    expect((await agent.post("/api/v1/admin/categories").send({ name: "Silk", parent: "women-tops" })).status).toBe(400);
  });

  it("rename a category everywhere its products show, without counting it as a product edit", async () => {
    const agent = await signedIn();
    const created = (await agent.post("/api/v1/admin/products").send(shirt())).body.product;
    const before = await Product.findById(created.id).lean();

    const res = await agent.put("/api/v1/admin/categories/men-shirts").send({ name: "Shirts & Overshirts", description: "", visible: true });
    expect(res.status).toBe(200);
    await agent.put("/api/v1/admin/categories/men").send({ name: "Menswear", description: "For him.", visible: true });

    const after = await Product.findById(created.id).lean();
    expect(after!.category!.name).toBe("Shirts & Overshirts");
    expect(after!.updatedAt).toEqual(before!.updatedAt);
    const [product] = (await request(app).get("/api/v1/products")).body.products;
    expect(product).toMatchObject({ categorySlug: "men-shirts", categoryName: "Shirts & Overshirts", departmentName: "Menswear" });
    expect(dept(await shopCategories(), "men")).toMatchObject({ name: "Menswear", description: "For him." });
  });

  it("hide and show", async () => {
    const agent = await signedIn();
    await agent.put("/api/v1/admin/categories/kids-sets").send({ name: "Kids Sets", description: "", visible: false });
    await agent.put("/api/v1/admin/categories/footwear").send({ name: "Footwear", description: "", visible: false });
    const shop = await shopCategories();
    expect(dept(shop, "kids").children.find((c) => c.slug === "kids-sets")!.visible).toBe(false);
    expect(dept(shop, "footwear").visible).toBe(false);
  });

  it("delete only what's empty, and keep at least one department", async () => {
    const agent = await signedIn();
    await agent.post("/api/v1/admin/products").send(shirt());

    let res = await agent.delete("/api/v1/admin/categories/men-shirts");
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe("1 product is in Shirts. Move it to another category first, or hide Shirts instead.");
    res = await agent.delete("/api/v1/admin/categories/kids");
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/^Kids still has 5 categories in it/);

    res = await agent.delete("/api/v1/admin/categories/men-shorts");
    expect(res.status).toBe(200);
    expect(dept(res.body.departments, "men").children.map((c: Item) => c.slug)).not.toContain("men-shorts");

    // Empty a department, then delete it.
    for (const c of dept(res.body.departments, "accessories").children) await agent.delete(`/api/v1/admin/categories/${c.slug}`);
    expect((await agent.delete("/api/v1/admin/categories/accessories")).status).toBe(200);

    await Category.deleteMany({ slug: { $nin: ["women"] } });
    res = await agent.delete("/api/v1/admin/categories/women");
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/at least one department/);
  });

  it("keep a photo for each, starting with the demo photos", async () => {
    const agent = await signedIn();
    const women = "/images/products/pleated-wide-leg-trousers.jpg";
    expect(dept(await shopCategories(), "women")).toMatchObject({ image: women });
    expect(dept(await shopCategories(), "women").children.find((c) => c.slug === "women-tops")!.image).toBe("");

    const link = "https://res.cloudinary.com/shop/image/upload/v1/sarees.jpg";
    let res = await agent.post("/api/v1/admin/categories").send({ name: "Sarees", parent: "women", image: link });
    expect(res.status).toBe(201);
    expect(dept(res.body.departments, "women").children.at(-1)).toMatchObject({ slug: "women-sarees", image: link });

    res = await agent.post("/api/v1/admin/categories").send({ name: "Capes", parent: "men", image: "http://example.com/cape.jpg" });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([expect.objectContaining({ path: ["image"], message: "Use a full link starting with https://" })]);

    // Hiding from the list sends no photo: it stays.
    await agent.put("/api/v1/admin/categories/women").send({ name: "Women", description: "", visible: false });
    expect(dept(await shopCategories(), "women")).toMatchObject({ visible: false, image: women });
    res = await agent.put("/api/v1/admin/categories/women").send({ name: "Women", description: "", visible: true, image: "" });
    expect(dept(res.body.departments, "women").image).toBe("");
    expect(dept(await shopCategories(), "women").image).toBe("");
  });

  it("give categories saved before photos existed their starting photo", async () => {
    const agent = await signedIn();
    await agent.post("/api/v1/admin/categories").send({ name: "Sarees", parent: "women" });
    await Category.updateMany({}, { $unset: { image: 1 } });
    const shop = await shopCategories();
    expect(dept(shop, "men").image).toBe("/images/products/gloss-puffer-jacket.jpg");
    expect(dept(shop, "women").children.find((c) => c.slug === "women-ethnic-wear")!.image).toBe("/images/lifestyle/bridal-lehenga.jpg");
    expect(dept(shop, "women").children.find((c) => c.slug === "women-sarees")!.image).toBe("");
  });

  it("reorder departments and categories, refusing a list that's out of date", async () => {
    const agent = await signedIn();
    let res = await agent.put("/api/v1/admin/categories/order").send({ parent: null, order: ["men", "women", "kids", "footwear", "accessories"] });
    expect(res.status).toBe(200);
    expect(res.body.departments.map((d: Dept) => d.slug)).toEqual(["men", "women", "kids", "footwear", "accessories"]);

    res = await agent.put("/api/v1/admin/categories/order").send({ parent: "kids", order: ["kids-sets", "kids-boys", "kids-girls", "kids-baby", "kids-school-wear"] });
    expect(dept(res.body.departments, "kids").children[0]!.slug).toBe("kids-sets");

    res = await agent.put("/api/v1/admin/categories/order").send({ parent: "kids", order: ["kids-sets", "kids-boys"] });
    expect(res.status).toBe(409);
  });

  it("only let products go in a category the shop has", async () => {
    const agent = await signedIn();
    let res = await agent.post("/api/v1/admin/products").send(shirt({ category: { slug: "men-capes", name: "Capes" } }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toEqual(["category"]);

    // The name saved is the shop's, whatever the form sent.
    res = await agent.post("/api/v1/admin/products").send(shirt({ category: { slug: "men-shirts", name: "Old name" } }));
    expect(res.body.product.categoryName).toBe("Shirts");

    res = await agent.post("/api/v1/admin/products/import").send({ dryRun: true, products: [shirt({ sku: "IMP-1", category: { slug: "men-capes", name: "Capes" } })] });
    expect(res.body.results[0].issues).toEqual([{ path: ["category"], message: expect.stringMatching(/isn't in your shop/) }]);
  });
});
