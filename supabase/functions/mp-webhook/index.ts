// Recibe las notificaciones de Mercado Pago y activa el plan cuando el pago está aprobado.
// El estado se lee siempre desde la API de Mercado Pago; el cuerpo del aviso no se usa como fuente.
// Secretos: MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET (clave secreta de la sección Webhooks de Mercado Pago).
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { evaluatePayment, isUuid, MP_API, type MpPayment, type PagoRow, verifySignature } from '../_shared/mercadopago.ts';

function adminKey() {
  try { const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'); if (keys.default) return keys.default as string; } catch { /* legacy key below */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'metodo_no_permitido' });
  const url = new URL(req.url);
  const body = await req.json().catch(() => ({})) as { type?: string; action?: string; data?: { id?: string | number } };
  const type = body.type ?? url.searchParams.get('type') ?? url.searchParams.get('topic');
  const dataId = String(url.searchParams.get('data.id') ?? body.data?.id ?? url.searchParams.get('id') ?? '');
  // Otros avisos (merchant_order, pruebas) se aceptan para que Mercado Pago no reintente.
  if (type !== 'payment' || !/^\d{1,24}$/.test(dataId)) return reply(200, { ignorado: true });

  const secret = Deno.env.get('MP_WEBHOOK_SECRET');
  const accessToken = Deno.env.get('MP_ACCESS_TOKEN');
  if (!secret || !accessToken) return reply(503, { error: 'pagos_no_configurados' });
  const valid = await verifySignature({ secret, xSignature: req.headers.get('x-signature'), xRequestId: req.headers.get('x-request-id'), dataId });
  if (!valid) return reply(401, { error: 'firma_invalida' });

  const mp = await fetch(`${MP_API}/v1/payments/${dataId}`, { headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => null);
  if (!mp?.ok) return reply(502, { error: 'mercadopago_no_disponible' }); // Mercado Pago reintenta
  const payment = await mp.json() as MpPayment;
  if (!isUuid(payment.external_reference)) return reply(200, { ignorado: true });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, adminKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: pago, error } = await admin.from('pagos').select('id, usuario_id, plan, monto_clp, dias, estado, mp_payment_id, aplicado').eq('id', payment.external_reference).maybeSingle();
  if (error) return reply(500, { error: 'base_no_disponible' });

  const decision = evaluatePayment(payment, pago as PagoRow | null);
  if (decision.reason) console.log('mp-webhook', dataId, decision.action, decision.reason);
  if (decision.action === 'apply') {
    const { error: applyError } = await admin.rpc('aplicar_pago', { p_pago: pago!.id, p_mp_payment_id: String(payment.id) });
    if (applyError) return reply(500, { error: 'no_se_pudo_aplicar' });
  } else if (decision.action === 'update') {
    // Reembolsos y contracargos quedan registrados; el dueño decide si quita el plan.
    const { error: updateError } = await admin.from('pagos').update({ estado: decision.estado, mp_payment_id: String(payment.id) }).eq('id', pago!.id);
    if (updateError) return reply(500, { error: 'no_se_pudo_actualizar' });
  }
  return reply(200, { ok: true });
});
