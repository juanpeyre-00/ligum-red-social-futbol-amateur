import { supabase } from './supabase';
import { isUuid, timeAgo } from './social';

export type LigaPublica = { id: string; nombre: string; handle: string; comuna: string; bio: string; avatarUrl: string | null; verificado: boolean };
export type CampeonatoPublico = { id: string; nombre: string; modalidad: string; formato: string; dias: string[]; equipos: number };
export type EstadoPostulacion = 'pendiente' | 'aceptada' | 'rechazada' | 'retirada';
export type Postulacion = {
  id: string; estado: EstadoPostulacion; mensaje: string; cuando: string;
  equipo: { id: string; nombre: string; comuna: string };
  liga: { id: string; nombre: string; comuna: string };
};

type PerfilRow = { id: string; nombre: string; handle: string; comuna: string | null; bio: string | null; avatar_url: string | null; verificado: boolean };
const toLiga = (row: PerfilRow): LigaPublica => ({
  id: row.id, nombre: row.nombre, handle: `@${row.handle}`, comuna: row.comuna ?? '', bio: row.bio ?? '', avatarUrl: row.avatar_url, verificado: !!row.verificado,
});

/** Para usar en filtros "ilike" de PostgREST sin permitir comodines ni sintaxis de filtros. */
export function safeSearch(text: string) {
  return text.normalize('NFC').replace(/[%_*,().\\"']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}

/** Ligas reales, más recientes primero. Busca por nombre o comuna. */
export async function searchLigas(query = ''): Promise<LigaPublica[]> {
  let request = supabase.from('perfiles').select('id,nombre,handle,comuna,bio,avatar_url,verificado')
    .eq('rol', 'liga').order('verificado', { ascending: false }).order('created_at', { ascending: false }).limit(50);
  const q = safeSearch(query);
  if (q) request = request.or(`nombre.ilike.*${q}*,comuna.ilike.*${q}*`);
  const { data, error } = await request;
  if (error) throw error;
  return ((data ?? []) as PerfilRow[]).map(toLiga);
}

export async function loadLiga(id: string): Promise<LigaPublica | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase.from('perfiles').select('id,nombre,handle,comuna,bio,avatar_url,verificado').eq('id', id).eq('rol', 'liga').maybeSingle();
  if (error) throw error;
  return data ? toLiga(data as PerfilRow) : null;
}

export async function loadCampeonatosPublicos(ligaId: string): Promise<CampeonatoPublico[]> {
  const { data, error } = await supabase.rpc('campeonatos_publicos', { p_liga: ligaId });
  if (error) throw error;
  return ((data ?? []) as CampeonatoPublico[]).map((row) => ({ ...row, dias: row.dias ?? [] }));
}

/** Perfiles recientes para "Descubre tu comunidad" (sin la cuenta propia). */
export async function loadDescubrir(me: string, limit = 4) {
  const { data, error } = await supabase.from('perfiles').select('id,nombre,rol,comuna').eq('rol', 'liga').neq('id', me).order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as { id: string; nombre: string; rol: 'club' | 'liga'; comuna: string | null }[];
}

export const MENSAJE_MIN = 10;
export const MENSAJE_MAX = 500;

export async function postular(ligaId: string, mensaje: string) {
  if (!isUuid(ligaId)) throw new Error('Liga no válida');
  const text = mensaje.trim();
  if (text.length < MENSAJE_MIN) throw new Error(`Escribe un mensaje de al menos ${MENSAJE_MIN} caracteres.`);
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Sesión requerida');
  const { error } = await supabase.from('postulaciones').insert({ equipo_id: auth.user.id, liga_id: ligaId, mensaje: text.slice(0, MENSAJE_MAX) });
  if (error) {
    if (error.code === '23505') throw new Error('Ya tienes una postulación pendiente con esta liga.');
    if (error.code === '54000') throw new Error(error.message);
    if (error.code === '42501') throw new Error('Solo las cuentas de equipo pueden postular a una liga.');
    throw new Error('No pudimos enviar la postulación. Inténtalo nuevamente.');
  }
}

type PostRow = {
  id: string; estado: EstadoPostulacion; mensaje: string; created_at: string;
  equipo: { id: string; nombre: string; comuna: string | null } | null;
  liga: { id: string; nombre: string; comuna: string | null } | null;
};
const SELECT_POST = 'id,estado,mensaje,created_at,equipo:perfiles!equipo_id(id,nombre,comuna),liga:perfiles!liga_id(id,nombre,comuna)';
const toPost = (row: PostRow): Postulacion => ({
  id: row.id, estado: row.estado, mensaje: row.mensaje, cuando: timeAgo(row.created_at),
  equipo: { id: row.equipo?.id ?? '', nombre: row.equipo?.nombre ?? 'Equipo no disponible', comuna: row.equipo?.comuna ?? '' },
  liga: { id: row.liga?.id ?? '', nombre: row.liga?.nombre ?? 'Liga no disponible', comuna: row.liga?.comuna ?? '' },
});

/** Postulaciones que envié (equipo) o recibí (liga). La RLS solo devuelve las propias. */
export async function loadPostulaciones(como: 'equipo' | 'liga'): Promise<Postulacion[]> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Sesión requerida');
  const { data, error } = await supabase.from('postulaciones').select(SELECT_POST)
    .eq(como === 'equipo' ? 'equipo_id' : 'liga_id', auth.user.id).order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return ((data ?? []) as unknown as PostRow[]).map(toPost);
}

export async function responderPostulacion(id: string, acepta: boolean) {
  const { data, error } = await supabase.rpc('responder_postulacion', { p_id: id, p_acepta: acepta });
  if (error || data !== true) throw new Error('No pudimos responder la postulación. Actualiza e inténtalo nuevamente.');
}

export async function retirarPostulacion(id: string) {
  const { data, error } = await supabase.rpc('retirar_postulacion', { p_id: id });
  if (error || data !== true) throw new Error('No pudimos retirar la postulación.');
}

/** Correo de la otra parte; solo existe si la postulación fue aceptada. */
export async function contactoPostulacion(id: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('contacto_postulacion', { p_id: id });
  if (error) throw error;
  return typeof data === 'string' ? data : null;
}

export const ESTADO_LABEL: Record<EstadoPostulacion, string> = { pendiente: 'Pendiente', aceptada: 'Aceptada', rechazada: 'No aceptada', retirada: 'Retirada' };
