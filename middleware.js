// Il gioco e l'area amministratori si aprono solo con l'account della scuola (se l'accesso è configurato)
export const config = { matcher: ['/', '/index.html', '/index', '/guida.html', '/guida', '/admin.html', '/admin'] };
function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); }
function b64u(buf) { let s = ''; new Uint8Array(buf).forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
async function valid(tok, secret) {
  if (!tok || tok.indexOf('.') < 0) return false;
  const [body, mac] = tok.split('.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)));
  if (want.length !== mac.length) return false;
  let d = 0; for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ mac.charCodeAt(i);
  if (d) return false;
  try { const o = JSON.parse(new TextDecoder().decode(unb64u(body))); return (!!o.exp && o.exp > Date.now() / 1000) ? o : false; } catch (e) { return false; }
}
// un ospite con invito entra solo se il suo invito è ancora in ospiti.json (ramo «punteggi»): si ritira dall'app di gestione
async function guestOk(gid, env) {
  try {
    const r = await fetch('https://api.github.com/repos/' + (env.GITHUB_REPO || 'AletreKing/Tour-in-Ciociaria1') + '/contents/ospiti.json?ref=punteggi', { cache: 'no-store', headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github.raw', 'User-Agent': 'ciociaria-da-scoprire' } });
    if (!r.ok) return false;
    const j = await r.json(); return Array.isArray(j.ospiti) && j.ospiti.some(x => x && x.id === gid && !(x.scade && Date.parse(x.scade) <= Date.now()));
  } catch (e) { return false; }
}
export default async function middleware(request) {
  const env = (typeof process !== 'undefined' && process.env) || {};
  if (!(env.GOOGLE_CLIENT_ID && env.AUTH_DOMAIN && env.SESSION_SECRET)) return;   // accesso non ancora configurato: tutto aperto come prima
  const ck = request.headers.get('cookie') || '';
  const m = ck.match(/(?:^|;\s*)cds_sess=([^;]+)/);
  const u = new URL(request.url);
  const o = m && await valid(decodeURIComponent(m[1]), env.SESSION_SECRET);
  if (o && o.ospite && /^\/admin/.test(u.pathname)) return Response.redirect(new URL('/guida.html', u.origin).toString(), 302);   // gli ospiti non entrano nell'app di gestione
  if (o && o.gid && !(await guestOk(o.gid, env))) return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font:16px system-ui;padding:24px">Il tuo invito al gioco è stato ritirato. Per tornare a giocare chiedi un nuovo link al docente.</p>', { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'set-cookie': 'cds_sess=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' } });
  if (o && o.esterno && o.scade && Date.parse(o.scade) <= Date.now()) return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font:16px system-ui;padding:24px">La versione di prova del gioco è scaduta. Grazie per aver giocato!</p>', { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'set-cookie': 'cds_sess=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' } });
  if (o) return;
  return Response.redirect(new URL('/login.html?next=' + encodeURIComponent(u.pathname + u.search + u.hash), u.origin).toString(), 302);
}
