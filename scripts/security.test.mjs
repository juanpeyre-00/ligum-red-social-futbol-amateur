import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { profileFromUser } from '../lib/profile.ts';

const valid = () => ({
  nombre: 'Equipo de prueba', email: 'no-confiar@example.test', rol: 'club',
  respuestas: {
    Ubicación: 'Santiago', rol_responsable: 'Delegado', normas_aceptadas: 'true', identidad_declarada: 'true',
    categoria: ['Senior'], modalidad: 'Fútbol 7', dias: ['Mar'], objetivos: ['Encontrar una liga'],
  },
});
const parse = (profile, email = 'titular@example.test') =>
  profileFromUser({ email, ligum_profile_json: JSON.stringify(profile) });

test('el perfil queda ligado al correo autenticado y nunca acredita identidad', () => {
  const profile = valid();
  Object.assign(profile.respuestas, { demo: 'true', estado_verificacion: 'Verificada', nivel_acreditacion: '100', 'Correo electrónico': 'otro@example.test' });
  const saved = parse(profile);
  assert.equal(saved.email, 'titular@example.test');
  assert.equal(saved.respuestas['Correo electrónico'], saved.email);
  assert.equal(saved.respuestas.demo, 'false');
  assert.equal(saved.respuestas.estado_verificacion, 'Pendiente');
  assert.equal(saved.respuestas.nivel_acreditacion, '0');
});

test('contraseñas, documentos y campos arbitrarios no llegan al perfil guardado', () => {
  const profile = valid();
  Object.assign(profile, { password: 'fixture-only', role: 'admin' });
  Object.assign(profile.respuestas, { Contraseña: 'fixture-only', 'Confirmar contraseña': 'fixture-only', documento: 'fixture-only', permisos: ['admin'] });
  const saved = parse(profile);
  assert.deepEqual(Object.keys(saved).sort(), ['email', 'nombre', 'respuestas', 'rol']);
  for (const key of ['Contraseña', 'Confirmar contraseña', 'documento', 'permisos']) assert.equal(key in saved.respuestas, false);
  assert.equal(JSON.stringify(saved).includes('fixture-only'), false);
});

test('rechaza perfiles incompletos, tipos incorrectos y cargas excesivas', () => {
  assert.equal(parse(valid(), ''), null);
  assert.equal(profileFromUser({ email: 'a@example.test', ligum_profile_json: '{' }), null);
  for (const [key, value] of [['categoria', 'Senior'], ['dias', [1]], ['Ubicación', {}], ['objetivos', Array(21).fill('x')]]) {
    const profile = valid(); profile.respuestas[key] = value; assert.equal(parse(profile), null);
  }
  const profile = valid(); profile.nombre = 'x'.repeat(501); assert.equal(parse(profile), null);
  assert.equal(profileFromUser({ email: 'a@example.test', ligum_profile_json: 'x'.repeat(16001) }), null);
});

test('conserva el cuestionario de liga y los consentimientos existentes', () => {
  const profile = valid(); profile.rol = 'liga'; profile.respuestas.modelo = 'Varias competencias';
  profile.respuestas.aceptacion_fecha = '2026-10-28T00:00:00.000Z';
  profile.respuestas.cuestionario_version = '1';
  assert.equal(parse(profile).respuestas.cuestionario_version, '1');
  delete profile.respuestas.modelo; assert.equal(parse(profile), null);
});

