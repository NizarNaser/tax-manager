import { z } from "zod";
import { route, json, requireUser, readJson, HttpError } from "../../../../lib/api/context";
import { Membership } from "../../../../models";

export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { companyId } = z.object({ companyId: z.coerce.number().int().positive() }).parse(await readJson(req));
  const m = await Membership.findOne({ where: { userId: user.id, companyId } });
  if (!m) throw new HttpError(404, "not_found");
  await user.update({ lastCompanyId: companyId });
  return json({ ok: true, companyId }, 200, {
    "Set-Cookie": `tm_company=${companyId}; Path=/; SameSite=Lax; Max-Age=31536000; HttpOnly; Secure`,
  });
});

export const dynamic = "force-dynamic";
