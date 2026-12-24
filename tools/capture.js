// Captures store-art frames from the real game in a private headless Chrome.
//   node tools/capture.js <outDir> <job.js>      (job.js exports async ({ev, shot, step}) => {...})
const { spawn } = require('child_process'); const fs = require('fs'), path = require('path'), os = require('os');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const out = path.resolve(process.argv[2]), job = require(path.resolve(process.argv[3])); fs.mkdirSync(out, { recursive: true });
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'whcap-')), port = 9400 + Math.floor(Math.random() * 400);
const page = 'file:///' + path.resolve(__dirname, '../dist/preview.html').replace(/\\/g, '/').replace(/ /g, '%20');
const ch = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--mute-audio', '--enable-gpu', '--use-angle=d3d11', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let t; for (let i = 0; i < 60 && !t; i++) { await wait(500); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch (e) {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const cb = {}; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && cb[d.id]) { cb[d.id](d); delete cb[d.id]; } };
  const send = (method, params = {}) => new Promise(r => { cb[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const ev = async x => { const d = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (d.result.exceptionDetails) throw new Error(d.result.exceptionDetails.exception.description); return d.result.result.value; };
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 3, mobile: true });
  // the game's clock is stepped by hand, so every frame can be captured exactly
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__raf=[];window.requestAnimationFrame=f=>{window.__raf.push(f);return 1};window.__now=performance.now()+1e4;window.__step=(n=1)=>{for(let i=0;i<n;i++){window.__now+=1000/60;const q=window.__raf;window.__raf=[];q.forEach(f=>f(window.__now));}};` });
  await send('Page.navigate', { url: page }); await wait(6000);
  await ev(`Save.data.gfxManual=true;Save.data.introSeen=true;for(let i=1;i<13;i++)Save.data.seen[i]=1;Quality.set(2);Object.defineProperty(Quality,'ratio',{get:()=>3});resize();__step(5);1`);
  const shot = async n => { const d = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(d.result.data, 'base64')); };
  const data = async (n, x) => fs.writeFileSync(path.join(out, n + '.png'), Buffer.from((await ev(x)).split(',')[1], 'base64'));
  await job({ ev, shot, data, wait, step: n => ev(`__step(${n});1`) });
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { ch.kill(); await wait(800); fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5 }); process.exit(); });
