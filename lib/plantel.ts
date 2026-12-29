import { supabase } from './supabase';

export const POSICIONES = ['Arquero', 'Defensa', 'Mediocampo', 'Delantero'] as const;
export type Posicion = (typeof POSICIONES)[number];
export type Jugador = { id: string; nombre: string; posicion: Posicion | null; numero: number | null };

/** El plantel es privado del equipo (RLS): solo nombre, posición y número. Sin RUT, fecha de nacimiento ni contacto. */
export async function loadPlantel(): Promise<Jugador[]> {
  const { data, error } = await supabase.from('plantel').select('id,nombre,posicion,numero').order('numero', { ascending: true, nullsFirst: false }).order('nombre');
  if (error) throw error;
  return (data ?? []) as Jugador[];
}

export function validarJugador(nombre: string, numero: string) {
  const name = nombre.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 80) return 'Escribe el nombre (2 a 80 caracteres).';
  if (numero.trim() && !/^\d{1,2}$/.test(numero.trim())) return 'El número debe ir de 0 a 99.';
  return '';
}

export async function addJugador(nombre: string, posicion: Posicion | null, numero: string) {
  const problem = validarJugador(nombre, numero);
  if (problem) throw new Error(problem);
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Sesión requerida');
  const { error } = await supabase.from('plantel').insert({
    equipo_id: auth.user.id, nombre: nombre.trim().replace(/\s+/g, ' '), posicion, numero: numero.trim() ? Number(numero.trim()) : null,
  });
  if (error) throw new Error(error.code === '54000' ? 'Llegaste al máximo de 60 integrantes.' : 'No pudimos agregar al integrante.');
}

export async function removeJugador(id: string) {
  const { error } = await supabase.from('plantel').delete().eq('id', id);
  if (error) throw new Error('No pudimos quitar al integrante.');
}

// ───────────── Invitación al plantel por enlace (migración 012) ─────────────
// Una sola cuenta por equipo (capitán o delegado). Los jugadores no necesitan cuenta:
// abren el enlace, escriben nombre, posición y número, y quedan en el plantel.

const CODIGO = /^[a-f0-9]{32}$/;
export const esCodigoInvitacion = (codigo: unknown): codigo is string => typeof codigo === 'string' && CODIGO.test(codigo);

/** Enlace del equipo (se crea la primera vez). nuevo = true lo cambia y el anterior deja de servir. */
export async function obtenerInvitacion(nuevo = false): Promise<string> {
  const { data, error } = await supabase.rpc('invitacion_plantel', { p_nuevo: nuevo });
  if (error || !esCodigoInvitacion(data)) throw new Error('No pudimos crear el enlace de invitación.');
  return data;
}

export type InvitacionPublica = { equipo_nombre: string; comuna: string | null; avatar_url: string | null };

export async function verInvitacion(codigo: string): Promise<InvitacionPublica | null> {
  if (!esCodigoInvitacion(codigo)) return null;
  const { data, error } = await supabase.rpc('ver_invitacion_plantel', { p_codigo: codigo });
  if (error) throw new Error('No pudimos abrir la invitación.');
  return ((data ?? []) as InvitacionPublica[])[0] ?? null;
}

const ERRORES_UNIRSE: Record<string, string> = {
  invitacion_invalida: 'Este enlace ya no sirve. Pídele uno nuevo al capitán.',
  nombre_invalido: 'Escribe tu nombre (2 a 80 caracteres).',
  posicion_invalida: 'Elige una posición de la lista.',
  numero_invalido: 'El número debe ir de 0 a 99.',
  demasiadas_altas: 'Se sumaron muchos jugadores en poco rato. Intenta de nuevo en una hora.',
};

export async function unirsePlantel(codigo: string, nombre: string, posicion: Posicion | null, numero: string): Promise<string> {
  const problem = validarJugador(nombre, numero);
  if (problem) throw new Error(problem);
  if (!esCodigoInvitacion(codigo)) throw new Error(ERRORES_UNIRSE.invitacion_invalida);
  const { data, error } = await supabase.rpc('unirse_plantel', {
    p_codigo: codigo, p_nombre: nombre.trim().replace(/\s+/g, ' '), p_posicion: posicion, p_numero: numero.trim() ? Number(numero.trim()) : null,
  });
  if (error) {
    const key = Object.keys(ERRORES_UNIRSE).find((k) => error.message?.includes(k));
    if (key) throw new Error(ERRORES_UNIRSE[key]);
    throw new Error(error.code === '54000' ? 'El plantel ya llegó al máximo de 60 integrantes.' : 'No pudimos sumarte al plantel. Inténtalo nuevamente.');
  }
  return typeof data === 'string' ? data : '';
}
