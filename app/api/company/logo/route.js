import { route, json, requireCompany, rateLimit, HttpError } from "../../../../lib/api/context";
import { normalizeUpload, storeFile, MAX_UPLOAD_BYTES } from "../../../../lib/uploads";
import { Upload } from "../../../../models";
import { appendAudit } from "../../../../lib/audit";

export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "manage");
  rateLimit(`upload:${user.id}`, 30);
  if (Number(req.headers.get("content-length") || 0) > MAX_UPLOAD_BYTES + 64 * 1024) throw new HttpError(413, "file_too_large");
  const form = await req.formData();
  const file = form.get("file");
  if (!file || typeof file === "string") throw new HttpError(400, "file_missing");
  const { buffer, mime, ext } = await normalizeUpload(Buffer.from(await file.arrayBuffer()), "logo");
  const { storageKey, sha256 } = await storeFile(company.id, "logo", buffer, ext);
  const up = await Upload.create({ companyId: company.id, storageKey, kind: "logo", mime, size: buffer.length, sha256, originalName: String(file.name || "").slice(0, 200), createdBy: user.id });
  await company.update({ logoUploadId: up.id });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "company", entityId: company.id, action: "logo", changes: { uploadId: up.id, sha256 } });
  return json({ id: up.id, url: `/api/uploads/${storageKey}` }, 201);
});

export const dynamic = "force-dynamic";
