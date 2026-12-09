// Link d'invito: apre la sessione senza passare da Google. Ospite singolo: 30 giorni. Alunni esterni: fino alla scadenza dell'invito (al massimo 3 giorni)
// e solo per un numero massimo di dispositivi; a loro non si chiede e non si salva nessun dato personale.
const crypto = require('crypto');
const A = require('./_auth');
const OSPITI = require('./_ospiti');
const I = require('./_inviti');
module.exports = async (req, res) => {
  if (req.method !== 'GET') return A.json(res, 405, { error: 'metodo non ammesso' });
  if (!A.enabled()) { res.statusCode = 302; res.setHeader('Location', '/guida.html'); return res.end(); }
  const u = new URL(req.url, 'http://x'), t = String(u.searchParams.get('t') || '').trim().replace(/[^0-9a-zA-Z_-]/g, '');
  const h = t.length >= 16 && t.length <= 200 ? crypto.createHash('sha256').update(t).digest('hex') : '';
  const eq = x => x && x.invito && x.invito.length === h.length && crypto.timingSafeEqual(Buffer.from(x.invito), Buffer.from(h));
  let o = h && OSPITI.find(eq), g = null, full = false;
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex, nofollow'); res.setHeader('Referrer-Policy', 'no-referrer');
  if (h && !o && process.env.GITHUB_TOKEN) {
    for (let tent = 0; tent < 3; tent++) {
      try {
        const c = await I.load(); g = c.data.ospiti.find(eq) || null;
        if (!g || I.scaduto(g)) { g = null; break; }
        if (g.tipo !== 'esterni') break;
        if ((g.usati || 0) >= (g.max || 0)) { g = null; full = true; break; }
        g.usati = (g.usati || 0) + 1;
        try { await I.save(c.data, c.sha, 'Ingresso con invito ' + g.id); break; } catch (e) { g = null; if (e.status !== 409 && e.status !== 422) break; }
      } catch (e) { g = null; break; }
    }
  }
  if (!o && !g) { res.statusCode = 403; res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font:16px system-ui;padding:24px">' + (full ? 'Con questo invito sono già entrati tutti i dispositivi previsti. Chiedi al docente.' : 'Questo invito non è valido, è scaduto o è stato ritirato. Chiedi un nuovo link al docente.') + '</p>'); }
  if (g && g.tipo === 'esterni') {
    const exp = Math.floor(Date.parse(g.scade) / 1000), sid = crypto.randomBytes(8).toString('hex');
    A.setCookie(res, A.sign({ email: 'esterno-' + sid + '@ospiti.invalid', name: 'Ospite', ospite: true, esterno: true, gid: g.id, scade: g.scade, exp }), Math.max(60, exp - Math.floor(Date.now() / 1000)));
    res.statusCode = 302; res.setHeader('Location', '/guida.html'); return res.end();
  }
  const days = 30, exp = Math.floor(Date.now() / 1000) + days * 86400;
  const sess = g ? { email: 'ospite-' + g.id + '@ospiti.invalid', name: String(g.nome || 'Ospite').slice(0, 80), ospite: true, gid: g.id, exp }
    : { email: String(o.email || 'ospite').toLowerCase(), name: String(o.nome || 'Ospite').slice(0, 80), ospite: true, exp };
  A.setCookie(res, A.sign(sess), days * 86400);
  res.statusCode = 302; res.setHeader('Location', '/guida.html'); res.end();
};
