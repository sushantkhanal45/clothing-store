"use client";

import { forgotPasswordSchema, PASSWORD_RESET_MINUTES } from "@clothing-store/shared";
import { Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminApiError } from "../services/admin-api";
import { requestPasswordReset } from "../services/admin-auth";

/**
 * Forgotten password: asks for the admin's email and sends a link to choose a new password
 * (POST /api/v1/admin/auth/forgot-password). It says the same whether or not the email is an
 * admin's, so the page can't be used to find out who is.
 */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    const checked = forgotPasswordSchema.safeParse({ email });
    if (!checked.success) return setError(email.trim() ? "Enter a valid email address" : "Enter your email");

    setError(null);
    setProblem(null);
    setSending(true);
    try {
      await requestPasswordReset(checked.data.email);
      setSentTo(checked.data.email);
    } catch (err) {
      setProblem(err instanceof AdminApiError ? err.message : "Couldn't send the email. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (sentTo) {
    return (
      <div role="status" className="grid gap-4 text-sm">
        <span className="grid size-11 place-items-center rounded-full bg-success/10 text-success">
          <Mail className="size-5" />
        </span>
        <p>
          If <strong className="break-all">{sentTo}</strong> belongs to an admin, we&apos;ve sent it a link to choose a new password. The link works
          for {PASSWORD_RESET_MINUTES} minutes.
        </p>
        <p className="text-muted-foreground">Nothing after a few minutes? Check the spam folder, or ask again in a minute.</p>
        <div className="border-t border-border pt-4 text-xs font-semibold">
          <button type="button" onClick={() => setSentTo(null)} className="underline underline-offset-4 hover:text-accent">
            Use another email
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Input
        label="Email"
        type="email"
        inputMode="email"
        placeholder="you@store.com"
        autoComplete="username"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={error ?? undefined}
        autoFocus
      />
      {problem && (
        <p role="alert" className="rounded-xs bg-danger/8 px-3 py-2 text-sm font-semibold text-danger">
          {problem}
        </p>
      )}
      <Button type="submit" fullWidth disabled={sending}>
        <Mail /> {sending ? "Sending…" : "Email me a link"}
      </Button>
    </form>
  );
}
