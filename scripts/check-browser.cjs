const { chromium } = require('../.ligum-test/browser-tools/node_modules/playwright');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack));
  page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), new URL(r.url()).pathname); });
  await page.goto('http://127.0.0.1:4173/auth/login', { waitUntil: 'load', timeout: 30000 });
  try { await page.getByText('Iniciar sesión', { exact: true }).waitFor({ timeout: 15000 }); } catch {}
  console.log(JSON.stringify({ errors, text: (await page.locator('body').innerText()).slice(0, 1600) }));
  if (!errors.length && process.argv.includes('--account')) {
    const account = JSON.parse(require('node:fs').readFileSync('.ligum-test/account-e0cd9e7fb8d6.json', 'utf8'));
    await page.getByPlaceholder('capitan@equipo.cl').fill(account.email);
    await page.getByPlaceholder('Mínimo 6 caracteres').fill(account.password);
    await page.getByRole('button', { name: 'Entrar a mi cuenta de equipo' }).click();
    await page.getByText('Ligum Prueba FC', { exact: true }).first().waitFor({ timeout: 20000 });
    await page.reload();
    await page.getByText('Ligum Prueba FC', { exact: true }).first().waitFor({ timeout: 20000 });
    console.log('PASS: acceso real y recuperación del equipo después de recargar en navegador.');
  }
  await page.screenshot({ path: path.resolve('.ligum-test/browser-check.png') });
  await browser.close();
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
