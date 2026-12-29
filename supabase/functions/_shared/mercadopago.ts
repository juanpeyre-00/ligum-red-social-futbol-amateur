// Pure helpers for the Mercado Pago Edge Functions. No Deno or network APIs here,
// so scripts/security.test.mjs can test them in Node.

export type PlanPago = 'organizador' | 'premium';
export type PagoRow = { id: string; usuario_id: string; plan: PlanPago; monto_clp: number; dias: number; estado: string; mp_payment_id: string | null; aplicado: boolean };
export type MpPayment = { id?: number | string; status?: string; external_reference?: string | null; currency_id?: string; transaction_amount?: number };

export const MP_API = 'https://api.mercadopago.com';
const ESTADOS = new Set(['approved', 'authorized', 'in_process', 'in_mediation', 'rejected', 'cancelled', 'refunded', 'charged_back']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);
export const isPlan = (value: unknown): value is PlanPago => value === 'organizador' || value === 'premium';

// x-signature: "ts=1704908010,v1=618c8534..." (Mercado Pago webhooks).
export function parseSignature(header: string | null) {
  const parts = Object.fromEntries((header ?? '').split(',').map((part) => part.trim().split('=', 2)).filter((pair) => pair.length === 2));
  return parts.ts && parts.v1 ? { ts: parts.ts, v1: parts.v1.toLowerCase() } : null;
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Manifest documented by Mercado Pago: id:<data.id>;request-id:<x-request-id>;ts:<ts>;
export async function verifySignature({ secret, xSignature, xRequestId, dataId }: { secret: string; xSignature: string | null; xRequestId: string | null; dataId: string }) {
  const parsed = parseSignature(xSignature);
  if (!parsed || !secret) return false;
  let manifest = `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (xRequestId) manifest += `request-id:${xRequestId};`;
  manifest += `ts:${parsed.ts};`;
  return timingSafeEqual(await hmacHex(secret, manifest), parsed.v1);
}

// Decides what a verified payment (read back from the Mercado Pago API, never from
// the webhook body) does to our payment record.
export function evaluatePayment(payment: MpPayment, pago: PagoRow | null):
  { action: 'apply' | 'update' | 'ignore'; estado?: string; reason?: string } {
  if (!pago) return { action: 'ignore', reason: 'pago_desconocido' };
  if (payment.external_reference !== pago.id) return { action: 'ignore', reason: 'referencia_distinta' };
  const paymentId = payment.id == null ? '' : String(payment.id);
  if (!paymentId) return { action: 'ignore', reason: 'sin_id' };
  if (pago.mp_payment_id && pago.mp_payment_id !== paymentId) return { action: 'ignore', reason: 'otro_pago' };
  const estado = String(payment.status ?? '');
  if (!ESTADOS.has(estado)) return { action: 'ignore', reason: 'estado_desconocido' };
  if (estado === 'approved') {
    if (pago.aplicado) return { action: 'ignore', reason: 'ya_aplicado' };
    if (payment.currency_id !== 'CLP') return { action: 'update', estado: 'in_mediation', reason: 'moneda_distinta' };
    if (typeof payment.transaction_amount !== 'number' || payment.transaction_amount < pago.monto_clp) return { action: 'update', estado: 'in_mediation', reason: 'monto_insuficiente' };
    return { action: 'apply', estado };
  }
  return { action: 'update', estado };
}

export function buildPreference({ pago, titulo, email, siteUrl, webhookUrl }: { pago: Pick<PagoRow, 'id' | 'monto_clp' | 'plan'>; titulo: string; email?: string; siteUrl: string; webhookUrl: string }) {
  const back = (estado: string) => `${siteUrl}/planes?pago=${estado}`;
  return {
    items: [{ id: pago.plan, title: titulo, quantity: 1, unit_price: pago.monto_clp, currency_id: 'CLP' }],
    external_reference: pago.id,
    notification_url: webhookUrl,
    back_urls: { success: back('aprobado'), pending: back('pendiente'), failure: back('rechazado') },
    auto_return: 'approved',
    statement_descriptor: 'LIGUM',
    ...(email ? { payer: { email } } : {}),
  };
}

export const isCheckoutUrl = (value: unknown): value is string =>
  typeof value === 'string' && /^https:\/\/(www\.|sandbox\.)?mercadopago\.(cl|com)\//.test(value);
