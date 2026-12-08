const A = require('./_auth');
const I = require('./_inviti');
module.exports = async (req, res) => {
  if (!A.enabled()) return A.json(res, 200, { on: false });
  const u = A.user(req);
  if (!u || !(await I.guestOk(u))) return A.json(res, 401, { on: true, error: 'non autenticato' });
  A.json(res, 200, { on: true, email: u.email, name: u.name || '' });
};
