import { cookies, headers } from "next/headers";
import { resolveLang, LANG_COOKIE } from "./lang";

/** Language of the current request (server components only). */
export function getRequestLang() {
  return resolveLang({
    cookie: cookies().get(LANG_COOKIE)?.value,
    acceptLanguage: headers().get("accept-language"),
  });
}
