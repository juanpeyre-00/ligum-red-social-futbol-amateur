// Pure helpers for the Didit Edge Functions. No Deno or network APIs here,
// so scripts/security.test.mjs can test them in Node.
// Docs: https://docs.didit.me/integration/webhooks (X-Signature / X-Signature-V2, X-Timestamp).

export const DIDIT_API = 'https://verification.didit.me';

export type EstadoIdentidad = 'creada' | 'en_curso' | 'en_revision' | 'aprobada' | 'rechazada' | 'abandonada' | 'expirada';

const SESSION_ID = /^[A-Za-z0-9-]{8,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isSessionId = (value: unknown): value is string => typeof value === 'string' && SESSION_ID.test(value);
export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);

/** Didit's hosted flow lives on *.didit.me over HTTPS. */
export function isDiditUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'didit.me' || url.hostname.endsWith('.didit.me'));
  } catch { return false; }
}

/** Exact, case-sensitive Didit status labels → our stored state. Unknown labels map to null. */
export function mapStatus(status: unknown): EstadoIdentidad | null {
  switch (status) {
    case 'Not Started': return 'creada';
    case 'In Progress': case 'Resubmitted': case 'Awaiting User': return 'en_curso';
    case 'In Review': return 'en_revision';
    case 'Approved': return 'aprobada';
    case 'Declined': return 'rechazada';
    case 'Abandoned': return 'abandonada';
    case 'Expired': case 'Kyc Expired': return 'expirada';
    default: return null;
  }
}

// Didit: whole-valued floats are serialised as ints; keys sorted; compact; Unicode unescaped.
function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value as Record<string, unknown>).sort().map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]));
  }
  return value;
}
export const canonicalJson = (value: unknown) => JSON.stringify(sortKeys(value));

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

type Headers = { get(name: string): string | null };

/**
 * Accepts a delivery when X-Timestamp is within 5 minutes and either X-Signature (raw bytes)
 * or X-Signature-V2 (canonical JSON) matches, also with the -Previous headers during a secret rotation.
 */
export async function verifyDiditSignature({ secret, rawBody, headers, nowSeconds }: { secret: string; rawBody: string; headers: Headers; nowSeconds: number }) {
  if (!secret) return false;
  const ts = Number(headers.get('x-timestamp'));
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > 300) return false;
  let parsed: unknown;
  try { parsed = JSON.parse(rawBody); } catch { return false; }
  const raw = await hmacHex(secret, rawBody);
  const v2 = await hmacHex(secret, canonicalJson(parsed));
  const candidates: Array<[string, string]> = [
    ['x-signature', raw], ['x-signature-previous', raw],
    ['x-signature-v2', v2], ['x-signature-v2-previous', v2],
  ];
  return candidates.some(([header, expected]) => {
    const value = headers.get(header)?.trim().toLowerCase();
    return !!value && timingSafeEqual(value, expected);
  });
}

/** Body for POST /v3/session/. vendor_data carries only the Ligum user id. */
export function buildSession({ workflowId, usuarioId, siteUrl }: { workflowId: string; usuarioId: string; siteUrl: string }) {
  return { workflow_id: workflowId, vendor_data: usuarioId, callback: `${siteUrl}/seguridad/verificacion?identidad=volver`, language: 'es' };
}
