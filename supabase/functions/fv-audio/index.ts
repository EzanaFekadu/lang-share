// Moves audio in and out of the private "fv-audio" bucket. Every action is checked against the family code.
const BASE = Deno.env.get("SUPABASE_URL");
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const AUTH = { apikey: KEY, Authorization: `Bearer ${KEY}` };
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

async function call(path, init) {
  const r = await fetch(BASE + path, init);
  const text = await r.text();
  if (!r.ok) {
    let message = text;
    try { message = JSON.parse(text).message || text; } catch { /* not JSON */ }
    throw fail(message, r.status);
  }
  return text ? JSON.parse(text) : null;
}
const rpc = (name, args) =>
  call(`/rest/v1/rpc/${name}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json" }, body: JSON.stringify(args) });
const remove = (prefixes) =>
  call(`/storage/v1/object/fv-audio`, { method: "DELETE", headers: { ...AUTH, "Content-Type": "application/json" }, body: JSON.stringify({ prefixes }) });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply({ message: "POST only" }, 405);
  try {
    if (Number(req.headers.get("content-length") || 0) > 1500000) throw fail("recording too large", 413);
    const a = await req.json();
    if (typeof a.code !== "string") throw fail("unknown family code");
    const p_code = a.code, p_id = String(a.id || "");

    if (a.action === "upload") {
      const m = /^data:((?:audio|video)\/[\w.+-]+|application\/ogg)(?:;[^,;]*)*;base64,([A-Za-z0-9+/=]+)$/.exec(String(a.audio));
      if (!m || m[2].length > 1400000) throw fail("not an audio file, or too large");
      const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
      const path = await rpc("fv_reserve", { p_code, p_id, p_card: String(a.card), p_who: String(a.who), p_size: bytes.length });
      if (path) {
        await call(`/storage/v1/object/fv-audio/${path}`, { method: "POST", headers: { ...AUTH, "Content-Type": m[1], "x-upsert": "true" }, body: bytes });
        await rpc("fv_confirm", { p_code, p_id });
      }
      return reply({ ok: true });
    }
    if (a.action === "url") {
      const path = await rpc("fv_path", { p_code, p_id });
      if (!path) throw fail("recording not found", 404);
      const s = await call(`/storage/v1/object/sign/fv-audio/${path}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 60 }) });
      return reply({ url: `${BASE}/storage/v1${s.signedURL}` });
    }
    if (a.action === "delete") {
      const path = await rpc("fv_delete_recording", { p_code, p_id });
      if (path) await remove([path]);
      return reply({ ok: true });
    }
    if (a.action === "delete_family") {
      const args = { p_code, p_owner: String(a.owner) };
      const paths = await rpc("fv_family_paths", args);
      for (let i = 0; i < paths.length; i += 100) await remove(paths.slice(i, i + 100));
      await rpc("fv_delete_family", args);
      return reply({ ok: true });
    }
    throw fail("unknown action");
  } catch (e) {
    return reply({ message: e.message }, e.status || 500);
  }
});
