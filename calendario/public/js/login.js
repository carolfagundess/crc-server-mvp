const $ = (id) => document.getElementById(id),
  BASE = location.pathname.replace(/\/login\/?$/, '/');
const paint = () => {
  $('theme').textContent = document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙';
};
$('theme').addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  localStorage.setItem('crc-tema', t);
  paint();
});
paint();
if (new URLSearchParams(location.search).has('expirou'))
  $('err').textContent = 'Sua sessão expirou. Entre novamente.';
$('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('err').textContent = '';
  $('go').disabled = true;
  try {
    const r = await fetch(BASE + 'api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: $('user').value.trim(), pass: $('pass').value }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Usuário ou senha inválidos');
    localStorage.setItem('crc-token', j.token);
    location.href = BASE + 'admin';
  } catch (err) {
    $('err').textContent = '✕ ' + err.message;
    $('pass').value = '';
    $('pass').focus();
  } finally {
    $('go').disabled = false;
  }
});
