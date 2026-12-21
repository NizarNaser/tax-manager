import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { HttpError } from "./api/errors";

// UPLOADS_DIR must be an absolute path outside the build output in production:
// Next's standalone server chdirs into .next/standalone, which `next build` wipes.
export const UPLOAD_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "uploads");

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Detect the real file type from its first bytes. Never trust the client's MIME type. */
export function sniffType(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 5 && buf.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  const head = buf.subarray(0, 2048).toString("utf8").replace(/^\uFEFF/, "").trimStart();
  if (head.startsWith("<")) {
    if (/<svg[\s>]/i.test(head)) return "image/svg+xml";
    return "application/xml";
  }
  return null;
}

/** Validate an e-invoice XML (XRechnung UBL / ZUGFeRD-Factur-X CII). Rejects DTDs/entities (XXE). */
export function isSafeEInvoiceXml(buf) {
  const text = buf.toString("utf8");
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) return false;
  return /<(\w+:)?Invoice[\s>]|<(\w+:)?CreditNote[\s>]|<(\w+:)?CrossIndustryInvoice[\s>]/.test(text);
}

function isSafePdf(buf) {
  const text = buf.toString("latin1");
  return !/\/JavaScript|\/JS\s*[(<]|\/Launch|\/EmbeddedFile|\/RichMedia/.test(text);
}

const ALLOWED = {
  receipt: ["image/jpeg", "image/png", "application/pdf", "application/xml"],
  logo: ["image/jpeg", "image/png"],
};
const EXT = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf", "application/xml": "xml" };

/**
 * Validate and normalize an uploaded file. Images are re-encoded with sharp,
 * which drops metadata (EXIF/GPS) and any appended payload.
 * Returns { buffer, mime, ext }.
 */
export async function normalizeUpload(buf, kind = "receipt") {
  if (!buf || !buf.length) throw new HttpError(400, "file_empty");
  if (buf.length > MAX_UPLOAD_BYTES) throw new HttpError(413, "file_too_large");
  const mime = sniffType(buf);
  if (!mime || !(ALLOWED[kind] || []).includes(mime)) throw new HttpError(415, "file_type_not_allowed");

  if (mime === "application/pdf") {
    if (!isSafePdf(buf)) throw new HttpError(415, "pdf_active_content");
    return { buffer: buf, mime, ext: "pdf" };
  }
  if (mime === "application/xml") {
    if (!isSafeEInvoiceXml(buf)) throw new HttpError(415, "xml_not_einvoice");
    return { buffer: buf, mime, ext: "xml" };
  }

  const sharp = (await import("sharp")).default;
  let pipeline;
  try {
    pipeline = sharp(buf, { limitInputPixels: 50_000_000, failOn: "error" })
      .rotate()
      .resize({ width: kind === "logo" ? 1000 : 4000, height: kind === "logo" ? 1000 : 4000, fit: "inside", withoutEnlargement: true });
    const out = mime === "image/png"
      ? await pipeline.png({ compressionLevel: 9 }).toBuffer()
      : await pipeline.jpeg({ quality: 85, mozjpeg: true }).toBuffer();
    return { buffer: out, mime, ext: EXT[mime] };
  } catch {
    throw new HttpError(415, "image_corrupt");
  }
}

export async function storeFile(companyId, kind, buffer, ext) {
  const storageKey = `${companyId}/${kind}/${crypto.randomUUID()}.${ext}`;
  const full = path.join(UPLOAD_ROOT, storageKey);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, buffer, { flag: "wx" });
  return { storageKey, sha256: crypto.createHash("sha256").update(buffer).digest("hex") };
}

/** Storage keys of the current version: <companyId>/<kind>/<uuid>.<ext>. Anything else is not served. */
export function isCurrentStorageKey(key) {
  return /^\d+\/(receipt|logo|einvoice)\/[0-9a-f-]{36}\.(png|jpg|pdf|xml)$/.test(String(key || ""));
}

export function resolveStoragePath(storageKey) {
  const resolved = path.resolve(UPLOAD_ROOT, storageKey);
  if (!resolved.startsWith(UPLOAD_ROOT + path.sep)) return null;
  return resolved;
}

/** Extract key data from a received e-invoice (UBL or CII) to prefill an expense. Best effort. */
export function parseEInvoice(xmlText) {
  const pick = (...patterns) => {
    for (const p of patterns) {
      const m = p.exec(xmlText);
      if (m) return m[1].trim();
    }
    return null;
  };
  return {
    number: pick(/<cbc:ID>([^<]+)<\/cbc:ID>/, /<ram:ID>([^<]+)<\/ram:ID>/),
    issueDate: pick(/<cbc:IssueDate>([^<]+)<\/cbc:IssueDate>/, /<udt:DateTimeString[^>]*>(\d{8})<\/udt:DateTimeString>/),
    seller: pick(
      /<cac:AccountingSupplierParty>[\s\S]*?<cbc:RegistrationName>([^<]+)<\/cbc:RegistrationName>/,
      /<ram:SellerTradeParty>[\s\S]*?<ram:Name>([^<]+)<\/ram:Name>/
    ),
    currency: pick(/<cbc:DocumentCurrencyCode>([^<]+)</, /<ram:InvoiceCurrencyCode>([^<]+)</),
    net: pick(/<cbc:TaxExclusiveAmount[^>]*>([^<]+)</, /<ram:TaxBasisTotalAmount[^>]*>([^<]+)</),
    vat: pick(/<cac:TaxTotal>\s*<cbc:TaxAmount[^>]*>([^<]+)</, /<ram:TaxTotalAmount[^>]*>([^<]+)</),
    gross: pick(/<cbc:TaxInclusiveAmount[^>]*>([^<]+)</, /<ram:GrandTotalAmount[^>]*>([^<]+)</),
  };
}
