"use client";

import { changePasswordSchema } from "@clothing-store/shared";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Card, useToast } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorsFrom, type Errors } from "../../lib/settings-form";
import { useAdminSession } from "../../session/admin-session";
import { AdminApiError } from "../../services/admin-api";
import { changePassword } from "../../services/admin-settings";

type Values = { currentPassword: string; newPassword: string; confirmPassword: string };
const EMPTY: Values = { currentPassword: "", newPassword: "", confirmPassword: "" };
const FIELDS = Object.keys(EMPTY) as (keyof Values)[];

/**
 * Settings › Account: change the admin's password. Unlike the rest of Settings this has a
 * button: a password is only changed once it's typed in full and checked. Every other device
 * signed in to the admin is signed out; this one stays signed in.
 */
export function PasswordCard() {
  const { admin } = useAdminSession();
  const toast = useToast();
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [show, setShow] = useState(false);

  const field = (name: keyof Values) => ({
    name,
    value: values[name],
    error: errors[name],
    type: show ? "text" : "password",
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      if (errors[name]) setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== name)));
      setDone(false);
    },
  });

  function showErrors(next: Errors) {
    setErrors(next);
    const first = FIELDS.find((name) => next[name]);
    if (first) document.querySelector<HTMLInputElement>(`#change-password [name="${first}"]`)?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setProblem(null);
    const checked = changePasswordSchema.safeParse(values);
    const next = checked.success ? {} : errorsFrom(checked.error.issues);
    if (!next.newPassword && values.confirmPassword !== values.newPassword) next.confirmPassword = "This doesn't match the new password";
    if (Object.keys(next).length > 0) return showErrors(next);

    setSaving(true);
    try {
      await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      setValues(EMPTY);
      setErrors({});
      setDone(true);
      toast("Password changed");
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 400 && error.details.length > 0) showErrors(errorsFrom(error.details));
      else setProblem(error instanceof AdminApiError ? error.message : "Couldn't change the password. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Password" description={`For signing in as ${admin.email}. Use at least 12 characters: a few words only you would put together are easy to remember and hard to guess.`}>
      <form id="change-password" noValidate onSubmit={submit} className="grid gap-4">
        {/* Lets password managers save the new password under the right account. */}
        <input type="email" name="username" autoComplete="username" value={admin.email} readOnly hidden />
        <div className="sm:w-1/2 sm:pr-2">
          <Input label="Current password" autoComplete="current-password" {...field("currentPassword")} />
        </div>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Input label="New password" autoComplete="new-password" hint="At least 12 characters." {...field("newPassword")} />
          <Input label="New password again" autoComplete="new-password" {...field("confirmPassword")} />
        </div>
        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} className="size-4 accent-[var(--accent)]" />
          Show passwords
        </label>

        {problem && (
          <p role="alert" className="text-sm font-medium text-danger">
            {problem}
          </p>
        )}
        {done && (
          <p role="status" className="rounded-sm bg-success/10 px-4 py-3 text-sm font-semibold text-success">
            Password changed. Any other phone or computer signed in to the admin has been signed out; you&apos;re still signed in here.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">Changing it signs you out everywhere else.</p>
          <Button type="submit" disabled={saving}>
            {saving ? "Changing…" : "Change password"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
