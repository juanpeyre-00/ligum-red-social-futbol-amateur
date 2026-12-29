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
