import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { isUuid, timeAgo } from './social';

export type EstadoReporte = 'abierto' | 'revisado' | 'accion_tomada' | 'descartado';
export type Reporte = {
  id: string; tipo: string; motivo: string; detalle: string; referencia: string; estado: EstadoReporte; cuando: string;
  objetivoId: string | null; reportante: string;
};

/** ¿La cuenta actual es administradora? (tabla administradores, solo editable por SQL). */
export async function esAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('es_admin');
  return !error && data === true;
}

export function useEsAdmin(enabled = true) {
  const [admin, setAdmin] = useState(false);
  useEffect(() => { if (enabled) esAdmin().then(setAdmin).catch(() => setAdmin(false)); }, [enabled]);
  return admin;
}

type Row = { id: string; tipo: string; motivo: string; detalle: string | null; referencia: string | null; estado: EstadoReporte; created_at: string; objetivo_id: string | null; reportante: { nombre: string } | null };

export async function loadReportes(estado: 'abiertos' | 'todos' = 'abiertos'): Promise<Reporte[]> {
  let q = supabase.from('reportes').select('id,tipo,motivo,detalle,referencia,estado,created_at,objetivo_id,reportante:perfiles!reportante_id(nombre)')
    .order('created_at', { ascending: false }).limit(100);
  if (estado === 'abiertos') q = q.eq('estado', 'abierto');
  const { data, error } = await q;
  if (error) throw error;
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id, tipo: r.tipo, motivo: r.motivo, detalle: r.detalle ?? '', referencia: r.referencia ?? '', estado: r.estado,
    cuando: timeAgo(r.created_at), objetivoId: r.objetivo_id, reportante: r.reportante?.nombre ?? 'Cuenta eliminada',
  }));
}

export type Objetivo =
  | { kind: 'publicacion'; id: string; texto: string; oculta: boolean; autorId: string; autor: string }
  | { kind: 'comentario'; id: string; texto: string; oculta: boolean; autorId: string; autor: string }
  | { kind: 'perfil'; id: string; nombre: string; suspendido: boolean; verificado: boolean; rol: string };

/** Contenido del objeto reportado (solo un administrador lo puede leer si está oculto). */
export async function loadObjetivo(reporte: Reporte): Promise<Objetivo | null> {
  if (!isUuid(reporte.objetivoId ?? undefined)) return null;
  if (reporte.tipo === 'publicacion') {
    const { data } = await supabase.from('publicaciones').select('id,cuerpo,oculta,autor_id,autor:perfiles!autor_id(nombre)').eq('id', reporte.objetivoId!).maybeSingle();
    if (!data) return null;
    const row = data as unknown as { id: string; cuerpo: string; oculta: boolean; autor_id: string; autor: { nombre: string } | null };
    return { kind: 'publicacion', id: row.id, texto: row.cuerpo, oculta: row.oculta, autorId: row.autor_id, autor: row.autor?.nombre ?? '' };
  }
  if (reporte.tipo === 'comentario') {
    const { data } = await supabase.from('comentarios').select('id,cuerpo,oculto,autor_id,autor:perfiles!autor_id(nombre)').eq('id', reporte.objetivoId!).maybeSingle();
    if (!data) return null;
    const row = data as unknown as { id: string; cuerpo: string; oculto: boolean; autor_id: string; autor: { nombre: string } | null };
    return { kind: 'comentario', id: row.id, texto: row.cuerpo, oculta: row.oculto, autorId: row.autor_id, autor: row.autor?.nombre ?? '' };
  }
  const { data } = await supabase.from('perfiles').select('id,nombre,suspendido,verificado,rol').eq('id', reporte.objetivoId!).maybeSingle();
  if (!data) return null;
  return { kind: 'perfil', ...(data as { id: string; nombre: string; suspendido: boolean; verificado: boolean; rol: string }) };
}

async function check(promise: PromiseLike<{ error: unknown }>, message: string) {
  const { error } = await promise;
  if (error) throw new Error(message);
}

export const ocultarPublicacion = (id: string, oculta: boolean) =>
  check(supabase.from('publicaciones').update({ oculta }).eq('id', id), 'No pudimos cambiar la publicación.');
export const ocultarComentario = (id: string, oculto: boolean) =>
  check(supabase.from('comentarios').update({ oculto }).eq('id', id), 'No pudimos cambiar el comentario.');
export const suspenderPerfil = (id: string, suspendido: boolean) =>
  check(supabase.from('perfiles').update({ suspendido }).eq('id', id), 'No pudimos cambiar la suspensión.');
export const verificarPerfil = (id: string, verificado: boolean) =>
  check(supabase.from('perfiles').update({ verificado }).eq('id', id), 'No pudimos cambiar la verificación.');
export const cerrarReporte = (id: string, estado: Exclude<EstadoReporte, 'abierto'>) =>
  check(supabase.from('reportes').update({ estado, revisado_en: new Date().toISOString() }).eq('id', id), 'No pudimos cerrar el reporte.');

// ───── Verificación manual (sin documentos) ─────

/** Estado real de verificación de mi cuenta (columna perfiles.verificado, solo la cambia un administrador). */
export function useMiVerificacion(enabled: boolean) {
  const [state, setState] = useState<{ verificado: boolean; solicitada: boolean; loading: boolean }>({ verificado: false, solicitada: false, loading: enabled });
  const reload = async () => {
    if (!enabled) return;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setState({ verificado: false, solicitada: false, loading: false }); return; }
    const [perfil, solicitud] = await Promise.all([
      supabase.from('perfiles').select('verificado').eq('id', auth.user.id).maybeSingle(),
      supabase.from('reportes').select('id').eq('reportante_id', auth.user.id).eq('tipo', 'verificacion').eq('estado', 'abierto').limit(1),
    ]);
    setState({ verificado: !!(perfil.data as { verificado?: boolean } | null)?.verificado, solicitada: !!solicitud.data?.length, loading: false });
  };
  useEffect(() => { reload(); }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload };
}

export async function solicitarVerificacion(detalle: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Sesión requerida');
  const { error } = await supabase.from('reportes').insert({
    reportante_id: auth.user.id, tipo: 'verificacion', objetivo_id: auth.user.id, motivo: 'Solicitud de verificación',
    detalle: detalle.trim().slice(0, 1000) || null,
  });
  if (error) {
    if (error.code === '23505') throw new Error('Ya tienes una solicitud de verificación en revisión.');
    throw new Error('No pudimos enviar la solicitud. Inténtalo nuevamente.');
  }
}
