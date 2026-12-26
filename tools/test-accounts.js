// Do accounts work? Register, save a run, buy, two clicks at once, wrong password, leaderboard. node tools/test-accounts.js http://localhost:3131   (never the live address: it makes test players)
const URL0 = process.argv[2] || 'http://localhost:3131', J = JSON.stringify; let bad = 0;
if (!/localhost|127\.0\.0\.1/.test(URL0)) { console.log('Only for a local server.'); process.exit(2); }
const ok = (c, t) => { console.log((c ? 'OK    ' : 'BAD   ') + t); if (!c) bad++; };
const go = async (path, body, tok) => { const r = await fetch(URL0 + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: body && J(body) }); return { s: r.status, ...(await r.json()) }; };
(async () => {
  const name = 'test_' + Date.now().toString(36).slice(-8), pw = 'x' + Math.random().toString(36).slice(2) + 'yy';
  const a = await go('/api/register', { username: name, password: pw }); ok(a.s === 200 && a.token, 'make an account');
  ok((await go('/api/register', { username: name.toUpperCase(), password: pw })).s === 409, 'the same name again is refused');
  ok((await go('/api/login', { username: name, password: pw + '1' })).s === 401, 'wrong password is refused');
  const t = (await go('/api/login', { username: name, password: pw })).token; ok(t, 'log in');
  const d = await go('/api/daily', {}, t); ok(d.s === 200 && d.profile.bank === d.reward, 'daily coins arrive');
  ok((await go('/api/daily', {}, t)).s === 400, 'daily coins only once');
  const r = await go('/api/run', { mode: 'endless', wave: 9, kills: 80, secs: 200, coins: 900, foods: [0] }, t); ok(r.s === 200 && r.gain > 0 && r.profile.best === 9, 'a run is saved');
  const [p1, p2] = await Promise.all([go('/api/perm', { key: 'mag' }, t), go('/api/perm', { key: 'mag' }, t)]), me = await go('/api/me', null, t);
  ok(p1.s === 200 && p2.s === 200 && me.profile.perm.mag === 2, 'two purchases at the same moment both count (' + me.profile.perm.mag + ')');
  ok(me.profile.bank === d.reward + r.gain - 90 - 144, 'the coins are exact (' + me.profile.bank + ')');
  ok((await go('/api/leaderboard')).rows.some(x => x.username === name && x.best === 9), 'on the leaderboard');
  console.log(bad ? bad + ' BAD' : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
