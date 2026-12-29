// Utilidades puras para preparar fotos de perfil (sin dependencias de React Native).

export type PhotoKind = 'avatar' | 'portada';

/** Límites iguales a los de los buckets en Supabase (migración 004). */
export const PHOTO_LIMIT_BYTES: Record<PhotoKind, number> = { avatar: 3 * 1024 * 1024, portada: 5 * 1024 * 1024 };
/** Lado mayor máximo al re-codificar en la web. */
export const PHOTO_MAX_SIDE: Record<PhotoKind, number> = { avatar: 1024, portada: 2048 };
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function photoTooLargeMessage(kind: PhotoKind) {
  return `La imagen es muy pesada. Elige una de menos de ${PHOTO_LIMIT_BYTES[kind] / 1024 / 1024} MB.`;
}

/** Escala (w, h) para que el lado mayor no supere max, sin agrandar. */
export function fitWithin(width: number, height: number, max: number) {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Tipo MIME a usar: los permitidos se respetan; cualquier otro (o desconocido) se trata como JPEG re-codificado. */
export function uploadMime(mime: string | null | undefined): (typeof ALLOWED_MIME)[number] {
  return (ALLOWED_MIME as readonly string[]).includes(mime ?? '') ? (mime as (typeof ALLOWED_MIME)[number]) : 'image/jpeg';
}

export const extensionFor = (mime: string) => (mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg');

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Decodifica base64 (con o sin prefijo data:) a bytes. */
export function base64ToBytes(input: string): Uint8Array {
  const clean = input.replace(/^data:[^,]*,/, '').replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0, bits = 0, index = 0;
  for (const char of clean) {
    buffer = ((buffer << 6) | B64.indexOf(char)) & 0xffffff;
    bits += 6;
    if (bits >= 8) { bits -= 8; out[index++] = (buffer >> bits) & 0xff; }
  }
  return out.subarray(0, index);
}

