// THE BAG: chapter 2 to 5 from the menu starts with upgrades, chapter 1 and "Next chapter" do not. node tools/test-bag.js OUT [phone|ar|-] [players]
// node tools/test-pop.js <folder for pictures> [phone|tall|ar] [players 1-4]
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), wait = ms => new Promise(r => setTimeout(r, ms));
const out = process.argv[2], how = (process.argv[3] || '').replace('-', ''), N = +process.argv[4] || 1, PORT = 3790 + N + how.length * 5, DBG = PORT + 6100;
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dem-po-')), errs = [], bad = [], srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, DATABASE_URL: '', NEON_URL: '' }, stdio: 'ignore' });
  const ch = spawn(chrome, ['--headless=new', '--enable-gpu', '--use-angle=d3d11', '--mute-audio', '--no-first-run', `--remote-debugging-port=${DBG}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let t; for (let i = 0; i < 50 && !t; i++) { await wait(200); try { t = (await (await fetch(`http://127.0.0.1:${DBG}/json`)).json()).find(q => q.type === 'page'); } catch { } }
    const s = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => s.onopen = r); let n = 0; const asks = new Map(); s.onmessage = e => { const m = JSON.parse(e.data); asks.get(m.id)?.(m.result); asks.delete(m.id); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    const c = (method, params = {}) => new Promise(r => { asks.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); }), js = async x => { const r = await c('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || 'error').slice(0, 400)); return r.result.value; };
    let k = 0; const shot = async name => { await wait(120); fs.writeFileSync(path.join(out, `bag-${how || 'pc'}${N}-${++k}-${name}.jpg`), Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).data, 'base64')); };
    await c('Runtime.enable'); await c('Page.enable'); if (how === 'phone' || how === 'tall') await c('Emulation.setTouchEmulationEnabled', { enabled: true }); await c('Emulation.setDeviceMetricsOverride', how === 'phone' ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true } : how === 'tall' ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    if (how === 'ar') await c('Page.addScriptToEvaluateOnNewDocument', { source: "try{localStorage.setItem('dem-lang','ar')}catch{}" }); await c('Page.navigate', { url: `http://localhost:${PORT}/` }); for (let i = 0; i < 400; i++) { await wait(200); if (await js("!!window.__dem&&(__dem.mode==='login'||__dem.mode==='title')").catch(() => 0)) break; }
    const begin = type => js(`(()=>{const D=__dem;for(const k of['login','title','loading'])document.getElementById(k)&&(document.getElementById(k).hidden=true);for(let i=0;i<4;i++)D.slots[i]=i<${N}?{dev:{id:'t'+i,type:'kb',idx:i+1,prev:{},lc:[]},fi:[0,2,1,4][i],ready:true,who:i?'g':'main'}:null;D.setType('${type}');D.startGame();D.allBots();return D.mode})()`);
    const keep = "D.RV.m=0;D.GH.next=D.IN.next=D.EG.next=D.CT.next=D.DK.next=D.SP.next=99;for(const p of D.players())p.hp=Math.max(p.hp,p.maxHp)";
    const prep = () => js(`(()=>{const D=__dem,G=D.PO;if(D.mode==='shop')D.closeShop();for(let k=0;k<6&&G.ph!==1;k++){G.ph=0;G.next=0;D.setWave(9);D.sim(25,()=>{if(D.mode==='shop')D.closeShop();${keep};D.GH.ph=D.IN.ph=D.EG.ph=D.CT.ph=D.DK.ph=D.SP.ph=0;G.next=Math.min(G.next,0);return G.ph===1})}return [G.ph,D.enemies().length,D.mode]})()`);
    const until = (x, sec = 12, each = '') => js(`(()=>{const D=__dem,G=D.PO;D.sim(${sec},()=>{${keep};${each};return ${x}});return [G.ph,+G.t.toFixed(2),+G.n.toFixed(1),G.goal,G.win,G.ate]})()`), st = x => js(`(()=>{const D=__dem,G=D.PO;${x}})()`);
    const hide = "document.getElementById('center').style.display=document.getElementById('banner').style.display='none';1", shoot = "{const p=D.players()[0];for(const q of D.players()){q.inv=1;}}";
    const kit = () => js(`__dem.players().map(p=>Object.values(p.up).reduce((a,b)=>a+(+b||0),0))`);
    await js('__dem.chapter(1);0'); await begin('story'); if ((await kit()).some(x => x)) bad.push('chapter 1 must start with nothing: ' + await kit());
    for (const c of [2, 3, 4, 5]) { await js(`__dem.chapter(${c});0`); await begin('story'); const k = await kit(), w = await js('__dem.TUNING.chapKit[' + c + ']'); if (k.length !== N || k.some(x => x !== w)) bad.push(`chapter ${c}: bag ${k}, not ${w}`); }
    await js('__dem.sim(1);__dem.skipIntro();__dem.sim(6);0');
    for (let i = 0; i < 24 && !await js(`document.body.innerText.includes('🎒')`); i++) await wait(500);
    if (!await js(`document.body.innerText.includes('🎒')`)) bad.push('nobody says that the bag is packed'); await shot('bag');
    await js('__dem.win();__dem.sim(4);0'); const a = await kit(); await js('__dem.chapter(3);__dem.give();__dem.cont();0'); const b = await kit(); if (String(a) !== String(b)) bad.push(`"Next chapter" changed the upgrades: ${a} -> ${b}`);
  } catch (e) { bad.push(e.message); }
  if (errs.length) bad.push([...new Set(errs)].slice(0, 3).join('\n')); ch.kill(); srv.kill(); await wait(500); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { } console.log(bad.length ? 'BAG BROKEN: ' + bad.join(' | ') : 'BAG OK'); process.exit(bad.length ? 1 : 0);
})();
