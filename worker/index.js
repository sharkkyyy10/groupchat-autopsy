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
const MAX_MEMBERS = 256;
const MAX_BODY = 32 * 1024;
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
    headers: { "content-type": "application/json", "cache-control": "no-store" },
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

async function readJson(request) {
  const len = Number(request.headers.get("content-length") || "0");
  if (len > MAX_BODY) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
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

  if (path === "/api/health" && method === "GET") {
    const row = await db.prepare("SELECT 1 AS ok").first();
    return json({ db: row && row.ok === 1 ? "ok" : "down" });
  }

  if (path === "/api/rooms" && method === "POST") {
    const body = await readJson(request);
    if (!body) return bad("invalid or oversized JSON");
    const members = body.members;
    if (!Array.isArray(members) || members.length < 2 || members.length > MAX_MEMBERS) return bad("members must be 2..256 hashes");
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

    const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
    const day = Math.floor(now() / 86400);
    const ipHash = await sha256hex(`${ip}|${day}|rooms`);
    const expired = "SELECT id FROM rooms WHERE expires_at < ?1";
    const cutoff = now();
    await db.batch([
      db.prepare(`DELETE FROM consents WHERE room_id IN (${expired})`).bind(cutoff),
      db.prepare(`DELETE FROM members WHERE room_id IN (${expired})`).bind(cutoff),
      db.prepare("DELETE FROM rooms WHERE expires_at < ?1").bind(cutoff),
    ]);
    await db.prepare("DELETE FROM ip_hits WHERE day < ?1").bind(day).run();
    const hits = await db.prepare("SELECT n FROM ip_hits WHERE ip_hash = ?1 AND day = ?2").bind(ipHash, day).first();
    if (hits && hits.n >= ROOMS_PER_IP_PER_DAY) return bad("daily room limit reached", 429);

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
      ...unique.map((m) => db.prepare("INSERT INTO members (room_id, member_hash) VALUES (?1, ?2)").bind(id, m)),
      db
        .prepare(
          "INSERT INTO ip_hits (ip_hash, day, n) VALUES (?1, ?2, 1) ON CONFLICT(ip_hash, day) DO UPDATE SET n = n + 1",
        )
        .bind(ipHash, day),
    ];
    await db.batch(stmts);
    return json({ id, adminKey, threshold, expiresAt: expires, proofRequired: minhash !== null }, 201);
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
      return new Response("ok", { headers: { "content-type": "text/plain", "cache-control": "no-store" } });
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
