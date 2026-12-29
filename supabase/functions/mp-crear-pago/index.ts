// Crea una preferencia de Checkout Pro para el plan pedido por la cuenta con sesión.
// Secretos (los ingresa el dueño en Supabase > Edge Functions > Secrets):
//   MP_ACCESS_TOKEN  access token de producción de Mercado Pago
//   SITE_URL         opcional, por defecto https://ligum.netlify.app
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildPreference, isCheckoutUrl, isPlan, MP_API } from '../_shared/mercadopago.ts';

const SITE_URL = (Deno.env.get('SITE_URL') ?? 'https://ligum.netlify.app').replace(/\/+$/, '');
const ORIGINS = new Set([SITE_URL, 'http://localhost:8081']);

function adminKey() {
  try { const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'); if (keys.default) return keys.default as string; } catch { /* legacy key below */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

function cors(req: Request) {
  const origin = req.headers.get('origin');
  return {
    'Access-Control-Allow-Origin': origin && ORIGINS.has(origin) ? origin : SITE_URL,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

Deno.serve(async (req) => {
  const headers = cors(req);
  const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers });
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply(405, { error: 'metodo_no_permitido' });
  const origin = req.headers.get('origin');
  if (origin && !ORIGINS.has(origin)) return reply(403, { error: 'origen_no_permitido' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, adminKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth, error: authError } = token ? await admin.auth.getUser(token) : { data: { user: null }, error: true };
  if (authError || !auth.user) return reply(401, { error: 'sesion_requerida' });

  const body = await req.json().catch(() => ({}));
  if (!isPlan(body?.plan)) return reply(400, { error: 'plan_invalido' });

  const [{ data: perfil }, { data: precio }] = await Promise.all([
    admin.from('perfiles').select('id, rol, suspendido').eq('id', auth.user.id).maybeSingle(),
    admin.from('planes_precios').select('plan, titulo, precio_clp, dias').eq('plan', body.plan).eq('activo', true).maybeSingle(),
  ]);
  if (!perfil || perfil.suspendido) return reply(403, { error: 'cuenta_no_habilitada' });
  if (body.plan === 'organizador' && perfil.rol !== 'liga') return reply(403, { error: 'solo_cuentas_de_liga' });
  if (!precio) return reply(409, { error: 'plan_no_disponible' });

  const accessToken = Deno.env.get('MP_ACCESS_TOKEN');
  if (!accessToken) return reply(503, { error: 'pagos_no_configurados' });

  // Freno simple contra abuso: máximo 5 intentos pendientes en 10 minutos.
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count } = await admin.from('pagos').select('id', { count: 'exact', head: true }).eq('usuario_id', perfil.id).eq('estado', 'pendiente').gte('created_at', since);
  if ((count ?? 0) >= 5) return reply(429, { error: 'demasiados_intentos' });

  const { data: pago, error: pagoError } = await admin.from('pagos')
    .insert({ usuario_id: perfil.id, plan: precio.plan, monto_clp: precio.precio_clp, dias: precio.dias }).select('id, plan, monto_clp').single();
  if (pagoError || !pago) return reply(500, { error: 'no_se_pudo_registrar' });

  const preference = buildPreference({ pago, titulo: precio.titulo, email: auth.user.email, siteUrl: SITE_URL, webhookUrl: `${Deno.env.get('SUPABASE_URL')}/functions/v1/mp-webhook` });
  const mp = await fetch(`${MP_API}/checkout/preferences`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': pago.id },
    body: JSON.stringify(preference),
  }).catch(() => null);
  const result = mp ? await mp.json().catch(() => null) : null;
  if (!mp?.ok || !isCheckoutUrl(result?.init_point)) {
    await admin.from('pagos').update({ estado: 'cancelled' }).eq('id', pago.id);
    console.error('mp-crear-pago: Mercado Pago respondió', mp?.status);
    return reply(502, { error: 'mercadopago_no_disponible' });
  }
  return reply(200, { url: result.init_point, pago_id: pago.id });
});
