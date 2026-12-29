import { createClient } from '@base44/sdk';
import { randomBytes, createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const appId = '6a83ad82e658970ed9cf40f8';
// SDK errors contain the original HTTP request; never dump that object.
process.on('uncaughtException', (error) => { console.error(error.message); process.exit(1); });
process.on('unhandledRejection', (error) => { console.error(error instanceof Error ? error.message : 'Error de prueba'); process.exit(1); });
const base44 = createClient({ appId, requiresAuth: false });
const folder = new URL('../.ligum-test/', import.meta.url);
const targetEmail = process.argv[3] || 'juanpeyre+ligumprueba@gmail.com';
const secretFile = new URL(`account-${createHash('sha256').update(targetEmail).digest('hex').slice(0, 12)}.json`, folder);
const action = process.argv[2];
if (action === 'register') {
  const email = process.argv[3];
  if (!email?.includes('@')) throw new Error('Falta correo de prueba.');
  await mkdir(folder, { recursive: true });
  let account;
  try { account = JSON.parse(await readFile(secretFile, 'utf8')); } catch {}
  if (account) throw new Error('Ya hay un alta de prueba guardada. Usa verify o check.');
  account = { email, password: `Lg!${randomBytes(24).toString('base64url')}` };
  await writeFile(secretFile, JSON.stringify(account), { flag: 'wx', mode: 0o600 });
  await base44.auth.register(account);
  console.log('Alta solicitada. Revisa el código de verificación en el correo indicado.');
} else if (action === 'verify' || action === 'check') {
  const account = JSON.parse(await readFile(secretFile, 'utf8'));
  if (action === 'verify') {
    if (!process.env.LIGUM_TEST_OTP) throw new Error('Falta código de verificación.');
    await base44.auth.verifyOtp({ email: account.email, otpCode: process.env.LIGUM_TEST_OTP });
  }
  await base44.auth.loginViaEmailPassword(account.email, account.password);
  if (action === 'verify') {
    const me = await base44.auth.me();
    const replacement = `Lg!${randomBytes(24).toString('base64url')}`;
    await base44.auth.changePassword({ userId: me.id, currentPassword: account.password, newPassword: replacement });
    account.password = replacement;
    await writeFile(secretFile, JSON.stringify(account), { mode: 0o600 });
    await base44.auth.loginViaEmailPassword(account.email, account.password);
  }
  const profile = { nombre: 'Ligum Prueba FC', email: account.email, rol: 'club', respuestas: { 'Nombre del equipo': 'Ligum Prueba FC', 'Nombre del responsable': 'Responsable de prueba', 'Correo electrónico': account.email, 'Teléfono de contacto': '+56 9 0000 0000', Ubicación: 'Las Condes, Santiago, Región Metropolitana', categoria: ['Senior', 'Supersenior'], modalidad: 'Fútbol 7', dias: ['Mar', 'Jue'], objetivos: ['Encontrar una liga', 'Administrar el plantel'], funciones: ['Calendario y partidos', 'Asistencia y confirmaciones', 'Pagos y cuotas', 'Documentos del equipo', 'Chat y avisos', 'Estadísticas y resultados'], rol_responsable: 'Delegado', estado_verificacion: 'Pendiente', nivel_acreditacion: '0', identidad_declarada: 'true', normas_aceptadas: 'true', demo: 'false', cuenta_prueba: 'true' } };
  const before = await base44.auth.me();
  if (action === 'verify' && !before.ligum_profile_json) await base44.auth.updateMe({ ligum_profile_json: JSON.stringify(profile) });
  const fresh = createClient({ appId, requiresAuth: false });
  await fresh.auth.loginViaEmailPassword(account.email, account.password);
  const restored = await fresh.auth.me();
  const saved = JSON.parse(restored.ligum_profile_json || '{}');
  if (saved.nombre !== profile.nombre || saved.respuestas?.categoria?.length !== 2) throw new Error('El perfil no se recuperó correctamente.');
  if (saved.email !== account.email || /contrase[nñ]a|password/i.test(restored.ligum_profile_json)) throw new Error('El perfil contiene datos de acceso o un correo incorrecto.');
  const anonymous = createClient({ appId, requiresAuth: false });
  let anonymousRejected = false;
  try { await anonymous.auth.me(); } catch (e) { if ([401, 403].includes(e.status)) anonymousRejected = true; else throw e; }
  if (!anonymousRejected) throw new Error('El perfil es accesible sin autenticación.');
  let wrongPasswordRejected = false;
  try { await anonymous.auth.loginViaEmailPassword(account.email, randomBytes(32).toString('hex')); } catch (e) { if ([400, 401, 403].includes(e.status)) wrongPasswordRejected = true; else throw e; }
  if (!wrongPasswordRejected) throw new Error('Se aceptó una contraseña incorrecta.');
  console.log(JSON.stringify({ result: 'PASS', equipo: saved.nombre, categorias: saved.respuestas.categoria, persistencia: 'Recuperado desde Base44 con una nueva sesión', accesoAnonimo: 'Rechazado', contraseñaIncorrecta: 'Rechazada', identidad: 'Pendiente; datos ficticios' }));
} else throw new Error('Usa register, verify o check.');
