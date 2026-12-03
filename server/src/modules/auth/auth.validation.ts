
import { changePasswordSchema } from "@clothing-store/shared";
import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(254)
    .transform((value) => value.toLowerCase()),

  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password is too long"),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** POST /admin/auth/password: the rules are shared with the admin's form. */
export { changePasswordSchema };
export type ChangePasswordData = z.output<typeof changePasswordSchema>;
