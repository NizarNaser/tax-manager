import { z } from "zod";
import { route, json, assertSameOrigin, rateLimit, readJson } from "../../../lib/api/context";
import { plainText, optionalText, longText } from "../../../lib/validation";
import dbConnect from "../../../lib/db";
import { Op } from "sequelize";
import { ContactMessage } from "../../../models";
import { sendMail } from "../../../lib/mailer";

const schema = z.object({
  name: plainText(100, { min: 2 }),
  email: z.string().trim().max(200).email("invalid_email"),
  subject: optionalText(150),
  message: longText(5000).refine((s) => s && s.length >= 10, "message_too_short"),
  consent: z.literal(true, { message: "consent_required" }),
  language: z.string().max(5).optional(),
  website: z.string().optional(), // honeypot: real users leave it empty
});

function clientIp(req) {
  return req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
}

// Public endpoint (no login). Protected by same-origin check, rate limit and honeypot.
export const POST = route(async (req) => {
  assertSameOrigin(req);
  rateLimit(`contact:${clientIp(req)}`, 5, 3600_000);
  const body = await readJson(req);
  if (body && typeof body.website === "string" && body.website.trim() !== "") {
    return json({ ok: true }); // silently drop bots
  }
  const data = schema.parse(body);
  await dbConnect();
  const msg = await ContactMessage.create({
    name: data.name, email: data.email.toLowerCase(), subject: data.subject || null,
    message: data.message, language: data.language || null,
  });
  const sent = await sendMail({
    to: process.env.CONTACT_TO || process.env.OPERATOR_EMAIL,
    replyTo: data.email,
    subject: `[TaxManager Kontakt] ${data.subject || data.name}`,
    text: `Neue Nachricht über das Kontaktformular (#${msg.id})\n\nName: ${data.name}\nE-Mail: ${data.email}\nBetreff: ${data.subject || "-"}\n\n${data.message}\n`,
  });
  if (sent) await msg.update({ emailed: true });
  // retention: contact messages are kept for 12 months (see privacy policy)
  await ContactMessage.destroy({ where: { createdAt: { [Op.lt]: new Date(Date.now() - 365 * 864e5) } } });
  return json({ ok: true }, 201);
});

export const dynamic = "force-dynamic";
