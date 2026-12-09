// Gestione degli ospiti esterni dall'app di gestione: elenco, nuovo invito, ritiro. Serve la parola segreta della modalità God.
const A = require('./_auth');
const I = require('./_inviti');
const crypto = require('crypto');
async function editor(u, pw) {
  const want = String(process.env.PUBLISH_HASH || '843c8bcf9a1ce5dd547159c829964c4f1eb463e5933d4b8e3aeb55abc692df8c');
  const got = crypto.createHash('sha256').update('cds|' + String(pw || '').trim().toLowerCase()).digest('hex');
  if (got.length !== want.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want))) return 'parola segreta mancante o sbagliata';
  if (u.ospite) return 'gli ospiti non possono gestire gli inviti';
  const env = String(process.env.EDITORI || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
  let list = [];
  try { const r = await fetch('https://api.github.com/repos/' + (process.env.GITHUB_REPO || 'AletreKing/Tour-in-Ciociaria1') + '/contents/editori.json?ref=main', { headers: { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'ciociaria-da-scoprire' } }); if (r.ok) { const j = await r.json(); list = JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')).editori || []; } } catch (e) {}
  const allowed = env.concat(list.map(x => String(x).toLowerCase()));
  if (allowed.length && allowed.indexOf(String(u.email).toLowerCase()) < 0) return 'il tuo account non è tra i responsabili';
  return null;
}
const pub = o => ({ id: o.id, nome: o.nome, creato: o.creato, da: o.da || '', tipo: o.tipo || 'ospite', scade: o.scade || null, max: o.max || 0, usati: o.usati || 0 });
module.exports = async (req, res) => {
  if (req.method !== 'POST') return A.json(res, 405, { error: 'metodo non ammesso' });
  if (!A.enabled() || !process.env.GITHUB_TOKEN) return A.json(res, 503, { error: 'inviti non attivi sul server' });
  if (!A.sameOrigin(req)) return A.json(res, 403, { error: 'origine non ammessa' });
  const u = A.user(req); if (!u) return A.json(res, 401, { error: "Entra con l'account della scuola" });
  let b; try { b = JSON.parse(await A.readBody(req, 5000)); } catch (e) { return A.json(res, 400, { error: 'richiesta non valida' }); }
  const no = await editor(u, b && b.pw); if (no) return A.json(res, 403, { error: no });
  try {
    for (let tent = 0; tent < 3; tent++) {
      const c = await I.load();
      const vivi = c.data.ospiti.filter(o => !I.scaduto(o)), pulisci = vivi.length !== c.data.ospiti.length;   // gli inviti scaduti si cancellano da soli
      const L = c.data.ospiti = vivi;
      if (b.op === 'lista') { if (pulisci) { try { await I.save(c.data, c.sha, 'Inviti scaduti tolti'); } catch (e) {} } return A.json(res, 200, { ospiti: L.map(pub) }); }
      if (b.op === 'crea') {
        const nome = String(b.nome || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);
        if (!nome) return A.json(res, 400, { error: 'scrivi un nome per riconoscere l’invito' });
        if (L.length >= 50) return A.json(res, 400, { error: 'troppi inviti attivi: togline qualcuno' });
        const t = crypto.randomBytes(24).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        const o = { id: crypto.randomBytes(6).toString('hex'), nome, invito: crypto.createHash('sha256').update(t).digest('hex'), creato: new Date().toISOString(), da: (u.name || '').split(' ')[0] };
        if (b.tipo === 'esterni') {   // alunni esterni: al massimo 3 giorni e un numero massimo di dispositivi
          const ore = Math.max(1, Math.min(72, Math.round(Number(b.ore) || 24)));
          o.tipo = 'esterni'; o.scade = new Date(Date.now() + ore * 3600000).toISOString(); o.max = Math.max(1, Math.min(60, Math.round(Number(b.max) || 30))); o.usati = 0;
        }
        L.push(o);
        try { await I.save(c.data, c.sha, 'Nuovo invito ospite ' + o.id); } catch (e) { if (e.status === 409 || e.status === 422) continue; throw e; }
        const host = req.headers['x-forwarded-host'] || req.headers.host;
        return A.json(res, 200, { ok: true, link: 'https://' + host + '/api/invito?t=' + t, ospite: pub(o), ospiti: L.map(pub) });
      }
      if (b.op === 'togli') {
        const n = L.length; c.data.ospiti = L.filter(o => o.id !== String(b.id || ''));
        if (c.data.ospiti.length === n) return A.json(res, 200, { ok: true, ospiti: L.map(pub) });
        try { await I.save(c.data, c.sha, 'Invito ospite ritirato ' + b.id); } catch (e) { if (e.status === 409 || e.status === 422) continue; throw e; }
        return A.json(res, 200, { ok: true, ospiti: c.data.ospiti.map(pub) });
      }
      return A.json(res, 400, { error: 'operazione sconosciuta' });
    }
    return A.json(res, 409, { error: 'conflitto: riprova' });
  } catch (e) { return A.json(res, 502, { error: String(e.message || e) }); }
};
