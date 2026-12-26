// The account store of Don't Eat Me. Only the game server may use it: every request is signed (Ed25519) with a key that never leaves that server.
// It can do six things and nothing else. docs/DATABASE.md explains it.
import postgres from "npm:postgres@3.4.5";
const PUBLIC_KEY = "MCowBQYDK2VwAyEAZHmj4xGy0/AEhhq3lDFlLNFpgO9folkjdmK0FjxeC8I=";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 20 });
const raw = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const key = crypto.subtle.importKey("spki", raw(PUBLIC_KEY), { name: "Ed25519" }, false, ["verify"]);
const answer = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const isId = (n: unknown) => Number.isInteger(n) && (n as number) > 0;

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return answer({ error: "POST only" }, 405);
  const time = req.headers.get("x-time") || "", text = await req.text();
  if (text.length > 4_000_000 || !(Math.abs(Date.now() - Number(time)) < 90_000)) return answer({ error: "old request" }, 401);
  let good = false;
  try { good = await crypto.subtle.verify("Ed25519", await key, raw(req.headers.get("x-sign") || ""), new TextEncoder().encode(time + "." + text)); } catch { /* bad signature text */ }
  if (!good) return answer({ error: "not signed by the game" }, 401);
  try {
    const m = JSON.parse(text);
    if (m.op === "count") return answer({ n: (await sql`select count(*)::int as n from users`)[0].n });
    if (m.op === "byName") return answer({ user: (await sql`select * from users where username = ${String(m.name)}`)[0] || null });
    if (m.op === "get" && isId(m.id)) return answer({ user: (await sql`select * from users where id = ${m.id}`)[0] || null });
    if (m.op === "create") return answer({ user: (await sql`insert into users(username, pass, data) values(${String(m.name)}, ${String(m.pass)}, ${sql.json(m.data)}) on conflict (username) do nothing returning *`)[0] || null });
    if (m.op === "put" && isId(m.id)) return answer({ ok: (await sql`update users set data = ${sql.json(m.data)}, best = ${m.best | 0}, wins = ${m.wins | 0}, ver = ver + 1 where id = ${m.id} and ver = ${m.ver | 0}`).count === 1 });
    if (m.op === "top") return answer({ rows: await sql`select username, best, wins from users where best > 0 order by best desc, wins desc limit ${Math.max(1, Math.min(100, m.n | 0))}` });
    if (m.op === "import") {      // only once: into an empty table, all or nothing
      const n = await sql.begin(async (t) => {
        await t`lock table users in exclusive mode`;
        if ((await t`select 1 from users limit 1`).length) throw new Error("there are accounts already");
        for (const u of m.rows) await t`insert into users(id, username, pass, data, best, wins, created) values(${u.id}, ${u.username}, ${u.pass}, ${t.json(u.data)}, ${u.best}, ${u.wins}, ${u.created})`;
        await t`select setval(pg_get_serial_sequence('users','id'), greatest((select coalesce(max(id), 0) from users), 1))`;
        return (await t`select count(*)::int as n from users`)[0].n;
      });
      return answer({ n });
    }
    return answer({ error: "unknown" }, 400);
  } catch (e) { console.error(e); return answer({ error: "store error" }, 500); }
});