function accountHarness(demo) {
  const writes = [];
  let reads = 0;
  const dependencies = {
    '../store/useAuthStore': { useAuthStore: { getState: () => ({ perfil: { respuestas: { demo: demo ? 'true' : 'false' } } }) } },
    './profile': { profileFromUser },
    './supabase': { supabase: {
      auth: {
        getUser: async () => { reads++; return { data: { user: { id: 'u1', email: 'titular@example.test' } }, error: null }; },
        updateUser: async ({ data }) => { writes.push(data); return { data: { user: { id: 'u1', email: 'titular@example.test', user_metadata: data } }, error: null }; },
      },
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'u1' }, error: null }) }) }),
        update: () => ({ eq: async () => ({ error: null }) }),
        insert: async () => ({ error: null }),
      }),
    } },
  };
  const source = readFileSync(new URL('../lib/account.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {}, require: (name) => { assert.ok(name in dependencies, name); return dependencies[name]; } };
  vm.runInNewContext(compiled, context);
  return { saveAccount: context.exports.saveAccount, writes, readCount: () => reads };
}

test('la demo no consulta ni modifica cuentas reales al intentar guardar un perfil', async () => {
  const account = accountHarness(true);
  await assert.rejects(account.saveAccount(valid()), /demo/);
  assert.equal(account.readCount(), 0); assert.equal(account.writes.length, 0);
});

test('el dato enviado a updateUser ya está filtrado y ligado al titular', async () => {
  const account = accountHarness(false);
  const profile = valid(); profile.respuestas.Contraseña = 'fixture-only';
  await account.saveAccount(profile);
  const stored = JSON.parse(account.writes[0].ligum_profile_json);
  assert.equal(stored.email, 'titular@example.test');
  assert.equal(JSON.stringify(stored).includes('fixture-only'), false);
});

function sessionHarness({ storageFailure = false, native = false } = {}) {
  const calls = [];
  const resetStore = (label) => ({ getInitialState: () => ({ clean: true }), setState: () => calls.push(label) });
  const dependencies = {
    '@react-native-async-storage/async-storage': { removeItem: async () => { calls.push('pending-role'); if (storageFailure) throw Error('storage'); } },
    'react-native': { Platform: { OS: native ? 'ios' : 'web' } },
    '../store/useAuthStore': { useAuthStore: { getState: () => ({ logout: () => calls.push('auth-reset') }) } },
    '../store/useEquipoStore': { useEquipoStore: resetStore('team-reset') },
    '../store/useSocialStore': { useSocialStore: resetStore('social-reset') },
    './media': { removeAllMyPhotos: async () => { calls.push('photos-removed'); } },
    './supabase': { isSupabaseConfigured: true, supabase: {
      auth: { signOut: async (options) => { calls.push(['server-signout', options.scope]); return { error: null }; } },
      rpc: async (name) => { calls.push(['rpc', name]); return { error: null }; },
    } },
  };
  const source = readFileSync(new URL('../lib/session.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  const context = { exports: {}, require: (name) => { assert.ok(name in dependencies, name); return dependencies[name]; }, window: { location: { origin: 'https://ligum.example.test', assign: (url) => calls.push(['redirect', url]) } } };
  vm.runInNewContext(compiled, context);
  return { calls, endSession: context.exports.endSession, clearLocalSession: context.exports.clearLocalSession, deleteMyAccount: context.exports.deleteMyAccount };
}

test('cerrar sesión borra identidad y borradores antes del cierre del proveedor', async () => {
  const { calls, endSession } = sessionHarness(); await endSession();
  assert.deepEqual(calls.slice(0, 3), ['auth-reset', 'team-reset', 'social-reset']);
  assert.deepEqual(calls.at(-2), ['server-signout', 'local']);
  assert.deepEqual(calls.at(-1), ['redirect', 'https://ligum.example.test/auth/login']);
});

test('un fallo del almacenamiento local no omite el cierre de sesión en el servidor', async () => {
  const { calls, endSession } = sessionHarness({ storageFailure: true });
  await assert.rejects(endSession());
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'server-signout'));
  assert.equal(calls.at(-1)[0], 'redirect');
});

test('la demo puede reiniciar los datos locales sin invocar un proveedor', () => {
  const { calls, clearLocalSession } = sessionHarness(); clearLocalSession();
  assert.deepEqual(calls, ['auth-reset', 'team-reset', 'social-reset']);
});

test('el cierre nativo también cierra la sesión en el servidor', async () => {
  const { calls, endSession } = sessionHarness({ native: true }); await endSession();
  assert.deepEqual(calls.at(-1), ['server-signout', 'local']);
  assert.equal(calls.some((call) => Array.isArray(call) && call[0] === 'redirect'), false);
});

function recoveryHarness({ updateError = null } = {}) {
  const calls = [];
  const dependencies = {
    'expo-linking': { createURL: (path) => `ligum://${path}` },
    'react-native': { Platform: { OS: 'web' } },
    './supabase': { supabase: { auth: {
      resetPasswordForEmail: async (email, options) => { calls.push(['reset', email, options.redirectTo]); return { error: null }; },
      updateUser: async (attrs) => { calls.push(['update', Object.keys(attrs)]); return { error: updateError }; },
      signOut: async (options) => { calls.push(['signout', options.scope]); return { error: null }; },
    } } },
  };
  const source = readFileSync(new URL('../lib/passwordRecovery.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  const context = { exports: {}, URL, URLSearchParams, require: (name) => { assert.ok(name in dependencies, name); return dependencies[name]; }, window: { location: { origin: 'https://ligum.example.test' } } };
  vm.runInNewContext(compiled, context);
  return { calls, ...context.exports };
}

test('la recuperación vuelve al callback del propio sitio y normaliza el correo', async () => {
  const { calls, requestPasswordReset } = recoveryHarness();
  await requestPasswordReset('  Titular@Example.Test ');
  assert.deepEqual(calls, [['reset', 'titular@example.test', 'https://ligum.example.test/auth/callback']]);
});

test('solo los enlaces marcados como recuperación abren la pantalla de contraseña nueva', () => {
  const { isRecoveryUrl } = recoveryHarness();
  assert.equal(isRecoveryUrl('https://ligum.example.test/auth/callback#access_token=a&refresh_token=b&type=recovery'), true);
  assert.equal(isRecoveryUrl('https://ligum.example.test/auth/callback?type=recovery&code=x'), true);
  assert.equal(isRecoveryUrl('https://ligum.example.test/auth/callback#access_token=a&type=signup'), false);
  assert.equal(isRecoveryUrl('no es una url'), false);
  assert.equal(isRecoveryUrl(null), false);
});

test('la contraseña nueva exige largo mínimo y confirmación', () => {
  const { passwordProblem } = recoveryHarness();
  assert.match(passwordProblem('corta', 'corta'), /8 caracteres/);
  assert.match(passwordProblem('suficiente-1', 'suficiente-2'), /no coinciden/);
  assert.equal(passwordProblem('suficiente-1', 'suficiente-1'), '');
});

test('cambiar la contraseña solo envía la contraseña y cierra todas las sesiones', async () => {
  const { calls, setNewPassword } = recoveryHarness();
  await setNewPassword('suficiente-1');
  assert.deepEqual(calls, [['update', ['password']], ['signout', 'global']]);
});

test('si el cambio de contraseña falla no se cierra la sesión ni se informa éxito', async () => {
  const { calls, setNewPassword } = recoveryHarness({ updateError: Object.assign(new Error('same'), { code: 'same_password' }) });
  await assert.rejects(setNewPassword('suficiente-1'), /same/);
  assert.equal(calls.some((call) => call[0] === 'signout'), false);
});

function campeonatosHarness({ session = true } = {}) {
  const calls = [];
  const chain = (table) => {
    const q = { table, ops: [] };
    const self = new Proxy({}, { get: (_, op) => op === 'then'
      ? (resolve) => resolve({ data: [], error: null })
      : (...args) => { q.ops.push([op, ...args]); if (op === 'single') return Promise.resolve({ data: { id: 'e1', campeonato_id: 'c1', nombre: 'X', correo_cuenta: args[0] ?? null }, error: null }); return self; } });
    calls.push(q); return self;
  };
  const dependencies = { './supabase': { supabase: {
    auth: { getSession: async () => ({ data: { session: session ? {} : null } }) },
    from: chain,
    rpc: async (name) => { calls.push({ rpc: name }); return { data: [], error: null }; },
  } } };
  const source = readFileSync(new URL('../lib/campeonatos.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {}, require: (name) => { assert.ok(name in dependencies, name); return dependencies[name]; } };
  vm.runInNewContext(compiled, context);
  return { calls, ...context.exports };
}

test('los campeonatos exigen sesión y nunca envían el organizador desde el cliente', async () => {
  await assert.rejects(campeonatosHarness({ session: false }).loadEntries(), /Sesión requerida/);
  const { calls, createEntry } = campeonatosHarness();
  await createEntry({ kind: 'tournament', name: 'Copa', venue: 'Sede', modality: 'Fútbol 7', format: 'Liga', days: ['Lunes'] }).catch(() => {});
  const insert = calls[0].ops.find(([op]) => op === 'insert')[1];
  assert.equal(calls[0].table, 'campeonatos');
  assert.equal('organizador_id' in insert, false);
});

test('vincular la cuenta de un equipo normaliza el correo y permite quitar el vínculo', async () => {
  const { calls, linkClubAccount } = campeonatosHarness();
  await linkClubAccount('e1', '  Capitan@Equipo.CL ');
  await linkClubAccount('e1', '   ');
  const updates = calls.map((q) => q.ops.find(([op]) => op === 'update')[1]);
  assert.deepEqual(JSON.parse(JSON.stringify(updates)), [{ correo_cuenta: 'capitan@equipo.cl' }, { correo_cuenta: null }]);
});

test('los resultados del equipo vienen solo de la función protegida mis_resultados', async () => {
  const { calls, loadMyResults } = campeonatosHarness();
  assert.equal((await loadMyResults()).length, 0);
  assert.deepEqual(calls, [{ rpc: 'mis_resultados' }]);
});

async function loadMercadoPago() {
  const source = readFileSync(new URL('../supabase/functions/_shared/mercadopago.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context = { exports: {}, crypto: globalThis.crypto, TextEncoder, Uint8Array };
  vm.runInNewContext(compiled, context);
  return context.exports;
}
const pagoBase = () => ({ id: '0b6f6f2a-8f53-4c3e-9a51-7c1d2f4e5a6b', usuario_id: 'u1', plan: 'organizador', monto_clp: 19990, dias: 30, estado: 'pendiente', mp_payment_id: null, aplicado: false });

test('la firma del webhook de Mercado Pago se valida con HMAC y rechaza alteraciones', async () => {
  const mp = await loadMercadoPago();
  const { createHmac } = await import('node:crypto');
  const secret = 'clave-de-prueba', ts = '1704908010', requestId = 'req-123', dataId = '123456789';
  const v1 = createHmac('sha256', secret).update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest('hex');
  const ok = (overrides = {}) => mp.verifySignature({ secret, xSignature: `ts=${ts},v1=${v1}`, xRequestId: requestId, dataId, ...overrides });
  assert.equal(await ok(), true);
  assert.equal(await ok({ dataId: '123456780' }), false);
  assert.equal(await ok({ xRequestId: 'otra' }), false);
  assert.equal(await ok({ secret: 'otra-clave' }), false);
  assert.equal(await ok({ xSignature: `ts=${ts}` }), false);
  assert.equal(await ok({ xSignature: null }), false);
});

test('solo un pago aprobado en CLP, por el monto completo y con la referencia correcta activa el plan', async () => {
  const { evaluatePayment } = await loadMercadoPago();
  const ok = { id: 99, status: 'approved', external_reference: pagoBase().id, currency_id: 'CLP', transaction_amount: 19990 };
  assert.equal(evaluatePayment(ok, pagoBase()).action, 'apply');
  assert.equal(evaluatePayment({ ...ok, transaction_amount: 100 }, pagoBase()).action, 'update');
  assert.equal(evaluatePayment({ ...ok, currency_id: 'USD' }, pagoBase()).action, 'update');
  assert.equal(evaluatePayment({ ...ok, external_reference: 'otro' }, pagoBase()).action, 'ignore');
  assert.equal(evaluatePayment(ok, null).action, 'ignore');
  assert.equal(evaluatePayment(ok, { ...pagoBase(), aplicado: true, mp_payment_id: '99' }).reason, 'ya_aplicado');
  assert.equal(evaluatePayment(ok, { ...pagoBase(), mp_payment_id: '12' }).reason, 'otro_pago');
  assert.deepEqual({ ...evaluatePayment({ ...ok, status: 'rejected' }, pagoBase()) }, { action: 'update', estado: 'rejected' });
  assert.equal(evaluatePayment({ ...ok, status: 'inventado' }, pagoBase()).action, 'ignore');
});

test('la preferencia de pago usa el precio del servidor, CLP y vuelve al sitio', async () => {
  const { buildPreference, isCheckoutUrl } = await loadMercadoPago();
  const pref = buildPreference({ pago: { id: 'p1', monto_clp: 19990, plan: 'organizador' }, titulo: 'Plan', siteUrl: 'https://ligum.example.test', webhookUrl: 'https://x.supabase.co/functions/v1/mp-webhook' });
  assert.equal(pref.items[0].unit_price, 19990); assert.equal(pref.items[0].currency_id, 'CLP');
  assert.equal(pref.external_reference, 'p1');
  assert.equal(pref.back_urls.success, 'https://ligum.example.test/planes?pago=aprobado');
  assert.equal(isCheckoutUrl('https://www.mercadopago.cl/checkout/v1/redirect?pref_id=1'), true);
  assert.equal(isCheckoutUrl('https://mercadopago.cl.evil.test/'), false);
  assert.equal(isCheckoutUrl('javascript:alert(1)'), false);
});

function bloqueosHarness(uid = '11111111-1111-4111-8111-111111111111') {
  const calls = [];
  const chain = (table) => {
    const q = { table, ops: [] };
    const self = new Proxy({}, { get: (_, op) => op === 'then'
      ? (resolve) => resolve({ data: [], error: null })
      : (...args) => { q.ops.push([op, ...args]); return self; } });
    calls.push(q); return self;
  };
  const source = readFileSync(new URL('../lib/social.ts', import.meta.url), 'utf8');
  const social = { exports: {} };
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
    { exports: social.exports, require: () => ({ supabase: {} }) });
  const dependencies = {
    './supabase': { supabase: { auth: { getUser: async () => ({ data: { user: uid ? { id: uid } : null }, error: null }) }, from: chain } },
    './social': social.exports,
  };
  const compiled = ts.transpileModule(readFileSync(new URL('../lib/bloqueos.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {}, require: (name) => { assert.ok(name in dependencies, name); return dependencies[name]; } };
  vm.runInNewContext(compiled, context);
  return { calls, uid, ...context.exports };
}

test('bloquear usa la cuenta de la sesión, rechaza ids inválidos y no permite bloquearse a sí mismo', async () => {
  const other = '22222222-2222-4222-8222-222222222222';
  const { calls, uid, blockAccount, unblockAccount } = bloqueosHarness();
  await assert.rejects(blockAccount('@usuario'), /no válida/);
  await assert.rejects(blockAccount(uid), /propia cuenta/);
  await assert.rejects(bloqueosHarness(null).blockAccount(other), /Sesión requerida/);
  assert.equal(calls.length, 0);
  await blockAccount(other);
  const upsert = calls[0].ops.find(([op]) => op === 'upsert');
  assert.equal(calls[0].table, 'bloqueos');
  assert.deepEqual(JSON.parse(JSON.stringify(upsert[1])), { bloqueador_id: uid, bloqueado_id: other });
  await unblockAccount(other);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1].ops.filter(([op]) => op === 'eq'))), [['eq', 'bloqueador_id', uid], ['eq', 'bloqueado_id', other]]);
});

test('la migración de bloqueos aplica el bloqueo en ambos sentidos en publicaciones, comentarios, reacciones y seguidores', () => {
  const sql = readFileSync(new URL('../supabase/migrations/007_bloqueos.sql', import.meta.url), 'utf8');
  for (const policy of ['pub_select', 'com_select', 'seg_insert']) assert.match(sql, new RegExp(`create policy ${policy}[\\s\\S]*?bloqueo_con\\(`));
  for (const policy of ['com_insert', 'reac_insert']) assert.match(sql, new RegExp(`create policy ${policy}[\\s\\S]*?puede_interactuar\\(`));
  assert.match(sql, /b\.bloqueador_id = p_otro and b\.bloqueado_id = auth\.uid\(\)/);
  assert.match(sql, /check \(bloqueador_id <> bloqueado_id\)/);
  assert.match(sql, /revoke all on function public\.bloqueo_con\(uuid\) from public, anon;/);
});

async function loadPhotoUtils() {
  const source = readFileSync(new URL('../lib/photoUtils.ts', import.meta.url), 'utf8');
  const context = { exports: {} };
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, context);
  return context.exports;
}

test('las fotos respetan los límites de los buckets y solo se suben como JPEG, PNG o WebP', async () => {
  const u = await loadPhotoUtils();
  assert.equal(u.PHOTO_LIMIT_BYTES.avatar, 3145728);
  assert.equal(u.PHOTO_LIMIT_BYTES.portada, 5242880);
  assert.match(u.photoTooLargeMessage('portada'), /5 MB/);
  assert.equal(u.uploadMime('image/png'), 'image/png');
  for (const bad of ['image/heic', 'image/gif', 'image/svg+xml', 'text/html', null, undefined]) assert.equal(u.uploadMime(bad), 'image/jpeg');
  assert.equal(u.extensionFor('image/webp'), 'webp');
  assert.deepEqual({ ...u.fitWithin(4032, 3024, 1024) }, { width: 1024, height: 768 });
  assert.deepEqual({ ...u.fitWithin(300, 200, 1024) }, { width: 300, height: 200 });
  assert.deepEqual({ ...u.fitWithin(0, 10, 1024) }, { width: 0, height: 0 });
});

test('base64ToBytes decodifica igual que Buffer, con o sin prefijo data:', async () => {
  const u = await loadPhotoUtils();
  const raw = Buffer.from(Array.from({ length: 1000 }, (_, i) => (i * 37) % 256));
  for (const cut of [1000, 999, 998]) {
    const b64 = raw.subarray(0, cut).toString('base64');
    assert.deepEqual(Buffer.from(u.base64ToBytes(b64)), raw.subarray(0, cut));
    assert.deepEqual(Buffer.from(u.base64ToBytes('data:image/jpeg;base64,' + b64)), raw.subarray(0, cut));
  }
});

test('eliminar la cuenta borra primero las fotos de Storage y después la cuenta', async () => {
  const { calls, deleteMyAccount } = sessionHarness();
  await deleteMyAccount();
  assert.deepEqual(calls.slice(0, 2), ['photos-removed', ['rpc', 'eliminar_mi_cuenta']]);
});

// ───── Postulaciones, plantel, moderación y textos legales ─────
function loadLib(file, dependencies, globals = {}) {
  const compiled = ts.transpileModule(readFileSync(new URL(`../lib/${file}`, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {}, require: (name) => { assert.ok(name in dependencies, name); return dependencies[name]; }, ...globals };
  vm.runInNewContext(compiled, context);
  return context.exports;
}
function fakeSupabase(uid, result = { data: [], error: null }) {
  const calls = [];
  const from = (table) => {
    const q = { table, ops: [] };
    const self = new Proxy({}, { get: (_, op) => op === 'then' ? (resolve) => resolve(result) : (...args) => { q.ops.push([op, ...args]); return self; } });
    calls.push(q); return self;
  };
  return { calls, supabase: { auth: { getUser: async () => ({ data: { user: uid ? { id: uid } : null }, error: null }) }, from, rpc: async (...args) => { calls.push({ rpc: args }); return { data: true, error: null }; } } };
}
const socialLib = () => loadLib('social.ts', { './supabase': { supabase: {} } });

test('postular valida liga y mensaje, usa la cuenta de la sesión y no envía estado ni fechas', async () => {
  const uid = '11111111-1111-4111-8111-111111111111', liga = '22222222-2222-4222-8222-222222222222';
  const fake = fakeSupabase(uid);
  const { postular, safeSearch } = loadLib('ligas.ts', { './supabase': fake, './social': socialLib() });
  await assert.rejects(postular('no-uuid', 'Hola liga, queremos jugar'), /no válida/);
  await assert.rejects(postular(liga, '  corto  '), /al menos 10/);
  assert.equal(fake.calls.length, 0);
  await postular(liga, `  ${'x'.repeat(600)}  `);
  const insert = fake.calls[0].ops.find(([op]) => op === 'insert')[1];
  assert.deepEqual(Object.keys(insert).sort(), ['equipo_id', 'liga_id', 'mensaje']);
  assert.equal(insert.equipo_id, uid); assert.equal(insert.mensaje.length, 500);
  assert.equal(safeSearch('a%b_c*,d(e).f"g\'h\\'), 'a b c d e f g h');
});

test('el plantel solo guarda nombre, posición y número válidos', async () => {
  const uid = '11111111-1111-4111-8111-111111111111';
  const fake = fakeSupabase(uid);
  const { addJugador, validarJugador } = loadLib('plantel.ts', { './supabase': fake });
  assert.match(validarJugador('A', ''), /2 a 80/);
  assert.match(validarJugador('Juan Pérez', '100'), /0 a 99/);
  assert.equal(validarJugador('Juan Pérez', '9'), '');
  await assert.rejects(addJugador('  ', null, ''), /nombre/);
  await addJugador('  Juan   Pérez ', 'Arquero', '1');
  const insert = fake.calls[0].ops.find(([op]) => op === 'insert')[1];
  assert.deepEqual(JSON.parse(JSON.stringify(insert)), { equipo_id: uid, nombre: 'Juan Pérez', posicion: 'Arquero', numero: 1 });
});

test('la solicitud de verificación no pide documentos y va como reporte propio', async () => {
  const uid = '11111111-1111-4111-8111-111111111111';
  const fake = fakeSupabase(uid, { data: null, error: null });
  const react = { useEffect: () => undefined, useState: (v) => [v, () => undefined] };
  const { solicitarVerificacion } = loadLib('moderacion.ts', { react, './supabase': fake, './social': socialLib() });
  await solicitarVerificacion('instagram.com/miliga');
  const insert = fake.calls[0].ops.find(([op]) => op === 'insert')[1];
  assert.equal(fake.calls[0].table, 'reportes');
  assert.equal(insert.tipo, 'verificacion'); assert.equal(insert.reportante_id, uid); assert.equal(insert.objetivo_id, uid);
});

test('la migración 009 protege administración, contactos y plan', () => {
  const sql = readFileSync(new URL('../supabase/migrations/009_postulaciones_moderacion_plantel.sql', import.meta.url), 'utf8');
  assert.match(sql, /alter table public\.administradores enable row level security/);
  assert.doesNotMatch(sql, /create policy [a-z_]+ on public\.administradores/);
  assert.match(sql, /new\.plan is distinct from old\.plan/);
  assert.match(sql, /p\.estado = 'aceptada' and auth\.uid\(\) in \(p\.liga_id, p\.equipo_id\)/);
  assert.match(sql, /revoke all on function public\.contacto_postulacion\(uuid\) from public, anon;/);
  assert.match(sql, /create policy plantel_propio[\s\S]*?equipo_id = \(select auth\.uid\(\)\)/);
  assert.match(sql, /raise exception 'Solo se puede ocultar o mostrar el contenido'/);
});

test('el registro guarda la declaración de mayoría de edad', () => {
  const profile = valid(); profile.respuestas.mayor_de_edad = 'true';
  assert.equal(parse(profile).respuestas.mayor_de_edad, 'true');
});

test('los textos legales no publican RUT ni domicilio particular', () => {
  for (const file of ['docs/legal/POLITICA_PRIVACIDAD_BORRADOR.md', 'docs/legal/TERMINOS_DE_USO_BORRADOR.md', 'lib/legalDocs.ts']) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /\b\d{1,2}\.\d{3}\.\d{3}-[\dkK]\b/, file);
    assert.doesNotMatch(text, /Club de Campo|Vitacura/, file);
  }
});

async function loadDidit() {
  const source = readFileSync(new URL('../supabase/functions/_shared/didit.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context = { exports: {}, crypto: globalThis.crypto, TextEncoder, Uint8Array, URL, JSON, Number, Math, Object, Array };
  vm.runInNewContext(compiled, context);
  return context.exports;
}

test('el webhook de Didit exige firma válida y timestamp reciente', async () => {
  const didit = await loadDidit();
  const { createHmac } = await import('node:crypto');
  const secret = 'secreto-prueba', now = 1774970000;
  const rawBody = JSON.stringify({ webhook_type: 'status.updated', status: 'Approved', session_id: '11111111-2222-3333-4444-555555555555', vendor_data: 'u1', timestamp: now, name: 'José' });
  const raw = createHmac('sha256', secret).update(rawBody).digest('hex');
  const sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
  const v2 = createHmac('sha256', secret).update(JSON.stringify(sorted(JSON.parse(rawBody)))).digest('hex');
  const headers = (h) => ({ get: (name) => h[name] ?? null });
  const check = (h, body = rawBody, nowSeconds = now) => didit.verifyDiditSignature({ secret, rawBody: body, headers: headers(h), nowSeconds });
  assert.equal(await check({ 'x-timestamp': String(now), 'x-signature': raw }), true);
  assert.equal(await check({ 'x-timestamp': String(now), 'x-signature-v2': v2 }), true);
  assert.equal(await check({ 'x-timestamp': String(now), 'x-signature-v2-previous': v2, 'x-signature-v2': 'f'.repeat(64) }), true);
  assert.equal(await check({ 'x-timestamp': String(now), 'x-signature': raw }, rawBody.replace('Approved', 'Declined')), false);
  assert.equal(await check({ 'x-timestamp': String(now - 301), 'x-signature': raw }), false);
  assert.equal(await check({ 'x-signature': raw }), false);
  assert.equal(await check({ 'x-timestamp': String(now) }), false);
  assert.equal(await didit.verifyDiditSignature({ secret: '', rawBody, headers: headers({ 'x-timestamp': String(now), 'x-signature': raw }), nowSeconds: now }), false);
  assert.equal(await check({ 'x-timestamp': String(now), 'x-signature': createHmac('sha256', 'otra').update(rawBody).digest('hex') }), false);
});

test('Didit: estados exactos, URL del flujo y datos mínimos en la sesión', async () => {
  const didit = await loadDidit();
  assert.equal(didit.mapStatus('Approved'), 'aprobada');
  assert.equal(didit.mapStatus('approved'), null);
  assert.equal(didit.mapStatus('Kyc Expired'), 'expirada');
  assert.equal(didit.mapStatus('In Review'), 'en_revision');
  assert.equal(didit.isDiditUrl('https://verify.didit.me/session/abc'), true);
  assert.equal(didit.isDiditUrl('https://didit.me.evil.test/'), false);
  assert.equal(didit.isDiditUrl('http://verify.didit.me/'), false);
  assert.equal(didit.isSessionId("abc'; drop table"), false);
  const body = didit.buildSession({ workflowId: 'wf', usuarioId: 'u1', siteUrl: 'https://ligum.netlify.app' });
  assert.deepEqual(Object.keys(body).sort(), ['callback', 'language', 'vendor_data', 'workflow_id']);
  assert.equal(body.vendor_data, 'u1');
});

test('migración 011: Ligum guarda solo id de sesión y estado, sin escritura desde la app', () => {
  const sql = readFileSync(new URL('../supabase/migrations/011_verificacion_identidad.sql', import.meta.url), 'utf8');
  const columns = sql.match(/create table[\s\S]*?\n\);/)[0];
  assert.doesNotMatch(columns, /foto|imagen|image|documento|rut|selfie|numero/i);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke insert, update, delete on public\.verificaciones_identidad from anon, authenticated/);
  assert.doesNotMatch(sql, /for (insert|update|delete)/);
});

test('ingreso social: solo proveedores activados, redirección propia y sesión desde la URL', async () => {
  const calls = [];
  const storage = {};
  const fakeSupabase = { supabase: { auth: {
    signInWithOAuth: async (args) => { calls.push(args); return { data: { url: 'https://qdchcrcpshmmkmohfgxt.supabase.co/auth/v1/authorize?provider=' + args.provider }, error: null }; },
    exchangeCodeForSession: async (code) => ({ data: { session: { code } }, error: null }),
    setSession: async (s) => ({ data: { session: s }, error: null }),
  } } };
  const deps = {
    './supabase': fakeSupabase,
    '../store/useAuthStore': {},
    '@react-native-async-storage/async-storage': { __esModule: true, default: { setItem: async (k, v) => { storage[k] = v; }, getItem: async (k) => storage[k] ?? null } },
    'expo-linking': { createURL: (p) => 'ligum://' + p },
    'expo-web-browser': { maybeCompleteAuthSession: () => {}, openAuthSessionAsync: async () => ({ type: 'success', url: 'ligum://auth/callback?code=abc' }) },
    'react-native': { Platform: { OS: 'ios' } },
  };
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://qdchcrcpshmmkmohfgxt.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'clave-publica-de-prueba';
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ external: { google: false, facebook: true, apple: true } }) });
  try {
    const social = loadLib('socialAuth.ts', deps, { process, fetch: (...a) => globalThis.fetch(...a), URL, URLSearchParams });
    assert.deepEqual({ ...(await social.enabledSocialProviders()) }, { google: false, facebook: true });
    await assert.rejects(social.startSocialAuth('google', 'liga'), /todavía no está activado/);
    await assert.rejects(social.startSocialAuth('apple', 'liga'), /todavía no está activado/);
    assert.equal(calls.length, 0);
    const session = await social.startSocialAuth('facebook', 'liga');
    assert.equal(session.code, 'abc');
    assert.equal(calls[0].options.redirectTo, 'ligum://auth/callback');
    assert.equal(calls[0].options.skipBrowserRedirect, true);
    assert.equal(await social.getPendingSocialRole(), 'liga');
    await assert.rejects(social.createSessionFromUrl('ligum://auth/callback?error_description=Acceso%20cancelado'), /Acceso cancelado/);
  } finally { globalThis.fetch = realFetch; }
});

