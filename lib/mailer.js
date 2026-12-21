// Minimal mail sending via SMTP (nodemailer). If SMTP is not configured,
// sendMail() returns false and callers keep the data in the database only.
import nodemailer from "nodemailer";

let transport = null;

export function mailConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 465),
      secure: String(process.env.SMTP_SECURE ?? "true") !== "false",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    });
  }
  return transport;
}

/** Sends a plain-text mail. Never throws: returns true on success. */
export async function sendMail({ to, subject, text, replyTo }) {
  if (!mailConfigured() || !to) return false;
  try {
    await getTransport().sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      replyTo,
      subject: subject.replace(/[\r\n]+/g, " ").slice(0, 200),
      text,
    });
    return true;
  } catch (err) {
    console.error("sendMail failed:", err.message);
    return false;
  }
}
