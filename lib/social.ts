import { supabase } from './supabase';

export type PostComment = { id: string; authorId: string; author: string; body: string; time: string };

export function timeAgo(iso: string) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'Ahora';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.round(hours / 24);
  return `Hace ${days} ${days === 1 ? 'día' : 'días'}`;
}

export const isUuid = (value: string | undefined): value is string =>
  !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export async function loadComments(postId: string): Promise<PostComment[]> {
  const { data, error } = await supabase.from('comentarios')
    .select('id,cuerpo,created_at,autor_id,autor:perfiles!autor_id(nombre)')
    .eq('publicacion_id', postId).order('created_at', { ascending: true }).limit(100);
  if (error) throw error;
  return ((data ?? []) as unknown as { id: string; cuerpo: string; created_at: string; autor_id: string; autor: { nombre: string } | null }[])
    .map((row) => ({ id: row.id, authorId: row.autor_id, author: row.autor?.nombre ?? 'Cuenta de Ligum', body: row.cuerpo, time: timeAgo(row.created_at) }));
}

export async function addComment(postId: string, body: string) {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw authError ?? new Error('Sesión requerida');
  const { error } = await supabase.from('comentarios').insert({ publicacion_id: postId, autor_id: auth.user.id, cuerpo: body.trim().slice(0, 500) });
  if (error) throw error;
}
