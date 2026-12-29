import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { base64ToBytes, extensionFor, fitWithin, PHOTO_LIMIT_BYTES, PHOTO_MAX_SIDE, PhotoKind, photoTooLargeMessage, uploadMime } from './photoUtils';
import { supabase } from './supabase';

export type MiPerfilRow = { id: string; plan: string; avatar_url: string | null; portada_url: string | null; pausado: boolean };
const BUCKET: Record<PhotoKind, string> = { avatar: 'avatars', portada: 'portadas' };
const COLUMN: Record<PhotoKind, 'avatar_url' | 'portada_url'> = { avatar: 'avatar_url', portada: 'portada_url' };

export function useMiPerfilRow(enabled: boolean) {
  const [row, setRow] = useState<MiPerfilRow | null>(null);
  const reload = useCallback(async () => {
    if (!enabled) return;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { data } = await supabase.from('perfiles').select('id,plan,avatar_url,portada_url,pausado').eq('id', auth.user.id).maybeSingle();
    if (data) setRow(data as MiPerfilRow);
  }, [enabled]);
  useEffect(() => { reload(); }, [reload]);
  return { row, reload };
}

export type PhotoSource = 'library' | 'camera';

const isWeb = Platform.OS === 'web';

/** ¿Tiene sentido ofrecer "Tomar foto"? En la web solo en pantallas táctiles (en escritorio abriría el mismo selector de archivos). */
export function cameraAvailable() {
  if (!isWeb) return true;
  return typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
}

/** En la web: re-codifica con canvas. Quita los metadatos EXIF (incluida la ubicación GPS) y limita el tamaño. */
async function webBytes(asset: ImagePicker.ImagePickerAsset, kind: PhotoKind): Promise<{ body: Blob; mime: string }> {
  const source = asset.file ?? await (await fetch(asset.uri)).blob();
  const url = URL.createObjectURL(source);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No pudimos leer esa imagen. Usa una foto JPG, PNG o WebP.'));
      el.src = url;
    });
    const size = fitWithin(img.naturalWidth, img.naturalHeight, PHOTO_MAX_SIDE[kind]);
    const canvas = document.createElement('canvas');
    canvas.width = size.width; canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx || !size.width) throw new Error('No pudimos leer esa imagen.');
    // PNG conserva la transparencia de escudos y logos; el resto va como JPEG.
    const mime = uploadMime(source.type) === 'image/png' ? 'image/png' : 'image/jpeg';
    if (mime === 'image/jpeg') { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, size.width, size.height); }
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
    let body = await encode(mime);
    if (body && mime === 'image/png' && body.size > PHOTO_LIMIT_BYTES[kind]) return { body: (await encode('image/jpeg')) ?? body, mime: 'image/jpeg' };
    if (!body) throw new Error('No pudimos preparar la imagen.');
    return { body, mime };
  } finally { URL.revokeObjectURL(url); }
}

/**
 * Abre la galería o la cámara, sube la foto a la carpeta propia y guarda la URL en el perfil.
 * Devuelve false si la persona cancela. Nunca se usa para documentos de identidad.
 */
export async function pickAndUpload(kind: PhotoKind, source: PhotoSource = 'library') {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'], allowsEditing: true, aspect: kind === 'avatar' ? [1, 1] : [3, 1],
    quality: 0.7, exif: false, base64: !isWeb,
  };
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error(permission.canAskAgain
        ? 'Necesitamos permiso para usar la cámara. Inténtalo de nuevo y elige "Permitir".'
        : 'Ligum no tiene permiso para usar la cámara. Actívalo en los ajustes del teléfono o elige una foto de la galería.');
    }
  }
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.length) return false;
  const asset = result.assets[0];
  if (asset.type && asset.type !== 'image') throw new Error('Elige una foto (no un video).');

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Sesión requerida');
  const uid = auth.user.id;

  let body: Blob | Uint8Array; let mime: string;
  if (isWeb) ({ body, mime } = await webBytes(asset, kind));
  else {
    if (!asset.base64) throw new Error('No pudimos leer la foto. Inténtalo nuevamente.');
    // Con recorte y calidad < 1 el selector entrega JPEG re-codificado (sin EXIF: exif=false).
    mime = uploadMime(asset.mimeType);
    body = base64ToBytes(asset.base64);
  }
  const bytes = body instanceof Uint8Array ? body.byteLength : body.size;
  if (bytes > PHOTO_LIMIT_BYTES[kind]) throw new Error(photoTooLargeMessage(kind));

  const name = `${kind}-${Date.now()}.${extensionFor(mime)}`;
  const { error } = await supabase.storage.from(BUCKET[kind]).upload(`${uid}/${name}`, body, { contentType: mime, upsert: false });
  if (error) throw new Error('No pudimos subir la foto. Revisa tu conexión e inténtalo nuevamente.');
  const url = supabase.storage.from(BUCKET[kind]).getPublicUrl(`${uid}/${name}`).data.publicUrl;
  const { error: upError } = await supabase.from('perfiles').update({ [COLUMN[kind]]: url }).eq('id', uid);
  if (upError) {
    await supabase.storage.from(BUCKET[kind]).remove([`${uid}/${name}`]);
    throw new Error('No pudimos guardar la foto en tu perfil.');
  }
  // La foto anterior deja de estar publicada.
  await removeFiles(kind, uid, name).catch(() => {});
  return true;
}

/** Borra mis archivos de un tipo, salvo `keep`. */
async function removeFiles(kind: PhotoKind, uid: string, keep?: string) {
  const { data: files, error } = await supabase.storage.from(BUCKET[kind]).list(uid, { limit: 100 });
  if (error) throw error;
  const paths = (files ?? []).filter((f) => f.name.startsWith(kind) && f.name !== keep).map((f) => `${uid}/${f.name}`);
  if (paths.length) {
    const { error: rmError } = await supabase.storage.from(BUCKET[kind]).remove(paths);
    if (rmError) throw rmError;
  }
}

export async function removePhoto(kind: PhotoKind) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Sesión requerida');
  const { error } = await supabase.from('perfiles').update({ [COLUMN[kind]]: null }).eq('id', auth.user.id);
  if (error) throw error;
  await removeFiles(kind, auth.user.id);
}

/** Antes de eliminar la cuenta: borra todas mis fotos (Storage no se borra en cascada). */
export async function removeAllMyPhotos() {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await Promise.all((['avatar', 'portada'] as const).map((kind) => removeFiles(kind, auth.user!.id)));
}

export async function setPaused(paused: boolean) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Sesión requerida');
  const { error } = await supabase.from('perfiles').update({ pausado: paused }).eq('id', auth.user.id);
  if (error) throw error;
}

// Feedback táctil al tocar (vibración corta en móviles que lo permiten).
export function clickFeedback() {
  try { if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(8); } catch {}
}
