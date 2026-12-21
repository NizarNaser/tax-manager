import { route, json, requireCompany, rateLimit, HttpError } from "../../../lib/api/context";
import { normalizeUpload, storeFile, parseEInvoice, MAX_UPLOAD_BYTES } from "../../../lib/uploads";
import { Upload } from "../../../models";
import { appendAudit } from "../../../lib/audit";

/** Upload a receipt (JPEG/PNG/PDF or e-invoice XML). Optional for bookings. */
export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "write");
  rateLimit(`upload:${user.id}`, 30);
  if (Number(req.headers.get("content-length") || 0) > MAX_UPLOAD_BYTES + 64 * 1024) throw new HttpError(413, "file_too_large");
  let form;
  try { form = await req.formData(); } catch { throw new HttpError(400, "multipart_required"); }
  const file = form.get("file");
  if (!file || typeof file === "string") throw new HttpError(400, "file_missing");
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "file_too_large");
  const raw = Buffer.from(await file.arrayBuffer());
  const { buffer, mime, ext } = await normalizeUpload(raw, "receipt");
  const kind = mime === "application/xml" ? "einvoice" : "receipt";
  const { storageKey, sha256 } = await storeFile(company.id, kind, buffer, ext);
  const up = await Upload.create({
    companyId: company.id, storageKey, kind, mime, size: buffer.length, sha256,
    originalName: String(file.name || "").replace(/[^\w.\- ]/g, "_").slice(0, 200), createdBy: user.id,
  });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "upload", entityId: up.id, action: "create", changes: { mime, size: buffer.length, sha256 } });
  return json({
    id: up.id, url: `/api/uploads/${storageKey}`, mime,
    einvoice: kind === "einvoice" ? parseEInvoice(buffer.toString("utf8")) : null,
  }, 201);
});

export const dynamic = "force-dynamic";
