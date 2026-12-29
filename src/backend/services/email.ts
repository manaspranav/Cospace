import "@/backend/security/server-only";
import { getEmailConfig, isProduction } from "@/backend/config/env";

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  kind: "verification" | "password-reset";
};

export type EmailSink = (email: OutgoingEmail) => Promise<void> | void;

let testSink: EmailSink | null = null;

// Strictly for automated tests running under NODE_ENV === "test".
export function setTestEmailSink(sink: EmailSink | null): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setTestEmailSink may only be used in test environments.");
  }
  testSink = sink;
}

export class EmailDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailDeliveryError";
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderBrandedEmail(options: {
  heading: string;
  greeting: string;
  body: string;
  ctaLabel: string;
  actionUrl: string;
  footer: string;
}): string {
  const safeUrl = escapeHtml(options.actionUrl);
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#F5F0FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#292333;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E8E0EF;border-radius:18px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px;background:linear-gradient(135deg,#492F5B 0%,#6D4B83 100%);color:#FFFFFF;">
          <strong style="font-size:18px;letter-spacing:-0.02em;">CoSpace</strong>
          <span style="display:block;margin-top:2px;font-size:12px;opacity:0.8;">Ideas Meet Here.</span>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:20px;color:#292333;">${escapeHtml(options.heading)}</h1>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#492F5B;">${escapeHtml(options.greeting)}</p>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#756B80;">${escapeHtml(options.body)}</p>
          <p style="margin:0 0 24px;">
            <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#6D4B83;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">${escapeHtml(options.ctaLabel)}</a>
          </p>
          <p style="margin:0 0 16px;font-size:12px;line-height:1.5;color:#756B80;word-break:break-all;">
            If the button does not work, open this link in your browser:<br />
            <a href="${safeUrl}" style="color:#6D4B83;">${safeUrl}</a>
          </p>
          <hr style="border:none;border-top:1px solid #E8E0EF;margin:20px 0;" />
          <p style="margin:0;font-size:12px;line-height:1.5;color:#756B80;">${escapeHtml(options.footer)}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

// Sends transactional email via Resend's HTTPS API (no extra npm dependency).
// Never logs tokens, URLs, or API keys. Fails closed in production when unset.
export async function sendEmail(email: OutgoingEmail): Promise<void> {
  if (process.env.NODE_ENV === "test" && testSink) {
    await testSink(email);
    return;
  }

  const config = getEmailConfig();
  if (!config) {
    console.error(
      `[email] Cannot send ${email.kind} email: RESEND_API_KEY and EMAIL_FROM are not configured.`
    );
    if (isProduction()) {
      throw new EmailDeliveryError("Email delivery is not configured.");
    }
    return;
  }

  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
    });
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    console.error(
      isTimeout
        ? `[email] Resend ${email.kind} email timed out after 10s.`
        : `[email] Resend ${email.kind} email request failed due to a network error.`
    );
    throw new EmailDeliveryError("Could not send email right now.");
  }

  if (!res.ok) {
    // Log status only; never echo request payload, tokens, or recipient secrets.
    console.error(`[email] Resend rejected ${email.kind} email with HTTP ${res.status}.`);
    throw new EmailDeliveryError("Could not send email right now.");
  }
}

export async function sendVerificationEmailMessage(
  to: string,
  name: string,
  url: string
): Promise<void> {
  const firstName = name.trim().split(/\s+/)[0] || "there";
  await sendEmail({
    kind: "verification",
    to,
    subject: "Verify your CoSpace email address",
    html: renderBrandedEmail({
      heading: "Confirm your email address",
      greeting: `Hi ${firstName},`,
      body: "Thanks for joining CoSpace. Verify your email address to activate your account and start collaborating. This link expires in 1 hour.",
      ctaLabel: "Verify email",
      actionUrl: url,
      footer: "If you did not create a CoSpace account, you can safely ignore this email.",
    }),
    text: `Hi ${firstName},\n\nConfirm your CoSpace email address (link expires in 1 hour):\n${url}\n\nIf you did not create a CoSpace account, ignore this email.`,
  });
}

export async function sendPasswordResetEmailMessage(
  to: string,
  name: string,
  url: string
): Promise<void> {
  const firstName = name.trim().split(/\s+/)[0] || "there";
  await sendEmail({
    kind: "password-reset",
    to,
    subject: "Reset your CoSpace password",
    html: renderBrandedEmail({
      heading: "Reset your password",
      greeting: `Hi ${firstName},`,
      body: "We received a request to reset your CoSpace password. Choose a new password using the link below. This link can only be used once and expires in 1 hour.",
      ctaLabel: "Reset password",
      actionUrl: url,
      footer: "If you did not request a password reset, you can safely ignore this email. Your existing password remains unchanged.",
    }),
    text: `Hi ${firstName},\n\nReset your CoSpace password (single-use link, expires in 1 hour):\n${url}\n\nIf you did not request this, ignore this email.`,
  });
}
