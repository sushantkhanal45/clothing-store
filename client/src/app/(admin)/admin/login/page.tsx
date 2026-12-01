import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata = { title: "Sign in" };

export default function AdminLoginPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm">
        <p className="heading-display mb-8 text-center text-[1.75rem] font-semibold tracking-[-0.02em]">
          Clothing Store<span className="text-accent">.</span>
        </p>
        <div className="rounded-md border border-border bg-background p-7">
          <h1 className="text-lg font-bold">Sign in to admin</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">Manage products, orders and your storefront.</p>
          <div className="grid gap-4">
            <Input label="Email" type="email" placeholder="you@store.com" autoComplete="email" />
            <Input label="Password" type="password" placeholder="••••••••" autoComplete="current-password" />
            <Link href="/admin" className={buttonClasses({ fullWidth: true })}>
              Sign in
            </Link>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Forgot your password? Contact your developer.</p>
      </div>
    </div>
  );
}
