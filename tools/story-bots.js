// HOW HARD is the story? Bots play chapters for real (they get one upgrade per shop). CH=1,2 node tools/story-bots.js OUT [-|phone|tall] [players]. From hunt-stuck.js
// node tools/test-pop.js <folder for pictures> [phone|tall|ar] [players 1-4]
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), wait = ms => new Promise(r => setTimeout(r, ms));
const out = process.argv[2], how = (process.argv[3] || '').replace('-', ''), N = +process.argv[4] || 1, PORT = 3750 + N + how.length * 5, DBG = PORT + 6100;
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dem-po-')), errs = [], bad = [], srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, DATABASE_URL: '', NEON_URL: '' }, stdio: 'ignore' });
  const ch = spawn(chrome, ['--headless=new', '--enable-gpu', '--use-angle=d3d11', '--mute-audio', '--no-first-run', `--remote-debugging-port=${DBG}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let t; for (let i = 0; i < 50 && !t; i++) { await wait(200); try { t = (await (await fetch(`http://127.0.0.1:${DBG}/json`)).json()).find(q => q.type === 'page'); } catch { } }
    const s = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => s.onopen = r); let n = 0; const asks = new Map(); s.onmessage = e => { const m = JSON.parse(e.data); asks.get(m.id)?.(m.result); asks.delete(m.id); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    const c = (method, params = {}) => new Promise(r => { asks.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); }), js = async x => { const r = await c('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || 'error').slice(0, 400)); return r.result.value; };
    let k = 0; const shot = async name => { await wait(120); fs.writeFileSync(path.join(out, `pop-${how || 'pc'}${N}-${++k}-${name}.jpg`), Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).data, 'base64')); };
    await c('Runtime.enable'); await c('Page.enable'); if (how === 'phone' || how === 'tall') await c('Emulation.setTouchEmulationEnabled', { enabled: true }); await c('Emulation.setDeviceMetricsOverride', how === 'phone' ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true } : how === 'tall' ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    if (how === 'ar') await c('Page.addScriptToEvaluateOnNewDocument', { source: "try{localStorage.setItem('dem-lang','ar')}catch{}" }); await c('Page.navigate', { url: `http://localhost:${PORT}/` }); for (let i = 0; i < 400; i++) { await wait(200); if (await js("!!window.__dem&&(__dem.mode==='login'||__dem.mode==='title')").catch(() => 0)) break; }
    const begin = type => js(`(()=>{const D=__dem;for(const k of['login','title','loading'])document.getElementById(k)&&(document.getElementById(k).hidden=true);for(let i=0;i<4;i++)D.slots[i]=i<${N}?{dev:{id:'t'+i,type:'kb',idx:i+1,prev:{},lc:[]},fi:[0,2,1,4][i],ready:true,who:i?'g':'main'}:null;D.setType('${type}');D.startGame();D.allBots();return D.mode})()`);
    const keep = "D.RV.m=0;D.GH.next=D.IN.next=D.EG.next=D.CT.next=D.DK.next=D.SP.next=99;for(const p of D.players())p.hp=Math.max(p.hp,p.maxHp)";
    const prep = () => js(`(()=>{const D=__dem,G=D.PO;if(D.mode==='shop')D.closeShop();for(let k=0;k<6&&G.ph!==1;k++){G.ph=0;G.next=0;D.setWave(9);D.sim(25,()=>{if(D.mode==='shop')D.closeShop();${keep};D.GH.ph=D.IN.ph=D.EG.ph=D.CT.ph=D.DK.ph=D.SP.ph=0;G.next=Math.min(G.next,0);return G.ph===1})}return [G.ph,D.enemies().length,D.mode]})()`);
    const until = (x, sec = 12, each = '') => js(`(()=>{const D=__dem,G=D.PO;D.sim(${sec},()=>{${keep};${each};return ${x}});return [G.ph,+G.t.toFixed(2),+G.n.toFixed(1),G.goal,G.win,G.ate]})()`), st = x => js(`(()=>{const D=__dem,G=D.PO;${x}})()`);
    const hide = "document.getElementById('center').style.display=document.getElementById('banner').style.display='none';1", shoot = "{const p=D.players()[0];for(const q of D.players()){q.inv=1;}}";
    const T1 = Date.now(), CH = (process.env.CH || '1').split(',').map(Number), S = {};
    // one person plays the whole story: shops with the coins, "Next chapter" after a win, "Retry" after a loss (TRY times, then the chapter is given to him, so we also see the later ones). FRESH=1: every chapter from the menu
    const W = ['dmg','rate','hp','crit','multi','vamp','pierce','dodge','boom','bubble','regen','size','thorn','coat','guard','elite','exec','fury','spd','cd','critd','heal'], TRY = +process.env.TRY || 3, FRESH = !!process.env.FRESH, note = (c, t) => (S[c] = S[c] || []).push(t);
    while (Date.now() - T1 < 85000) { let on = false;
      for (const c of CH) { for (let k = 1; k <= TRY; k++) {
        if (!on || FRESH) { await js(`__dem.chapter(${c});0`); await begin('story'); on = true; } else await js(k > 1 ? '__dem.retry();0' : '__dem.cont();0');
        const q = await js(`(()=>{const D=__dem,W=${JSON.stringify(W)},kit=()=>D.players().map(p=>Object.values(p.up).reduce((a,b)=>a+(+b||0),0)+'/'+p.tier).join(' ');let t=0;const at=kit();while(t<1500&&D.mode!=='over'){D.sim(.25);t+=.25;
          if(D.mode==='shop'){for(const p of D.players()){const it=p.shop.items.map((x,i)=>[x==='S'?-1:W.indexOf(D.UPG[x]&&D.UPG[x].k),i]).filter(x=>x[0]>=-1).sort((a,b)=>a[0]-b[0]);for(const r of [1,2,3])for(const x of it)if(p.shop)D.shopPick(p,x[1])}D.closeShop()}
          if(D.mode!=='play'&&D.mode!=='shop'&&D.mode!=='over'){D.skipIntro();if(D.mode!=='play')break}}
          const up={};for(const p of D.players())for(const k in p.up)if(p.up[k])up[k]=(up[k]||0)+p.up[k]/D.players().length;const r={won:D.won,wave:D.wave,t,at,end:kit(),up,coins:D.players().map(p=>Math.round(p.coins)).join(' ')};if(!D.won&&${k === TRY})D.give();return r})()`);
        note(c, (q.won ? 'WIN' : 'w' + q.wave) + ' ' + Math.round(q.t / 60) + 'm kit ' + q.at + '>' + q.end + (q.won && process.env.KIT ? ' ' + JSON.stringify(q.up).replace(/"/g, '') : '')); if (q.won) break; }
        if (Date.now() - T1 > 85000) break; } }
    for (const c in S) console.log('chapter ' + c + ', ' + N + ' player(s): ' + S[c].join(' | '));
  } catch (e) { bad.push(e.message); }
  if (errs.length) bad.push([...new Set(errs)].slice(0, 3).join('\n')); ch.kill(); srv.kill(); await wait(500); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { } console.log(bad.length ? 'POP BROKEN: ' + bad.join(' | ') : 'POP OK'); process.exit(bad.length ? 1 : 0);
})();
