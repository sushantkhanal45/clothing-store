
import { z } from "zod";
import { env } from "../config/env.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "../config/database.js";
import { hashPassword } from "../core/security/password.js";
import { adminRepository } from "../modules/admins/admin.repository.js";

const initialAdminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
});

async function createInitialAdmin(): Promise<void> {
  const credentials = initialAdminSchema.safeParse({
    name: process.env.INITIAL_ADMIN_NAME,
    email: process.env.INITIAL_ADMIN_EMAIL,
    password: process.env.INITIAL_ADMIN_PASSWORD,
  });

  if (!credentials.success) {
    throw new Error(
      "Invalid initial admin credentials. Check INITIAL_ADMIN_NAME, INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD in server/.env. Password must be 12–128 characters.",
    );
  }

  if (!env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required to create the admin account.");
  }

  const { name, email, password } = credentials.data;

  try {
    await connectDatabase(env.MONGODB_URI);

    const existingAdmin = await adminRepository.existsByEmail(email);

    if (existingAdmin) {
      throw new Error(`An admin account already exists for ${email}.`);
    }

    const passwordHash = await hashPassword(password);

    await adminRepository.create({
      name,
      email,
      passwordHash,
    });

    console.info(`[admin] Initial admin account created: ${email}`);
    console.info("[admin] Remove INITIAL_ADMIN_NAME, INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD from server/.env.");
  } finally {
    await disconnectDatabase();
  }
}

createInitialAdmin().catch((error: unknown) => {
  console.error(
    "[admin] Account creation failed:",
    error instanceof Error ? error.message : "Unknown error",
  );
  process.exitCode = 1;
});
