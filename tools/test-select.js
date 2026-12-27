// The food choice on a phone: the button that starts the game must be fully on the screen, and one tap must start it. 667x375, 844x390, 390x844, English and Arabic. About 25 s.
// node tools/test-select.js <folder for pictures>
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), wait = ms => new Promise(r => setTimeout(r, ms));
const out = process.argv[2] || os.tmpdir(), PORT = 3477, DBG = 9577, chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dem-sel-')), errs = [], bad = [], srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, DATABASE_URL: '', NEON_URL: '' }, stdio: 'ignore' });
  const ch = spawn(chrome, ['--headless=new', '--enable-gpu', '--use-angle=d3d11', '--mute-audio', '--no-first-run', `--remote-debugging-port=${DBG}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let t; for (let i = 0; i < 50 && !t; i++) { await wait(200); try { t = (await (await fetch(`http://127.0.0.1:${DBG}/json`)).json()).find(q => q.type === 'page'); } catch { } }
    const s = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => s.onopen = r); let n = 0; const asks = new Map(); s.onmessage = e => { const m = JSON.parse(e.data); asks.get(m.id)?.(m.result); asks.delete(m.id); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.slice(0, 200)); };
    const c = (method, params = {}) => new Promise(r => { asks.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); }), js = async x => (await c('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value;
    const tap = async (x, y) => { await c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await wait(60); await c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    await c('Runtime.enable'); await c('Page.enable'); await c('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    for (const lang of ['en', 'ar']) for (const [w, h] of [[667, 375], [844, 390], [390, 844]]) {
      const id = `${lang}-${w}`; await c('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
      const { identifier } = await c('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.clear();localStorage.setItem('dem-lang','${lang}');localStorage.setItem('dem-quick','1')}catch{}` });
      await c('Page.navigate', { url: `http://localhost:${PORT}/` }); await c('Page.removeScriptToEvaluateOnNewDocument', { identifier });
      for (let i = 0; i < 500; i++) { await wait(150); if (await js("!!window.__dem&&(__dem.mode==='title'||__dem.mode==='login')")) break; }
      const press = async re => { const p = JSON.parse(await js(`(()=>{const e=[...document.querySelectorAll('button,.dish')].filter(e=>e.offsetParent&&${re}.test(e.innerText)).pop();if(!e)return'null';e.scrollIntoView({block:'nearest'});const b=e.getBoundingClientRect();return JSON.stringify({x:b.left+b.width/2,y:b.top+b.height/2})})()`) || 'null'); if (p) { await tap(p.x, p.y); await wait(500); } return !!p; };
      await wait(900); for (let i = 0; i < 12 && await js("__dem.mode!=='menu'"); i++) if (!await press("/Next|التالي|Let's go|هيا/") && !await press('/Endless|اللانهائي/')) await press('/guest|كضيف/');
      if (await js("__dem.mode") !== 'menu') { bad.push(id + ': no food choice, mode ' + await js('__dem.mode')); fs.writeFileSync(path.join(out, 'sel-' + id + '.jpg'), Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64')); continue; }
      await wait(600); fs.writeFileSync(path.join(out, 'sel-' + id + '.jpg'), Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64'));
      const b = JSON.parse(await js("(()=>{const L=[...document.querySelectorAll('#menu button')].filter(e=>e.offsetParent&&/Start SOLO|ابدأ منفرد/.test(e.innerText)),e=L[0];if(!e)return'null';const b=e.getBoundingClientRect();return JSON.stringify({x:b.left+b.width/2,y:b.top+b.height/2,top:b.top,bot:b.bottom,n:L.length})})()"));
      if (!b) { bad.push(id + ': no start button'); continue; } if (b.top < 0 || b.bot > h) bad.push(`${id}: start button from ${b.top | 0} to ${b.bot | 0} on a screen of ${h}`); if (b.n > 1) bad.push(id + ': two start buttons');
      await tap(b.x, Math.min(b.y, h - 4)); let ok = false; for (let i = 0; i < 20 && !ok; i++) { await wait(150); ok = await js("!/menu|title|login/.test(__dem.mode)"); } if (!ok) bad.push(id + ': one tap did not start the game');
    }
  } catch (e) { bad.push(e.message); }
  if (errs.length) bad.push([...new Set(errs)].slice(0, 3).join('\n')); ch.kill(); srv.kill(); await wait(500); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { } console.log(bad.length ? 'SELECT BROKEN: ' + bad.join(' | ') : 'SELECT OK'); process.exit(bad.length ? 1 : 0);
})();
