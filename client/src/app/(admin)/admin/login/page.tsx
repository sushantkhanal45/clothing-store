import { Suspense } from "react";
import { LoginForm } from "@/features/admin/views/login-form";
import { getStore } from "@/features/store/services/store.service";

export const metadata = { title: "Sign in" };

export default async function AdminLoginPage() {
  const { name } = await getStore();
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm">
        <p className="heading-display mb-8 text-center text-[1.75rem] font-semibold tracking-[-0.02em]">
          {name}<span className="text-accent">.</span>
        </p>
        <div className="rounded-md border border-border bg-background p-7">
          <h1 className="text-lg font-bold">Sign in to admin</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">Manage products, orders and your storefront.</p>
          {/* The form reads ?next= from the URL, so it renders inside Suspense. */}
          <Suspense fallback={<div className="h-52" />}>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Forgot your password? Contact your developer.</p>
      </div>
    </div>
  );
}
