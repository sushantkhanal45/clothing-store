"use client";

import { LogIn } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { safeNextPath } from "../lib/admin-paths";
import { AdminApiError } from "../services/admin-api";
import { getCurrentAdmin, signIn } from "../services/admin-auth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Admin sign-in (POST /api/v1/admin/auth/login). Returns to the page the admin was trying to open. */
export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  // Already signed in (e.g. opened /admin/login from a bookmark): go straight in.
  useEffect(() => {
    getCurrentAdmin()
      .then((admin) => admin && router.replace(next))
      .catch(() => undefined);
  }, [router, next]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    const fieldErrors = {
      email: !trimmed ? "Enter your email" : !EMAIL_PATTERN.test(trimmed) ? "Enter a valid email address" : undefined,
      password: !password ? "Enter your password" : undefined,
    };
    if (fieldErrors.email || fieldErrors.password) {
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await signIn(trimmed, password);
      router.replace(next);
    } catch (error) {
      setErrors({ form: error instanceof AdminApiError ? error.message : "Couldn't sign in. Please try again." });
      setPassword("");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <Input
        label="Email"
        type="email"
        inputMode="email"
        placeholder="you@store.com"
        autoComplete="username"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
        autoFocus
      />
      <Input
        label="Password"
        type="password"
        placeholder="••••••••"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
      />
      {errors.form && (
        <p role="alert" className="rounded-xs bg-danger/8 px-3 py-2 text-sm font-semibold text-danger">
          {errors.form}
        </p>
      )}
      <Button type="submit" fullWidth disabled={submitting}>
        <LogIn /> {submitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
