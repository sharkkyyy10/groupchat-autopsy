// Edge entry point: static site + consent-room API.
// The server never receives names or messages. Members are identified only by
// SHA-256(roomSalt + displayName) computed in the browser; the salt lives in the
// invite link fragment, which browsers never send to the server.
// Proof of shared history: a room may carry a 128-value MinHash signature of the
// chat (salted with roomSalt in the browser). A member may consent only if the
// signature of *their own* export overlaps enough, so holding the invite link is
// not enough: you must actually have the chat. The signature is never returned.
const HEX64 = /^[0-9a-f]{64}$/;
const ROOM_ID = /^[A-Za-z0-9_-]{16}$/;
const ROOM_TTL_S = 7 * 24 * 3600;
const MAX_MEMBERS = 1500;
const MAX_BODY = 32 * 1024;
const MAX_ROOM_BODY = 1024 * 1024; // a new room also carries sketches
const ANSWERS_PER_IP_PER_DAY = 2000;
const MAX_WITNESSED = 256;
const WITNESS = /^[A-Za-z0-9_-]{3083}$/; // 2,312 bytes
const ROOMS_PER_IP_PER_DAY = 20;
const MINHASH_LEN = 128;
const MINHASH_MAX = 2147483647; // values are in [0, 2^31 - 1)

function validMinhash(v) {
  return Array.isArray(v) && v.length === MINHASH_LEN && v.every((x) => Number.isInteger(x) && x >= 0 && x < MINHASH_MAX);
}

function overlap(a, b) {
  let eq = 0;
  for (let i = 0; i < MINHASH_LEN; i++) if (a[i] === b[i]) eq++;
  return eq / MINHASH_LEN;
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
      "cross-origin-resource-policy": "same-origin",
      "referrer-policy": "no-referrer",
      "strict-transport-security": "max-age=31536000",
      "x-content-type-options": "nosniff",
    },
  });
const bad = (msg, status = 400) => json({ error: msg }, status);
const now = () => Math.floor(Date.now() / 1000);

