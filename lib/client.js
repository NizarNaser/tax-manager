// Browser-side API helper. Same-origin fetch: the browser sends the Origin
// header on mutating requests, which the server checks (CSRF protection).
export async function api(path, { method = "GET", body, form } = {}) {
  const opts = { method, headers: {}, credentials: "same-origin" };
  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  if (form) opts.body = form;
  const res = await fetch(path, opts);
  const type = res.headers.get("content-type") || "";
  const data = type.includes("json") ? await res.json().catch(() => null) : await res.text();
  if (!res.ok) {
    const err = new Error(data?.error || `http_${res.status}`);
    err.code = data?.error || `http_${res.status}`;
    err.details = data?.details;
    err.status = res.status;
    throw err;
  }
  return data;
}
