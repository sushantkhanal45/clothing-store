"use client";

import { resetPasswordSchema } from "@clothing-store/shared";
import { KeyRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type ChangeEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ADMIN_ROUTES } from "@/constants/routes";
import { errorsFrom, type Errors } from "../lib/settings-form";
import { AdminApiError } from "../services/admin-api";
import { resetPassword } from "../services/admin-auth";

type Values = { newPassword: string; confirmPassword: string };

/** The token in the emailed link, /admin/reset-password#token=…: a #fragment is never sent to a server. */
const tokenFromLink = () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
/** Follows the link's #fragment, also when another link is opened in the same tab. */
const onHashChange = (callback: () => void) => {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
};
const isToken = (token: string) => resetPasswordSchema.shape.token.safeParse(token).success;

function AskAgain({ children }: { children: string }) {
  return (
    <div className="grid gap-4 text-sm">
      <p role="alert" className="rounded-xs bg-danger/8 px-3 py-2 font-semibold text-danger">
        {children}
      </p>
      <Link href={ADMIN_ROUTES.forgotPassword} className="text-xs font-semibold underline underline-offset-4 hover:text-accent">
        Ask for a new link
      </Link>
    </div>
  );
}

/**
 * Choose a new password with the link from the "forgot password" email
 * (POST /api/v1/admin/auth/reset-password). Afterwards this browser is signed in and every
 * other one is signed out, so it goes straight to the dashboard.
 */
export function ResetPasswordForm() {
  const router = useRouter();
  // Null until the page runs in the browser, where the link can be read.
  const token = useSyncExternalStore(onHashChange, tokenFromLink, () => null);
  const [values, setValues] = useState<Values>({ newPassword: "", confirmPassword: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [linkInvalid, setLinkInvalid] = useState(false);
  const [show, setShow] = useState(false);
  const [state, setState] = useState<"editing" | "saving" | "done">("editing");

  if (token === null) return <div className="h-52" aria-busy="true" />;
  if (!isToken(token)) return <AskAgain>This link isn&apos;t complete. Open it from the email again, or ask for a new one.</AskAgain>;
  if (linkInvalid) return <AskAgain>This link has expired or was already used. Ask for a new one.</AskAgain>;

  const field = (name: keyof Values) => ({
    name,
    value: values[name],
    error: errors[name],
    type: show ? "text" : "password",
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      if (errors[name]) setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== name)));
    },
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (state !== "editing") return;
    setProblem(null);
    const checked = resetPasswordSchema.safeParse({ token, newPassword: values.newPassword });
    const next = checked.success ? {} : errorsFrom(checked.error.issues);
    if (!next.newPassword && values.confirmPassword !== values.newPassword) next.confirmPassword = "This doesn't match the new password";
    if (Object.keys(next).length > 0) return setErrors(next);

    setState("saving");
    try {
      await resetPassword(token, values.newPassword);
      setState("done");
      router.replace(ADMIN_ROUTES.dashboard);
    } catch (error) {
      setState("editing");
      if (error instanceof AdminApiError && error.code === "RESET_LINK_INVALID") setLinkInvalid(true);
      else if (error instanceof AdminApiError && error.status === 400 && error.details.length > 0) setErrors(errorsFrom(error.details));
      else setProblem(error instanceof AdminApiError ? error.message : "Couldn't change the password. Please try again.");
    }
  };

  if (state === "done") {
    return (
      <p role="status" className="rounded-sm bg-success/10 px-4 py-3 text-sm font-semibold text-success">
        Password changed. Opening the admin…
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Input label="New password" autoComplete="new-password" hint="At least 12 characters." autoFocus {...field("newPassword")} />
      <Input label="New password again" autoComplete="new-password" {...field("confirmPassword")} />
      <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} className="size-4 accent-[var(--accent)]" />
        Show passwords
      </label>
      {problem && (
        <p role="alert" className="rounded-xs bg-danger/8 px-3 py-2 text-sm font-semibold text-danger">
          {problem}
        </p>
      )}
      <Button type="submit" fullWidth disabled={state !== "editing"}>
        <KeyRound /> {state === "saving" ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
