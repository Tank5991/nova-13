import { DurableObject } from 'cloudflare:workers';
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', bin: 'application/octet-stream', glb: 'model/gltf-binary' };
const MAX = 4;
export default {
  async fetch(q, env, ctx) {
    const u = new URL(q.url);
    if (u.pathname === '/ws') {
      if (q.headers.get('Upgrade') !== 'websocket') return new Response('ws', { status: 426 });
      if (q.headers.get('Origin') !== u.origin) return new Response('no', { status: 403 });
      const r = (u.searchParams.get('r') || '').toUpperCase();
      if (!/^[A-Z0-9]{4}$/.test(r)) return new Response('room', { status: 400 });
      return env.ROOM.get(env.ROOM.idFromName(r)).fetch(q);
    }
    if (q.method !== 'GET' && q.method !== 'HEAD') return new Response('no', { status: 405 });
    let p = u.pathname === '/' ? '/index.html' : u.pathname;
    if (!/^\/[\w.-]+\.(html|js|json|jpg|png|mp3|bin|glb)$/.test(p)) return new Response('not found', { status: 404 });
    const src = 'https://cdn.jsdelivr.net/gh/Tank5991/nova-13@' + env.REV + p, C = caches.default, key = new Request(u.origin + '/_c/' + env.REV + p);
    let h = await C.match(key);
    if (!h) {
      let f = await fetch(src);
      if (!f.ok) f = await fetch('https://raw.githubusercontent.com/Tank5991/nova-13/' + env.REV + p);
      if (!f.ok) return new Response('not found', { status: 404 });
      const b = await f.arrayBuffer(), d = await crypto.subtle.digest('SHA-1', b), tag = '"' + [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('') + '"';
      h = new Response(b, { headers: { 'content-type': TYPE[p.split('.').pop()], etag: tag, 'cache-control': 'public, max-age=31536000', 'x-content-type-options': 'nosniff' } });
      ctx.waitUntil(C.put(key, h.clone()));
    }
    const H = new Headers(h.headers); H.set('cache-control', 'no-cache'); const tag = H.get('etag');
    if (tag && (q.headers.get('if-none-match') || '').replace('W/', '') === tag.replace('W/', '')) return new Response(null, { status: 304, headers: H });
    return new Response(q.method === 'HEAD' ? null : h.body, { headers: H });
  }
};
/* a room passes words between four phones and keeps nothing. whoever has been in longest runs the battle */
export class Room3 extends DurableObject {
  all() { return this.ctx.getWebSockets().map(w => ({ w, a: w.deserializeAttachment() })).filter(o => o.a && !o.a.x).sort((a, b) => a.a.t - b.a.t); }
  put(w, m) { try { w.send(typeof m === 'string' || m instanceof ArrayBuffer ? m : JSON.stringify(m)); } catch (e) {} }
  who(L = this.all()) { return { k: 'who', host: L.length ? L[0].a.id : 0, p: L.map(o => ({ id: o.a.id, n: o.a.n })) }; }
  async fetch(q) {
    const u = new URL(q.url), L = this.all(), pr = new WebSocketPair();
    if (u.searchParams.get('j') === '1' && !L.length) { pr[1].accept(); pr[1].send('{"k":"none"}'); pr[1].close(4004, 'none'); return new Response(null, { status: 101, webSocket: pr[0] }); }
    if (L.length >= MAX) { pr[1].accept(); pr[1].send('{"k":"full"}'); pr[1].close(4003, 'full'); return new Response(null, { status: 101, webSocket: pr[0] }); }
    let id = 1; while (L.some(o => o.a.id === id)) id++;
    const n = (u.searchParams.get('n') || '').replace(/[\u0000-\u001f<>&"']/g, '').trim().slice(0, 14) || 'ผู้เล่น ' + id;
    this.ctx.acceptWebSocket(pr[1]); pr[1].serializeAttachment({ id, n, t: Math.max(Date.now(), L.length ? L[L.length - 1].a.t + 1 : 0) });
    const all = this.all(), m = this.who(all); for (const o of all) this.put(o.w, Object.assign({ me: o.a.id }, m));
    return new Response(null, { status: 101, webSocket: pr[0] });
  }
  webSocketMessage(w, m) {
    const a = w.deserializeAttachment(); if (!a || a.x) return; const L = this.all(), host = L.length && L[0].w === w;
    if (typeof m !== 'string') { if (m.byteLength > 65536 || m.byteLength < 2) return; const b = new Uint8Array(m); b[1] = a.id; if (host) { const to = b[0] & 128 ? b[2] : 0; for (const o of L) if (o.w !== w && (!to || o.a.id === to)) this.put(o.w, m); } else this.put(L[0].w, m); return; }
    if (m.length > 16384) return; let j; try { j = JSON.parse(m); } catch (e) { return; } if (!j || typeof j !== 'object' || ['who', 'none', 'full'].includes(j.k)) return; j.from = a.id;
    if (j.k === 'yield') { if (host && L.length > 1) { w.serializeAttachment(Object.assign(a, { t: L[L.length - 1].a.t + 1 })); const all = this.all(), q = this.who(all); for (const o of all) this.put(o.w, Object.assign({ me: o.a.id }, q)); } return; }
    for (const o of L) if (o.w !== w && (j.to ? o.a.id === j.to : host || j.all || o === L[0])) this.put(o.w, j);
  }
  gone(w) { const a = w.deserializeAttachment(); if (!a || a.x) return; w.serializeAttachment(Object.assign(a, { x: 1 })); const L = this.all(), m = this.who(L); for (const o of L) this.put(o.w, Object.assign({ me: o.a.id, left: a.id }, m)); }
  webSocketClose(w) { this.gone(w); try { w.close(); } catch (e) {} }
  webSocketError(w) { this.gone(w); }
}
