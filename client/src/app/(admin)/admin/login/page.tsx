import Link from "next/link";
import { Suspense } from "react";
import { ADMIN_ROUTES } from "@/constants/routes";
import { AuthPage } from "@/features/admin/components/auth-page";
import { LoginForm } from "@/features/admin/views/login-form";

export const metadata = { title: "Sign in" };

export default function AdminLoginPage() {
  return (
    <AuthPage
      title="Sign in to admin"
      description="Manage products, orders and your storefront."
      footer={
        <Link href={ADMIN_ROUTES.forgotPassword} className="font-semibold underline underline-offset-4 hover:text-foreground">
          Forgot your password?
        </Link>
      }
    >
      {/* The form reads ?next= from the URL, so it renders inside Suspense. */}
      <Suspense fallback={<div className="h-52" />}>
        <LoginForm />
      </Suspense>
    </AuthPage>
  );
}
