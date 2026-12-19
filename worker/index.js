/**
 * drpet-entry 접수 확인용 Cloudflare Worker (배포 전 코드만 준비됨)
 *
 * 역할
 *  - entry.drpet.kr 페이지가 보낸 접수 1건(JSON)을 받아 구글 폼 formResponse로 서버에서 대신 POST 한다.
 *  - 브라우저에서는 읽을 수 없던 구글의 실제 HTTP 결과를 { ok, status } JSON으로 돌려준다.
 *  - CORS: 허용된 출처(기본 entry.drpet.kr, GitHub Pages 주소)만 응답을 읽을 수 있다.
 *
 *  request  POST /submit   Content-Type: application/json
 *           { "key": "<고유 키>", "fields": { "entry.700407072": "...", ... } }
 *           (application/x-www-form-urlencoded 본문도 그대로 받아준다)
 *  response 200 { "ok": true,  "status": 200, "key": "..." }
 *           502 { "ok": false, "status": 500, "key": "..." }  ← 구글 쪽이 실패 응답
 *           400 { "ok": false, "error": "invalid_fields" }
 *           403 { "ok": false, "error": "origin_not_allowed" }
 *
 *  구글 폼의 항목 ID(ENTRY)는 index.html의 ENTRY와 같아야 한다.
 */

const FORM_ACTION = "https://docs.google.com/forms/d/e/1FAIpQLSfcpjVC9JLVlcGbkJJ07O_6m5JmsXymM8pz03hn1fYKb2vMOQ/formResponse";

const ENTRY = {
  owner:  "entry.700407072",  // 소개자(파트너) 성함 (필수)
  org:    "entry.1943355691", // 제출자 소속 (필수)
  from:   "entry.275952956",  // 링크를 보내주신 분 성함 (선택)
  role:   "entry.1640316125", // 제출자 직함 (선택)
  phone:  "entry.249911803",  // 제출자 휴대전화 (선택)
  people: "entry.269342772"   // 소개해 주실 분들 한 줄 (필수)
};

const REQUIRED_IDS = [ENTRY.owner, ENTRY.org, ENTRY.people];
const FIELD_IDS = Object.values(ENTRY);
const FIELD_MAX = { [ENTRY.owner]: 120, [ENTRY.org]: 200, [ENTRY.from]: 120, [ENTRY.role]: 40, [ENTRY.phone]: 40, [ENTRY.people]: 1000 };
const DEFAULT_ALLOWED_ORIGINS = [
  "https://entry.drpet.kr",
  "https://suppoess77-prog.github.io"
];
const MAX_BODY_CHARS = 32 * 1024;

function allowedOrigins(env) {
  const raw = env && env.ALLOWED_ORIGINS;
  if (!raw) return DEFAULT_ALLOWED_ORIGINS;
  return String(raw).split(",").map((s) => s.trim()).filter(Boolean);
}

function corsHeaders(origin, allowed) {
  const h = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
  if (allowed && origin) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }, headers || {})
  });
}

async function readPayload(request) {
  const ct = (request.headers.get("Content-Type") || "").toLowerCase();
  let text;
  try { text = await request.text(); } catch (e) { return { error: "invalid_body" }; }
  if (text.length > MAX_BODY_CHARS) return { error: "body_too_large" };

  if (ct.includes("application/json")) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return { error: "invalid_json" }; }
    if (!data || typeof data !== "object") return { error: "invalid_json" };
    const key = typeof data.key === "string" ? data.key.slice(0, 128) : "";
    return { key, fields: data.fields };
  }
  if (ct.includes("application/x-www-form-urlencoded")) {
    const p = new URLSearchParams(text);
    const fields = {};
    p.forEach((v, k) => { fields[k] = v; });
    return { key: (p.get("key") || "").slice(0, 128), fields };
  }
  return { error: "unsupported_content_type" };
}

function cleanFields(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {};
  for (const id of FIELD_IDS) {
    const v = raw[id];
    if (v === undefined || v === null) continue;
    if (typeof v !== "string") return null;
    if (v.length > (FIELD_MAX[id] || 500)) return null;
    out[id] = v;
  }
  for (const id of REQUIRED_IDS) {
    if (!out[id] || !out[id].trim()) return null;
  }
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowed = allowedOrigins(env).includes(origin);
    const cors = corsHeaders(origin, allowed);

    if (request.method === "OPTIONS") {
      if (!allowed) return json({ ok: false, error: "origin_not_allowed" }, 403, { Vary: "Origin" });
      return new Response(null, { status: 204, headers: cors });
    }
    if (url.pathname !== "/submit") return json({ ok: false, error: "not_found" }, 404, cors);
    if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405, cors);
    if (!allowed) return json({ ok: false, error: "origin_not_allowed" }, 403, cors);

    const payload = await readPayload(request);
    if (payload.error) return json({ ok: false, error: payload.error }, 400, cors);
    const fields = cleanFields(payload.fields);
    if (!fields) return json({ ok: false, error: "invalid_fields" }, 400, cors);

    const form = new URLSearchParams();
    for (const id of FIELD_IDS) {
      if (fields[id] !== undefined) form.set(id, fields[id]);
    }

    try {
      const upstream = await fetch(FORM_ACTION, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: form.toString(),
        redirect: "manual"
      });
      /* 구글 폼은 정상 기록 시 200(또는 302/303)을 돌려준다. 4xx·5xx면 실패 */
      const ok = upstream.status >= 200 && upstream.status < 400;
      return json({ ok, status: upstream.status, key: payload.key }, ok ? 200 : 502, cors);
    } catch (e) {
      return json({ ok: false, status: 0, error: "upstream_fetch_failed", key: payload.key }, 502, cors);
    }
  }
};
