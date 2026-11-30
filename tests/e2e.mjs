// Real-browser click-through using Chrome DevTools Protocol (no dependencies). Usage: node tests/e2e.mjs <url> [shotDir]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const url = process.argv[2] || 'http://localhost:8080/';
const shots = process.argv[3] || '/tmp/shots';
fs.mkdirSync(shots, { recursive: true });
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', `--remote-debugging-port=${port}`, '--user-data-dir=/tmp/chr-' + port, '--window-size=412,860', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const errors = [];
async function connect() {
  for (let i = 0; i < 150; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = l.find(x => x.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch {} await sleep(200); }
  chrome.kill('SIGKILL');
  throw new Error('chrome not up after 30s');
}
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; };
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
async function shot(name, w, h, mobile = true) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile });
  await sleep(250);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${shots}/${name}.png`, Buffer.from(r.data, 'base64'));
}
async function type(sel, val) { await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.focus();e.value=${JSON.stringify(val)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`); }
const click = (sel) => ev(`document.querySelector(${JSON.stringify(sel)}).click()`);
const txt = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.innerText||''`);
try {
  ws = new WebSocket(await connect());
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const p = pend.get(d.id); pend.delete(d.id); d.error ? p.rej(new Error(JSON.stringify(d.error))) : p.res(d.result); }
    if (d.method === 'Runtime.exceptionThrown') errors.push(JSON.stringify(d.params.exceptionDetails).slice(0, 200));
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error'); };
  await new Promise(r => ws.onopen = r);
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 860, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url }); await sleep(1500);
  await ev(`localStorage.clear()`); await send('Page.navigate', { url }); await sleep(1200);

  ok((await ev('document.documentElement.dir')) === 'rtl' || (await ev('document.documentElement.dir')) === 'ltr', 'page loads with dir set');
  // force Arabic then verify RTL
  await ev(`(()=>{if(document.documentElement.lang!=='ar')document.getElementById('langBtn').click()})()`);
  ok((await ev('document.documentElement.dir')) === 'rtl', 'Arabic is RTL');
  await type('#gross', '10000'); await sleep(100);
  ok((await txt('#netVal')).replace(/\s+/g, ' ').startsWith('8,302.5'), 'Arabic: 10,000 gross -> 8,302.5 net');
  ok(await ev(`!document.getElementById('mini').hidden && document.getElementById('miniVal').textContent.includes('8,302.5')`), 'mobile sticky net strip shows net');
  await shot('calc-ar', 412, 860);
  await click('#langBtn'); await sleep(100);
  ok((await ev('document.documentElement.dir')) === 'ltr' && (await txt('h2')).includes('take-home'), 'switch to English LTR');
  await type('#gross', '25000'); await sleep(100);
  ok((await txt('#netVal')).startsWith('19,584.77'), '25,000 gross -> 19,584.77');
  await click('#insured'); await sleep(100);
  ok(await ev(`document.getElementById('insurableRow').hidden===true`), 'uninsured hides insurable field');
  await click('#insured');
  await type('#bonus', '30000'); await sleep(100);
  ok(!(await txt('#netVal')).startsWith('19,584.77'), 'bonus changes net');
  await type('#bonus', '');
  await ev(`document.getElementById('bandsCard').open=true`);
  ok((await txt('#bands')).includes('22.5%'), 'bracket table shows 22.5%');
  await click('#saveBtn'); await sleep(100);
  ok((await ev(`document.querySelectorAll('#saved li').length`)) === 1, 'save calculation lists it');
  ok((await ev(`JSON.parse(localStorage.getItem('meratab.v1')).saved.length`)) === 1, 'saved in localStorage');
  await send('Page.navigate', { url }); await sleep(1200);
  ok((await ev(`document.getElementById('gross').value`)) === '25000', 'state persists after reload');
  await click('#shareBtn'); await sleep(200);
  ok((await ev('location.hash')).startsWith('#s='), 'share link writes hash');
  await ev(`document.getElementById('slip').scrollIntoView()`); await shot('calc-result-en', 412, 860);
  // reverse
  await click('[data-go=rev]'); await type('#target', '8302.5'); await sleep(150);
  const need = await txt('#needVal'); ok(/^(9,999|10,000)/.test(need), 'net->gross 8,302.5 returns ~10,000: ' + need.trim());
  await shot('rev', 412, 860);
  // compare
  await click('[data-go=cmp]');
  const setOffer = async (i, k, v) => ev(`(()=>{const e=document.querySelectorAll('.offer')[${i}].querySelector('[data-k=${k}]');e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await setOffer(0, 'gross', '20000'); await setOffer(1, 'gross', '20500'); await setOffer(1, 'commute', '1500'); await sleep(150);
  ok((await txt('#verdict')).length > 5, 'comparison verdict renders');
  ok((await ev(`document.querySelectorAll('#cmpResult th.best').length`)) === 1, 'exactly one best offer');
  await click('#addOffer'); ok((await ev(`document.querySelectorAll('.offer').length`)) === 3, 'add third offer');
  await click('[data-rm="2"]'); ok((await ev(`document.querySelectorAll('.offer').length`)) === 2, 'remove offer');
  await ev(`document.getElementById('cmpResult').scrollIntoView()`); await shot('compare-result', 412, 860);
  ok(await ev(`getComputedStyle(document.getElementById('mini')).display==='none'`), 'sticky strip hidden outside calculator tab');
  await shot('compare', 412, 860);
  // rules
  await click('[data-go=rules]');
  ok((await ev(`document.querySelectorAll('.src a').length`)) >= 5, 'sources listed');
  ok((await ev(`[...document.querySelectorAll('.src a')].every(a=>a.href.startsWith('https://'))`)), 'source links are https');
  await shot('rules', 412, 860);
  await ev(`document.getElementById('year').value='2025';document.getElementById('year').dispatchEvent(new Event('change'))`);
  ok((await txt('#rulesBox')).includes('14,500'), '2025 rules show 14,500 cap');
  await ev(`document.getElementById('year').value='2026';document.getElementById('year').dispatchEvent(new Event('change'))`);
  // desktop shot
  await click('[data-go=calc]'); await shot('desktop', 1280, 860, false);
  ok(await ev(`document.documentElement.scrollWidth<=window.innerWidth+1`), 'no horizontal overflow (desktop)');
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true }); await sleep(200);
  ok(await ev(`document.documentElement.scrollWidth<=window.innerWidth+1`), 'no horizontal overflow (360px mobile)');
  ok(errors.length === 0, 'no JS errors ' + errors.join(';'));
} catch (e) { fail++; console.log('ERROR', e.message); }
console.log(`\n${pass} passed, ${fail} failed`);
ws && ws.close(); chrome.kill(); process.exit(fail ? 1 : 0);
