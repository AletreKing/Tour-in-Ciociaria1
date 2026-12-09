// Inviti per ospiti esterni creati dall'app di gestione: stanno in ospiti.json nel ramo «punteggi» (che non viene pubblicato).
// Il repository è pubblico: del link si salva solo l'impronta SHA-256; togliere la riga ritira subito l'accesso.
const REPO = () => process.env.GITHUB_REPO || 'AletreKing/Tour-in-Ciociaria1';
const BR = 'punteggi', FILE = 'ospiti.json';
async function gh(path, opt) {
  opt = opt || {};
  return fetch('https://api.github.com/repos/' + REPO() + path, Object.assign({}, opt, {
    headers: Object.assign({ Authorization: 'Bearer ' + process.env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'ciociaria-da-scoprire' }, opt.headers || {})
  }));
}
async function load() {
  const r = await gh('/contents/' + FILE + '?ref=' + BR + '&t=' + Date.now());
  if (r.status === 404) return { data: { ospiti: [] }, sha: null };
  if (!r.ok) throw new Error('GitHub risponde ' + r.status);
  const j = await r.json();
  let data; try { data = JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')); } catch (e) { data = {}; }
  data.ospiti = Array.isArray(data.ospiti) ? data.ospiti : [];
  return { data, sha: j.sha };
}
async function save(data, sha, msg) {
  const body = { message: msg, content: Buffer.from(JSON.stringify(data, null, 1)).toString('base64'), branch: BR };
  if (sha) body.sha = sha;
  const r = await gh('/contents/' + FILE, { method: 'PUT', body: JSON.stringify(body) });
  if (!r.ok) { const e = new Error('GitHub risponde ' + r.status); e.status = r.status; throw e; }
}
const scaduto = o => !!(o && o.scade && Date.parse(o.scade) <= Date.now());
// la sessione di un ospite con invito vale solo finché il suo invito è nell'elenco
async function guestOk(u) {
  if (!u || !u.gid) return true;
  try { const c = await load(); return c.data.ospiti.some(o => o && o.id === u.gid && !scaduto(o)); } catch (e) { return false; }
}
module.exports = { load, save, guestOk, scaduto };
