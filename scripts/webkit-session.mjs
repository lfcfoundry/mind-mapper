// Minimal WebKitGTK WebDriver client (classic). WEBKIT_DIR is the WebKitGTK 2.54.5 install (default /opt/wk254); needs xvfb-run and dbus-run-session.
const WK = process.env.WEBKIT_DIR || '/opt/wk254';
import { spawn } from 'node:child_process';
export async function wkSession(port = 4444) {
  const drv = spawn('xvfb-run', ['-a', 'dbus-run-session', '--', WK + '/bin/WebKitWebDriver', '-p', String(port)], { stdio: 'ignore', detached: true });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 50; i++) { try { await fetch(base + '/status'); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
  const call = async (m, p, b) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json(); if (j.value?.error) throw new Error(j.value.error + ': ' + j.value.message); return j.value; };
  const s = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'MiniBrowser', 'webkitgtk:browserOptions': { binary: WK + '/libexec/webkitgtk-6.0/MiniBrowser', args: ['--automation'] } } } });
  const id = s.sessionId, P = (x) => `/session/${id}${x}`;
  return {
    caps: s.capabilities,
    go: (u) => call('POST', P('/url'), { url: u }),
    eval: (src, args = []) => call('POST', P('/execute/sync'), { script: src, args }),
    evalAsync: (src, args = []) => call('POST', P('/execute/async'), { script: src, args }),
    actions: (list) => call('POST', P('/actions'), { actions: list }),
    size: (w, h) => call('POST', P('/window/rect'), { width: w, height: h }),
    shot: async () => Buffer.from(await call('GET', P('/screenshot')), 'base64'),
    close: async () => { try { await call('DELETE', P('')); } catch {} try { process.kill(-drv.pid); } catch {} },
  };
}