async function sha256hex(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomId(bytes = 12) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Counts bytes while reading: a chunked request declares no length, and must not be buffered whole.
async function readJson(request, limit = MAX_BODY) {
  if (Number(request.headers.get("content-length") || "0") > limit || !request.body) return null;
  const decoder = new TextDecoder();
  const reader = request.body.getReader();
  let text = "";
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    const body = JSON.parse(text + decoder.decode());
    return body !== null && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

// Counts one request in a single statement, so parallel requests cannot slip past the limit together.
async function overLimit(db, request, what, limit) {
  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
  const day = Math.floor(now() / 86400);
  const row = await db
    .prepare(
      "INSERT INTO ip_hits (ip_hash, day, n) VALUES (?1, ?2, 1) ON CONFLICT(ip_hash, day) DO UPDATE SET n = n + 1 RETURNING n",
    )
    .bind(await sha256hex(`${ip}|${day}|${what}`), day)
    .first();
  return row.n > limit;
}

async function roomView(db, id) {
  const room = await db
    .prepare("SELECT id, threshold, member_count, expires_at, minhash FROM rooms WHERE id = ?1")
    .bind(id)
    .first();
  if (!room || room.expires_at < now()) return null;
  const { results } = await db
    .prepare("SELECT member_hash, choice FROM consents WHERE room_id = ?1 ORDER BY member_hash")
    .bind(id)
    .all();
  const optedIn = results.filter((r) => r.choice !== "out").length;
  return {
    id: room.id,
    memberCount: room.member_count,
    threshold: room.threshold,
    consents: results.map((r) => ({ memberHash: r.member_hash, choice: r.choice })),
    unlocked: optedIn >= room.threshold,
    expiresAt: room.expires_at,
    proofRequired: room.minhash !== null,
  };
}

async function api(request, env, url) {
  const db = env.DB;
  const path = url.pathname;
  const method = request.method;
  if (method !== "GET" && request.headers.get("sec-fetch-site") === "cross-site") return bad("forbidden", 403);

  if (path === "/api/health" && method === "GET") {
    const row = await db.prepare("SELECT 1 AS ok").first();
    return json({ db: row && row.ok === 1 ? "ok" : "down" });
  }

  if (path === "/api/rooms" && method === "POST") {
    const body = await readJson(request, MAX_ROOM_BODY);
    if (!body) return bad("invalid or oversized JSON");
    const members = body.members;
    if (!Array.isArray(members) || members.length < 2 || members.length > MAX_MEMBERS) return bad("members must be 2..1500 hashes");
    if (!members.every((m) => typeof m === "string" && HEX64.test(m))) return bad("members must be hex SHA-256");
    const unique = [...new Set(members)];
    if (unique.length !== members.length) return bad("duplicate member hashes");
    const minThreshold = Math.min(2, unique.length);
    const threshold = Number.isInteger(body.threshold) ? body.threshold : Math.ceil(unique.length * 0.6);
    if (threshold < minThreshold || threshold > unique.length) return bad("threshold out of range");
    let minhash = null;
    let minOverlap = null;
    if (body.minhash !== undefined) {
      if (!validMinhash(body.minhash)) return bad("minhash must be 128 integers in [0, 2^31-1)");
      minhash = JSON.stringify(body.minhash);
      minOverlap = body.minOverlap === undefined ? 0.5 : body.minOverlap;
      if (typeof minOverlap !== "number" || minOverlap < 0.3 || minOverlap > 0.9) return bad("minOverlap must be 0.3..0.9");
    }

    const { witnesses } = body;
    if (
      witnesses !== undefined &&
      !(
        Array.isArray(witnesses) &&
        witnesses.length === members.length &&
        witnesses.filter((w) => w !== null).length <= MAX_WITNESSED &&
        witnesses.every((w) => w === null || (typeof w === "string" && WITNESS.test(w)))
      )
    )
      return bad("witnesses must be one sketch or null per member, and at most 256 sketches");

    const day = Math.floor(now() / 86400);
    const expired = "SELECT id FROM rooms WHERE expires_at < ?1";
    const cutoff = now();
    await db.batch([
      db.prepare(`DELETE FROM consents WHERE room_id IN (${expired})`).bind(cutoff),
      db.prepare(`DELETE FROM members WHERE room_id IN (${expired})`).bind(cutoff),
      db.prepare(`DELETE FROM witnesses WHERE room_id IN (${expired})`).bind(cutoff),
      db.prepare("DELETE FROM rooms WHERE expires_at < ?1").bind(cutoff),
    ]);
    await db.prepare("DELETE FROM ip_hits WHERE day < ?1").bind(day).run();
    if (await overLimit(db, request, "rooms", ROOMS_PER_IP_PER_DAY)) return bad("daily room limit reached", 429);

    const id = randomId(12);
    const adminKey = randomId(24);
    const adminHash = await sha256hex(adminKey);
    const expires = now() + ROOM_TTL_S;
    const stmts = [
      db
        .prepare(
          "INSERT INTO rooms (id, admin_hash, threshold, member_count, expires_at, minhash, min_overlap) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        )
        .bind(id, adminHash, threshold, unique.length, expires, minhash, minOverlap),
      // One statement for all members: D1 limits the statements per request, not the rows.
      db
        .prepare("INSERT INTO members (room_id, member_hash) SELECT ?1, value FROM json_each(?2)")
        .bind(id, JSON.stringify(unique)),
    ];
    if (witnesses) {
      const rows = JSON.stringify(unique.map((m, i) => [m, witnesses[i]]).filter((row) => row[1] !== null));
      stmts.push(
        db
          .prepare(
            "INSERT INTO witnesses (room_id, member_hash, sketch) SELECT ?1, json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?2)",
          )
          .bind(id, rows),
      );
    }
    await db.batch(stmts);
    return json({ id, adminKey, threshold, expiresAt: expires, proofRequired: minhash !== null }, 201);
  }

  const w = path.match(/^\/api\/rooms\/([^/]+)\/witness\/([^/]+)$/);
  if (w && method === "GET") {
    if (!ROOM_ID.test(w[1]) || !HEX64.test(w[2])) return bad("bad room or member");
    const row = await db
      .prepare(
        "SELECT w.sketch FROM witnesses w JOIN rooms r ON r.id = w.room_id WHERE w.room_id = ?1 AND w.member_hash = ?2 AND r.expires_at >= ?3",
      )
      .bind(w[1], w[2], now())
      .first();
    return row ? json({ witness: row.sketch }) : bad("no sketch", 404);
  }

  const m = path.match(/^\/api\/rooms\/([^/]+)(\/consent)?$/);
  if (m) {
    const id = m[1];
    if (!ROOM_ID.test(id)) return bad("bad room id");

    if (!m[2] && method === "GET") {
      const view = await roomView(db, id);
      return view ? json(view) : bad("room not found or expired", 404);
    }

    if (m[2] && method === "POST") {
      const body = await readJson(request);
      if (!body) return bad("invalid or oversized JSON");
      if (await overLimit(db, request, "answers", ANSWERS_PER_IP_PER_DAY)) return bad("daily answer limit reached", 429);
      const { memberHash, choice } = body;
      if (typeof memberHash !== "string" || !HEX64.test(memberHash)) return bad("memberHash must be hex SHA-256");
      if (!["in", "out", "anon"].includes(choice)) return bad("choice must be in, out or anon");
      const room = await db.prepare("SELECT expires_at, minhash, min_overlap FROM rooms WHERE id = ?1").bind(id).first();
      if (!room || room.expires_at < now()) return bad("room not found or expired", 404);
      if (room.minhash !== null) {
        if (!validMinhash(body.minhash)) return bad("this room requires proof of shared history (minhash)", 422);
        if (overlap(JSON.parse(room.minhash), body.minhash) < room.min_overlap) {
          return bad("your chat export does not match this room", 403);
        }
      }
      const member = await db
        .prepare("SELECT 1 AS ok FROM members WHERE room_id = ?1 AND member_hash = ?2")
        .bind(id, memberHash)
        .first();
      if (!member) return bad("that name is not in this chat", 403);
      await db
        .prepare(
          "INSERT INTO consents (room_id, member_hash, choice) VALUES (?1, ?2, ?3) ON CONFLICT(room_id, member_hash) DO UPDATE SET choice = excluded.choice",
        )
        .bind(id, memberHash, choice)
        .run();
      return json(await roomView(db, id));
    }

    if (!m[2] && method === "DELETE") {
      const key = request.headers.get("x-admin-key") || "";
      const room = await db.prepare("SELECT admin_hash FROM rooms WHERE id = ?1").bind(id).first();
      if (!room) return bad("room not found", 404);
      if ((await sha256hex(key)) !== room.admin_hash) return bad("forbidden", 403);
      await db.batch([
        db.prepare("DELETE FROM consents WHERE room_id = ?1").bind(id),
        db.prepare("DELETE FROM members WHERE room_id = ?1").bind(id),
        db.prepare("DELETE FROM witnesses WHERE room_id = ?1").bind(id),
        db.prepare("DELETE FROM rooms WHERE id = ?1").bind(id),
      ]);
      return json({ deleted: true });
    }
  }
  return bad("not found", 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/healthz") {
      return new Response("ok", { headers: { "content-type": "text/plain", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
    }
    if (url.pathname.startsWith("/api/")) {
      try {
        return await api(request, env, url);
      } catch {
        return bad("internal error", 500);
      }
    }
    const res = await env.ASSETS.fetch(request);
    if (res.status === 404 && (request.headers.get("accept") || "").includes("text/html")) {
      return env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
    }
    return res;
  },
};
