import fs from "fs/promises";
import { route, requireUser, HttpError } from "../../../../lib/api/context";
import { resolveStoragePath } from "../../../../lib/uploads";
import { Upload, Membership } from "../../../../models";

/**
 * Serve an uploaded file only to members of the company that owns it.
 * Unknown files and files of other companies both answer 404.
 */
export const GET = route(async (req, { path: segments }) => {
  const user = await requireUser(req);
  const storageKey = (segments || []).join("/");
  const up = await Upload.findOne({ where: { storageKey } });
  if (!up) throw new HttpError(404, "not_found");
  const member = await Membership.findOne({ where: { userId: user.id, companyId: up.companyId } });
  if (!member) throw new HttpError(404, "not_found");
  const full = resolveStoragePath(storageKey);
  if (!full) throw new HttpError(404, "not_found");
  let data;
  try { data = await fs.readFile(full); } catch { throw new HttpError(404, "not_found"); }
  const name = (up.originalName || storageKey.split("/").pop()).replace(/"/g, "");
  return new Response(data, {
    headers: {
      "Content-Type": up.mime === "application/octet-stream" ? "application/octet-stream" : up.mime,
      "Content-Disposition": `${up.mime === "application/xml" ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
});

export const dynamic = "force-dynamic";