test('invitación al plantel: el jugador se suma sin cuenta y solo con nombre, posición y número', async () => {
  const rpcs = [];
  const fake = { supabase: { rpc: async (fn, args) => { rpcs.push([fn, args]); return fn === 'unirse_plantel' && args.p_codigo === 'f'.repeat(32) ? { data: null, error: { message: 'invitacion_invalida' } } : { data: fn === 'invitacion_plantel' ? 'a'.repeat(32) : 'Club Uno', error: null }; } } };
  const { unirsePlantel, verInvitacion, obtenerInvitacion, esCodigoInvitacion } = loadLib('plantel.ts', { './supabase': fake });
  assert.equal(esCodigoInvitacion('a'.repeat(32)), true);
  assert.equal(esCodigoInvitacion("x' or 1=1"), false);
  assert.equal(await verInvitacion('corto'), null);
  assert.equal(rpcs.length, 0);
  await assert.rejects(unirsePlantel('a'.repeat(32), 'A', null, ''), /2 a 80/);
  assert.equal(rpcs.length, 0);
  assert.equal(await unirsePlantel('a'.repeat(32), '  Diego   Rojas ', 'Delantero', '9'), 'Club Uno');
  assert.deepEqual(JSON.parse(JSON.stringify(rpcs[0])), ['unirse_plantel', { p_codigo: 'a'.repeat(32), p_nombre: 'Diego Rojas', p_posicion: 'Delantero', p_numero: 9 }]);
  await assert.rejects(unirsePlantel('f'.repeat(32), 'Ana Pérez', null, ''), /ya no sirve/);
  assert.equal(await obtenerInvitacion(true), 'a'.repeat(32));
  assert.deepEqual(JSON.parse(JSON.stringify(rpcs.at(-1))), ['invitacion_plantel', { p_nuevo: true }]);
});

test('migraciones 012 y 013: enlace de invitación sin escritura directa y liga pública sin datos privados', () => {
  const sql = readFileSync(new URL('../supabase/migrations/012_invitaciones.sql', import.meta.url), 'utf8');
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke insert, update, delete on public\.invitaciones_plantel from anon, authenticated/);
  assert.match(sql, /rol = 'club' and not suspendido/);
  assert.match(sql, /revoke all on function public\.invitacion_plantel\(boolean\) from public, anon/);
  assert.match(sql, /interval '1 hour'\) >= 25/);
  assert.doesNotMatch(sql.replace(/--.*$/gm, ''), /\brut\b|telefono|email|nacimiento/i);
  const pub = readFileSync(new URL('../supabase/migrations/013_liga_publica.sql', import.meta.url), 'utf8');
  assert.doesNotMatch(pub, /grant (select|insert|update|delete)/i);
});
