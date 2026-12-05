import Link from "next/link";
import { ADMIN_ROUTES } from "@/constants/routes";
import { AuthPage } from "@/features/admin/components/auth-page";
import { ResetPasswordForm } from "@/features/admin/views/reset-password-form";

export const metadata = { title: "Choose a new password" };

/** Opened from the "forgot password" email: /admin/reset-password#token=… */
export default function AdminResetPasswordPage() {
  return (
    <AuthPage
      title="Choose a new password"
      description="Use at least 12 characters: a few words only you would put together are easy to remember and hard to guess. Saving it signs you out everywhere else."
      footer={
        <Link href={ADMIN_ROUTES.login} className="font-semibold underline underline-offset-4 hover:text-foreground">
          Back to sign in
        </Link>
      }
    >
      <ResetPasswordForm />
    </AuthPage>
  );
}
