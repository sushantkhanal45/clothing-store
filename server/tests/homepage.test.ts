
import request from "supertest";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { useTestDatabase } from "./setup-db.js";

process.env.JWT_SECRET ??=
  "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");
const { Admin } = await import("../src/modules/admins/admin.model.js");
const { hashPassword } = await import("../src/core/security/password.js");
const {
  HomepageConfigurationModel,
} = await import("../src/modules/homepage/homepage.model.js");

useTestDatabase();

const app = createApp({
  NODE_ENV: "test",
  CORS_ORIGINS: ["http://localhost:3000"],
});

const PASSWORD = "correct horse battery staple";
const ADMIN_EMAIL = "homepage-test@example.com";

let passwordHash: string;

const validConfiguration = {
  sections: [
    {
      id: "brand-story-main",
      type: "brand-story",
      enabled: true,
      eyebrow: "Our Story",
      heading: "Style that feels like you",
      body: "Discover thoughtfully selected fashion for everyday life.",
      cta: {
        label: "Discover our story",
        href: "/about",
      },
    },
  ],
};

async function signIn() {
  const agent = request.agent(app);

  const response = await agent
    .post("/api/v1/admin/auth/login")
    .send({
      email: ADMIN_EMAIL,
      password: PASSWORD,
    });

  expect(response.status).toBe(200);

  return agent;
}

describe("Homepage API", () => {
  beforeAll(async () => {
    passwordHash = await hashPassword(PASSWORD);
  });

  beforeEach(async () => {
    await HomepageConfigurationModel.deleteMany({});
    await Admin.deleteMany({});

    await Admin.create({
      name: "Homepage Test Admin",
      email: ADMIN_EMAIL,
      passwordHash,
      status: "ACTIVE",
    });
  });

  describe("GET /api/v1/homepage", () => {
    it("returns null when no homepage configuration exists", async () => {
      const response = await request(app).get("/api/v1/homepage");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        configuration: null,
      });
    });

    it("returns the saved homepage configuration", async () => {
      await HomepageConfigurationModel.create({
        _id: "homepage",
        configuration: validConfiguration,
      });

      const response = await request(app).get("/api/v1/homepage");

      expect(response.status).toBe(200);
      expect(response.body.configuration).toEqual(validConfiguration);
    });
  });

  describe("Admin homepage routes", () => {
    it("requires authentication to access the admin homepage", async () => {
      const response = await request(app).get(
        "/api/v1/admin/homepage",
      );

      expect(response.status).toBe(401);
    });

    it("allows an authenticated admin to retrieve the homepage configuration", async () => {
      const agent = await signIn();

      const response = await agent.get("/api/v1/admin/homepage");

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("configuration");
      expect(response.body.configuration).toBeNull();
    });

    it("allows an authenticated admin to save a valid configuration", async () => {
      const agent = await signIn();

      const response = await agent
        .put("/api/v1/admin/homepage")
        .send(validConfiguration);

      expect(response.status).toBe(200);
      expect(response.body.configuration).toEqual(validConfiguration);
      expect(response.body.updatedAt).toBeDefined();
      expect(response.body.updatedBy).toBe("Homepage Test Admin");
    });

    it("does not allow an unauthenticated admin update", async () => {
      const response = await request(app)
        .put("/api/v1/admin/homepage")
        .send(validConfiguration);

      expect(response.status).toBe(401);

      const saved = await HomepageConfigurationModel.findById("homepage");
      expect(saved).toBeNull();
    });

    it("rejects an invalid homepage configuration", async () => {
      const agent = await signIn();

      const invalidConfiguration = {
        sections: [
          {
            id: "invalid-section",
            type: "unknown-section",
            enabled: true,
          },
        ],
      };

      const response = await agent
        .put("/api/v1/admin/homepage")
        .send(invalidConfiguration);

      expect(response.status).toBe(400);
    });

    it("rejects links that would run code instead of opening a page", async () => {
      const agent = await signIn();

      for (const href of ["javascript:alert(document.cookie)", "//evil.example"]) {
        const response = await agent.put("/api/v1/admin/homepage").send({
          sections: [{ ...validConfiguration.sections[0], cta: { label: "Discover our story", href } }],
        });

        expect(response.status).toBe(400);
        expect(response.body.error.details[0].message).toBe(
          "Use a page on this shop, like /shop, or a full link starting with https://",
        );
      }

      expect(await HomepageConfigurationModel.findById("homepage")).toBeNull();
    });

    it("rejects duplicate section IDs", async () => {
      const agent = await signIn();

      const duplicateConfiguration = {
        sections: [
          {
            ...validConfiguration.sections[0],
            id: "duplicate",
          },
          {
            ...validConfiguration.sections[0],
            id: "duplicate",
          },
        ],
      };

      const response = await agent
        .put("/api/v1/admin/homepage")
        .send(duplicateConfiguration);

      expect(response.status).toBe(400);
    });

    it("does not overwrite a saved configuration after an invalid update", async () => {
      const agent = await signIn();

      const firstSave = await agent
        .put("/api/v1/admin/homepage")
        .send(validConfiguration);

      expect(firstSave.status).toBe(200);

      const invalidUpdate = await agent
        .put("/api/v1/admin/homepage")
        .send({ sections: [] });

      expect(invalidUpdate.status).toBe(400);

      const finalResponse = await agent.get("/api/v1/admin/homepage");

      expect(finalResponse.status).toBe(200);
      expect(finalResponse.body.configuration).toEqual(validConfiguration);
    });
  });
});
