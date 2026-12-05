import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/env.js";

export type Mail = { to: string; subject: string; text: string; html: string };

/** Emails "sent" while the tests run: nothing leaves the computer. */
export const testOutbox: Mail[] = [];

let transport: Transporter | null | undefined;

/** The SMTP connection from SMTP_HOST, SMTP_USER and SMTP_PASS, or null when they aren't all set. */
function smtp(): Transporter | null {
  if (transport === undefined) {
    const { SMTP_HOST: host, SMTP_PORT: port, SMTP_USER: user, SMTP_PASS: pass } = env;
    transport = host && user && pass ? nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } }) : null;
  }
  return transport;
}

/** Whether emails can go out. Without SMTP, development prints them in the server log instead. */
export function canSendMail(): boolean {
  return env.NODE_ENV !== "production" || smtp() !== null;
}

/**
 * Sends an email through SMTP. In tests it goes to `testOutbox`; in development without SMTP
 * it's printed in the server log, so links in it can still be opened. Throws if SMTP refuses it.
 */
export async function sendMail(mail: Mail): Promise<void> {
  if (env.NODE_ENV === "test") {
    testOutbox.push(mail);
    return;
  }

  const connection = smtp();
  if (!connection) {
    if (env.NODE_ENV === "production") throw new Error("SMTP isn't set up (SMTP_HOST, SMTP_USER, SMTP_PASS)");
    console.info(`[mail] SMTP isn't set up, so this email was only printed here:\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
    return;
  }

  await connection.sendMail({ from: env.MAIL_FROM ?? env.SMTP_USER, ...mail });
}
