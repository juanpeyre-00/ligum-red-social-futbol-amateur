// Inicia una verificación de identidad con Didit para la cuenta con sesión y devuelve el enlace del flujo de Didit.
// Ligum no recibe ni guarda fotos ni números de documento: solo el id de sesión y su estado.
// Secretos (los ingresa el dueño en Supabase > Edge Functions > Secrets):
//   DIDIT_API_KEY      API key de la aplicación de Didit (Developers > API keys)
//   DIDIT_WORKFLOW_ID  id del flujo de verificación creado en la consola de Didit
//   SITE_URL           opcional, por defecto https://ligum.netlify.app
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildSession, DIDIT_API, isDiditUrl, isSessionId, mapStatus } from '../_shared/didit.ts';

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

  const { data: perfil } = await admin.from('perfiles').select('id, verificado, suspendido').eq('id', auth.user.id).maybeSingle();
  if (!perfil || perfil.suspendido) return reply(403, { error: 'cuenta_no_habilitada' });
  if (perfil.verificado) return reply(409, { error: 'ya_verificada' });

  const apiKey = Deno.env.get('DIDIT_API_KEY');
  const workflowId = Deno.env.get('DIDIT_WORKFLOW_ID');
  if (!apiKey || !workflowId) return reply(503, { error: 'identidad_no_configurada' });

  // Cada verificación cuesta: máximo 3 intentos por cuenta cada 24 horas.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: recientes } = await admin.from('verificaciones_identidad').select('estado').eq('usuario_id', perfil.id).gte('created_at', since);
  if ((recientes ?? []).some((row) => row.estado === 'en_revision')) return reply(409, { error: 'en_revision' });
  if ((recientes ?? []).length >= 3) return reply(429, { error: 'demasiados_intentos' });

  const didit = await fetch(`${DIDIT_API}/v3/session/`, {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(buildSession({ workflowId, usuarioId: perfil.id, siteUrl: SITE_URL })),
  }).catch(() => null);
  const result = didit ? await didit.json().catch(() => null) : null;
  if (!didit?.ok || !isSessionId(result?.session_id) || !isDiditUrl(result?.url)) {
    console.error('didit-crear-sesion: Didit respondió', didit?.status);
    return reply(502, { error: 'proveedor_no_disponible' });
  }

  const { error } = await admin.from('verificaciones_identidad')
    .insert({ usuario_id: perfil.id, session_id: result.session_id, estado: mapStatus(result.status) ?? 'creada' });
  if (error) return reply(500, { error: 'no_se_pudo_registrar' });
  return reply(200, { url: result.url });
});
