// Automatic sharpness: four pretend phones (numbers only), then a real run drawn by the processor alone (a very slow "graphics chip"). Run: node tools/test-gfx.js   (about 45 s)
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), wait = ms => new Promise(r => setTimeout(r, ms)), PORT = 3818, DBG = 9364, bad = [];
const must = (n, ok, more = '') => { console.log((ok ? '  OK      ' : '  BROKEN  ') + n + '   ' + more); if (!ok) bad.push(n); };
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dem-gfx-')), env = { ...process.env, PORT }; delete env.DATABASE_URL; const srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env, stdio: 'ignore' });
  const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--mute-audio', '--no-first-run', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--remote-debugging-port=${DBG}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  const stop = setTimeout(() => { console.log('GFX: took too long'); srv.kill(); ch.kill(); process.exit(1); }, 100000);
  try {
    let pg; for (let i = 0; i < 50 && !pg; i++) try { pg = await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: 'PUT' })).json(); } catch { await wait(200); }
    const s = new WebSocket(pg.webSocketDebuggerUrl); await new Promise(r => s.onopen = r); let n = 0; const asks = new Map(); s.onmessage = e => { const m = JSON.parse(e.data); asks.get(m.id)?.(m.result || {}); };
    const c = (method, params = {}) => new Promise(r => { asks.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); }), js = async x => { const r = await c('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result?.value; };
    await c('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true }); await c('Page.navigate', { url: `http://localhost:${PORT}/` });
    for (let i = 0; i < 100 && !(await js("!!window.__dem&&__dem.mode==='title'").catch(() => 0)); i++) await wait(250);
    await js("(()=>{const D=__dem;for(const k of['login','title','loading'])document.getElementById(k).hidden=true;D.slots[0]={dev:{id:'t',type:'touch',idx:1,prev:{},lc:[]},fi:0,ready:true,who:'main'};D.setType('endless');D.startGame()})();0"); await wait(1500);
    // ms = how long one picture takes at this sharpness; s = seconds to play
    const sim = (ms, sec, from = 0) => js(`(()=>{const D=__dem,A=D.AG,z={lv:${from},n:0,t:0,c:0,sum:0,skip:2,stop:0,fast:0,from:0,was:0,up:0,top:0};Object.assign(A,z);let T=0,ch=0,l=A.lv;while(T<${sec}*1000){const k=A.k[A.lv],sh=A.lv<2;const m=(${ms})(k*k,sh,T);T+=m;D.autoGfx(m);if(A.lv!==l){ch++;l=A.lv}}return JSON.stringify({lv:A.lv,ch,fps:Math.round(A.fps)})})()`).then(JSON.parse);
    let r = await sim('(a,sh)=>6+34*a+(sh?8:0)', 60); must('slow graphics: less sharp, then quick', r.lv >= 1 && r.fps >= 40, JSON.stringify(r));
    r = await sim('(a,sh)=>10+90*a+(sh?15:0)', 60); must('very slow graphics: goes down far', r.lv === 3, JSON.stringify(r));
    r = await sim('()=>40', 55); must('slow processor: less sharp does not help, stays sharp', r.lv === 0, JSON.stringify(r));
    r = await sim('(a,sh,T)=>T>5000&&T<6500?90:16.7', 60); must('one short hiccup changes nothing', r.lv === 0 && r.ch === 0, JSON.stringify(r));
    r = await sim('()=>16.7', 200, 2); must('fast phone that starts low gets sharp again', r.lv === 0, JSON.stringify(r));
    r = await sim('(a)=>6+30*a', 400, 1); must('no endless up and down', r.ch <= 3, JSON.stringify(r));
    // for real
    await js("Object.assign(__dem.AG,{lv:0,n:0,t:0,c:0,sum:0,skip:1,stop:0,fast:0,from:0,was:0,up:0,top:0});__dem.applyGfx();0"); const t0 = Date.now(), log = []; while (Date.now() - t0 < 24000) { await wait(2000); await js("for(const p of __dem.players())p.hp=p.maxHp;0"); log.push(await js("[__dem.AG.lv,Math.round(__dem.AG.fps),document.getElementById('c').width].join('/')")); }
    const [lv, fps, w] = log.at(-1).split('/').map(Number), f0 = +log.find(q => +q.split('/')[1] > 0).split('/')[1]; must('drawn by the processor: it went down and got quicker', lv > 0 && fps > f0 && w < 1688, `${f0} -> ${fps} pictures a second, ${log.join(' ')}`);
  } catch (e) { must('the test itself', false, e.message.slice(0, 200)); }
  clearTimeout(stop); srv.kill(); ch.kill(); await wait(600); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} console.log(bad.length ? 'GFX BROKEN' : 'GFX OK'); process.exit(bad.length ? 1 : 0);
})();
