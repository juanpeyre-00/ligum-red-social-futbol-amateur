// Recibe los avisos de Didit (evento status.updated) y actualiza el estado de la verificación.
// La firma se valida con DIDIT_WEBHOOK_SECRET y el estado se vuelve a leer desde la API de Didit:
// el cuerpo del aviso no se usa como fuente. Ligum guarda solo el estado, nunca imágenes ni datos del documento.
// Secretos: DIDIT_API_KEY y DIDIT_WEBHOOK_SECRET (signing secret del destino de webhook en la consola de Didit).
// Esta función se despliega sin verificación JWT: Didit no envía sesión de Supabase.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { DIDIT_API, isSessionId, mapStatus, verifyDiditSignature } from '../_shared/didit.ts';

function adminKey() {
  try { const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'); if (keys.default) return keys.default as string; } catch { /* legacy key below */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'metodo_no_permitido' });
  const secret = Deno.env.get('DIDIT_WEBHOOK_SECRET');
  const apiKey = Deno.env.get('DIDIT_API_KEY');
  if (!secret || !apiKey) return reply(503, { error: 'identidad_no_configurada' });

  const rawBody = await req.text();
  if (rawBody.length > 1_000_000) return reply(413, { error: 'demasiado_grande' });
  const valid = await verifyDiditSignature({ secret, rawBody, headers: req.headers, nowSeconds: Math.floor(Date.now() / 1000) });
  if (!valid) return reply(401, { error: 'firma_invalida' });

  const body = JSON.parse(rawBody) as { webhook_type?: string; session_id?: string };
  // Otros eventos (datos, usuarios, pruebas) se aceptan para que Didit no reintente.
  if (body.webhook_type !== 'status.updated' || !isSessionId(body.session_id)) return reply(200, { ignorado: true });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, adminKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: fila, error } = await admin.from('verificaciones_identidad').select('id, usuario_id, estado').eq('session_id', body.session_id).maybeSingle();
  if (error) return reply(500, { error: 'base_no_disponible' });
  if (!fila) return reply(200, { ignorado: true });

  const didit = await fetch(`${DIDIT_API}/v3/session/${encodeURIComponent(body.session_id)}/decision/`, { headers: { 'x-api-key': apiKey } }).catch(() => null);
  if (!didit?.ok) return reply(502, { error: 'proveedor_no_disponible' }); // Didit reintenta
  const decision = await didit.json().catch(() => null) as { status?: string; vendor_data?: string } | null;
  const estado = mapStatus(decision?.status);
  if (!estado) return reply(200, { ignorado: true });
  if (decision?.vendor_data && decision.vendor_data !== fila.usuario_id) {
    console.error('didit-webhook: vendor_data no coincide', body.session_id);
    return reply(200, { ignorado: true });
  }

  if (estado !== fila.estado) {
    const { error: updateError } = await admin.from('verificaciones_identidad').update({ estado, updated_at: new Date().toISOString() }).eq('id', fila.id);
    if (updateError) return reply(500, { error: 'no_se_pudo_actualizar' });
  }
  // Solo una aprobación da la insignia. Un rechazo no la quita: eso lo decide un administrador.
  if (estado === 'aprobada') {
    const { error: perfilError } = await admin.from('perfiles').update({ verificado: true }).eq('id', fila.usuario_id);
    if (perfilError) return reply(500, { error: 'no_se_pudo_verificar' });
  }
  return reply(200, { ok: true });
});
