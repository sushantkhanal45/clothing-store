import Link from "next/link";
import { ADMIN_ROUTES } from "@/constants/routes";
import { AuthPage } from "@/features/admin/components/auth-page";
import { ForgotPasswordForm } from "@/features/admin/views/forgot-password-form";

export const metadata = { title: "Forgot password" };

export default function AdminForgotPasswordPage() {
  return (
    <AuthPage
      title="Forgot your password?"
      description="Enter the email you sign in with. We'll send you a link to choose a new password."
      footer={
        <Link href={ADMIN_ROUTES.login} className="font-semibold underline underline-offset-4 hover:text-foreground">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthPage>
  );
}
