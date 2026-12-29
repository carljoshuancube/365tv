// Passes /api/... to the Neon back end with the visitor's IP address and rough place, which only Vercel knows.
export const config = { runtime: "edge", regions: ["fra1"] };
const TO = "https://br-rough-hill-bg0wghl0-tv365.compute.c-9.eu-central-1.aws.neon.tech/";
export default async function (req) {
  const url = new URL(req.url), path = (url.searchParams.get("path") || url.pathname.replace(/^\/api\//, "")).replace(/[^\w/-]/g, "");
  url.searchParams.delete("path");
  const h = new Headers();
  for (const k of ["content-type", "cookie", "user-agent", "x-vercel-ip-city", "x-vercel-ip-country"]) if (req.headers.get(k)) h.set(k, req.headers.get(k));
  h.set("x-real-ip", (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim());
  const post = req.method === "POST";
  const r = await fetch(TO + path + url.search, { method: post ? "POST" : "GET", headers: h, body: post ? await req.text() : undefined });
  const out = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store" }), c = r.headers.get("set-cookie");
  if (c) out.set("Set-Cookie", c);
  return new Response(await r.text(), { status: r.status, headers: out });
}
