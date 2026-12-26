// Revenge time against the small and the big boss of a chapter: the boss must lose a good bite of health, but never everything (v2.3). About 30 s.
// node tools/test-revenge-boss.js <folder for pictures> [phone|tall|ar] [players]
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), wait = ms => new Promise(r => setTimeout(r, ms));
const out = process.argv[2], how = process.argv[3] || '', N = +process.argv[4] || 1, PORT = 3410 + N + how.length * 5, DBG = PORT + 6100;
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dem-rv-')), errs = [], bad = [], srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, DATABASE_URL: '', NEON_URL: '' }, stdio: 'ignore' });
  const ch = spawn(chrome, ['--headless=new', '--enable-gpu', '--use-angle=d3d11', '--mute-audio', '--no-first-run', `--remote-debugging-port=${DBG}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let t; for (let i = 0; i < 50 && !t; i++) { await wait(200); try { t = (await (await fetch(`http://127.0.0.1:${DBG}/json`)).json()).find(q => q.type === 'page'); } catch { } }
    const s = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => s.onopen = r); let n = 0; const asks = new Map(); s.onmessage = e => { const m = JSON.parse(e.data); asks.get(m.id)?.(m.result); asks.delete(m.id); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    const c = (method, params = {}) => new Promise(r => { asks.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); }), js = async x => { const r = await c('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || 'error').slice(0, 400)); return r.result.value; };
    let k = 0; const shot = async name => { await wait(120); fs.writeFileSync(path.join(out, `${how || 'pc'}${N}-${++k}-${name}.jpg`), Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).data, 'base64')); };
    await c('Runtime.enable'); await c('Page.enable'); if (how === 'phone' || how === 'tall') await c('Emulation.setTouchEmulationEnabled', { enabled: true }); await c('Emulation.setDeviceMetricsOverride', how === 'phone' ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true } : how === 'tall' ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    if (how === 'ar') await c('Page.addScriptToEvaluateOnNewDocument', { source: "try{localStorage.setItem('dem-lang','ar')}catch{}" }); await c('Page.navigate', { url: `http://localhost:${PORT}/` }); for (let i = 0; i < 100; i++) { await wait(200); if (await js("!!window.__dem&&(__dem.mode==='login'||__dem.mode==='title')").catch(() => 0)) break; }
    
    const begin = type => js(`(()=>{const D=__dem;for(const k of['login','title','loading'])document.getElementById(k)&&(document.getElementById(k).hidden=true);for(let i=0;i<4;i++)D.slots[i]=i<${N}?{dev:{id:'t'+i,type:'kb',idx:i+1,prev:{},lc:[]},fi:[0,2,1,4][i],ready:true,who:i?'g':'main'}:null;D.setType('${type}');D.startGame();D.allBots();return D.mode})()`);
    for (const W of [10, 20]) {
      await begin('story'); for (let i = 0; i < 60 && await js("__dem.mode==='intro'"); i++) { await js("dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter',bubbles:true}));setTimeout(()=>dispatchEvent(new KeyboardEvent('keyup',{code:'Enter',key:'Enter',bubbles:true})),70);1"); await wait(150); }
      await js(`__dem.setWave(${W});1`); await wait(300); for (let i = 0; i < 80 && await js("__dem.mode!=='play'"); i++) { await js("dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter',bubbles:true}));setTimeout(()=>dispatchEvent(new KeyboardEvent('keyup',{code:'Enter',key:'Enter',bubbles:true})),70);1"); await wait(150); }
      const r = await js(`(()=>{const D=__dem;let t=0;const boss=()=>D.enemies().find(e=>e.boss&&!e.dead);while(t<30&&!(boss()&&boss().born<=0)){D.sim(.5);t+=.5;D.players().forEach(p=>{p.hp=p.maxHp})}const b=boss();if(!b)return{wave:D.wave,mode:D.mode,noBoss:1};
        D.RV.m=1;let w=0;while(w<40&&D.RV.ph!==1){D.sim(.5);w+=.5;D.players().forEach(p=>{p.hp=p.maxHp})}const h0=b.hp/b.maxHp;D.sim(1.9);window.B=b;return{wave:D.wave,waited:w,ph:D.RV.ph,h0,foes:D.enemies().length}})()`);
      if (!r.noBoss) { let near = 0; await js("(()=>{const p=__dem.players()[0];p.x=B.x-1.5;p.z=B.z+1;__dem.sim(.5)})()"); await shot('boss' + W); Object.assign(r, await js("(()=>{const D=__dem;D.sim(12,()=>D.RV.ph===0||B.dead);const giant=D.RV.ph;const h1=B.dead?0:B.hp/B.maxHp;let t=0;while(t<240&&!B.dead&&D.mode==='play'){D.sim(.5);t+=.5;D.players().forEach(p=>{p.hp=p.maxHp})}return{h1,giant,deadAfter:t,dead:B.dead,mode:D.mode,left:D.enemies().length}})()"));
        if (r.ph !== 2) bad.push(W + ': no revenge with a boss'); if (r.h0 - r.h1 > (W === 10 ? .8 : .6)) bad.push(W + ': boss eaten too fast'); }
      else bad.push(W + ': no boss'); console.log(JSON.stringify(r)); await shot('after' + W);
    }
  } catch (e) { bad.push(e.message); }
  if (errs.length) bad.push([...new Set(errs)].slice(0, 3).join('\n')); ch.kill(); srv.kill(); await wait(500); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { } console.log(bad.length ? 'BOSS BROKEN: ' + bad.join(' | ') : 'BOSS OK'); process.exit(bad.length ? 1 : 0);
})();
