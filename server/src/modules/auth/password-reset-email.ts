import { PASSWORD_RESET_MINUTES } from "@clothing-store/shared";
import type { Mail } from "../../core/mail/mailer.js";

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The email with a link to choose a new admin password. */
export function passwordResetEmail({ to, name, storeName, link }: { to: string; name: string; storeName: string; link: string }): Mail {
  const subject = `Reset your ${storeName} admin password`;
  const lines = [
    `Hello ${name},`,
    `Someone asked to reset the password of your ${storeName} admin account. To choose a new one, open this link within ${PASSWORD_RESET_MINUTES} minutes:`,
    link,
    "The link works once. If you didn't ask for it, ignore this email: your password stays the same.",
  ];

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f5f2ed;font-family:Arial,Helvetica,sans-serif;color:#232323">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e5e0d8;border-radius:6px;padding:28px">
    <p style="margin:0 0 16px">Hello ${escapeHtml(name)},</p>
    <p style="margin:0 0 20px;line-height:1.5">Someone asked to reset the password of your ${escapeHtml(storeName)} admin account. To choose a new one, use this button within ${PASSWORD_RESET_MINUTES} minutes.</p>
    <p style="margin:0 0 20px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#232323;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:3px">Choose a new password</a></p>
    <p style="margin:0 0 8px;font-size:13px;color:#6b6b6b;line-height:1.5">The link works once. If you didn't ask for it, ignore this email: your password stays the same.</p>
    <p style="margin:0;font-size:12px;color:#8a8a8a;word-break:break-all">${escapeHtml(link)}</p>
  </div>
</body></html>`;

  return { to, subject, text: lines.join("\n\n"), html };
}
