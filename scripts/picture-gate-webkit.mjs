// Picture gate for WebKitGTK 2.54.5 (same eight states and 99.5% threshold as picture-gate.mjs). Usage: node scripts/picture-gate-webkit.mjs [--update]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { wkSession } from './webkit-session.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), update = process.argv.includes('--update'), THRESHOLD = 0.995;
const nodes = [{ id: 'r', parentId: null, order: 0, label: 'Plan the trip' }];
['Flights', 'Hotel', 'Food', 'Packing'].forEach((l, i) => nodes.push({ id: 'a' + i, parentId: 'r', order: i, label: l }));
['Compare prices', 'Book early'].forEach((l, i) => nodes.push({ id: 'b' + i, parentId: 'a0', order: i, label: l }));
nodes.push({ id: 'c0', parentId: 'a3', order: 0, label: 'A longer label that has to wrap onto a second line' });
const sample = JSON.stringify({ format: 'lfcfoundry.mindmap', schemaVersion: 1, document: { id: 'd', title: 'Trip', rootId: 'r', nodes, relationships: [] } });
const click = (sel) => `document.querySelector(${JSON.stringify(sel)}).click()`;
const studio = readFileSync(root + 'test/picture/studio-sample.json', 'utf8');
const states = [
  ['desktop-map', 1280, 800, ''], ['phone-map', 390, 800, ''], ['desktop-file-menu', 1280, 800, click('#file-menu summary')],
  ['desktop-dark', 1280, 800, click('#theme')], ['phone-dark', 390, 800, click('#theme')],
  ['desktop-welcome', 1280, 800, '', true], ['phone-welcome', 390, 800, '', true],
  ['desktop-editing', 1280, 800, "document.getElementById('app').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))"],
  ['studio-map', 1280, 800, "document.getElementById('fit').click()", false, true],
  ['studio-map-dark', 1280, 800, "document.getElementById('theme').click();document.getElementById('fit').click()", false, true],
  ['studio-claims', 1280, 800, click('[data-view=claims]'), false, true],
  ['studio-sources', 1280, 800, click('[data-view=sources]'), false, true],
  ['studio-questions', 1280, 800, click('[data-view=questions]'), false, true],
  ['phone-studio-claims', 390, 800, click('[data-view=claims]'), false, true],
  ['studio-far-out', 1280, 800, "for(let i=0;i<9;i++)document.getElementById('zoom-out').click()", false, true],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const s = await wkSession(); console.log('webkitgtk', s.caps.browserVersion); let failed = false;
async function fit(w, h) { // make the page viewport exactly w x h
  await s.size(w, h); for (let i = 0; i < 4; i++) { const [iw, ih] = await s.eval('return [innerWidth, innerHeight]'); if (iw === w && ih === h) return true; await s.size(w + (w - iw), h + (h - ih)); } return false;
}
const url = 'file://' + root + 'dist/mind-mapper.html';
for (const [state, w, h, act, empty, alt] of states) {
  if (!(await fit(w, h))) console.log('  (viewport not exact for', state + ')');
  await s.go(url); await s.evalAsync('const cb=arguments[arguments.length-1];try{localStorage.clear()}catch(e){}'+"new Promise(r=>{try{const q=indexedDB.deleteDatabase('mind-mapper');q.onsuccess=q.onerror=q.onblocked=()=>r()}catch(e){r()}}).then(()=>cb(1))"); await s.go(url);
  if (!empty) {
    await s.eval("const dt=new DataTransfer();dt.items.add(new File([arguments[0]],'trip.json'));const i=document.getElementById('file');i.files=dt.files;i.dispatchEvent(new Event('change'));", [alt ? studio : sample]);
    for (let k = 0; k < 100 && !/Opened/.test(await s.eval("return document.getElementById('app-status').textContent")); k++) await sleep(100);
  }
  await s.eval("document.getElementById('app-status').textContent='Ready';document.getElementById('save-note').textContent='';");
  if (act) await s.eval(act); await sleep(400);
  const png = await s.shot(); const dir = `${root}test/picture/webkitgtk`, file = `${dir}/${state}.png`;
  if (update || !existsSync(file)) { mkdirSync(dir, { recursive: true }); writeFileSync(file, png); console.log('  baseline written', state); continue; }
  const m = await s.evalAsync(`const cb=arguments[arguments.length-1];const load=(b)=>new Promise((res)=>{const i=new Image();i.onload=()=>res(i);i.src='data:image/png;base64,'+b});
    Promise.all([load(arguments[0]),load(arguments[1])]).then(([ia,ib])=>{if(ia.width!==ib.width||ia.height!==ib.height)return cb(-1);
    const px=(i)=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);return g.getImageData(0,0,i.width,i.height).data};
    const da=px(ia),db=px(ib);let same=0;for(let k=0;k<da.length;k+=4)if(Math.abs(da[k]-db[k])+Math.abs(da[k+1]-db[k+1])+Math.abs(da[k+2]-db[k+2])<=6)same++;cb(same/(da.length/4));})`, [readFileSync(file).toString('base64'), png.toString('base64')]);
  const ok = m >= THRESHOLD; if (!ok) { failed = true; writeFileSync(`${dir}/${state}.actual.png`, png); }
  console.log(`  ${state}: ${(m * 100).toFixed(2)}% ${ok ? 'pass' : 'FAIL'}`);
}
await s.close(); process.exit(failed ? 1 : 0);
