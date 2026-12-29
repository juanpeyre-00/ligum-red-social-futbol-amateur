import { supabase } from './supabase';

// Shape used by the organizer screen: one list mixing tournaments, teams and matches.
export type Entry = {
  id: string;
  kind: 'tournament' | 'team' | 'match';
  tournament?: string;
  name?: string;
  venue?: string;
  clubEmail?: string;
  modality?: string;
  format?: string;
  days?: string[];
  date?: string;
  home?: string;
  away?: string;
  homeGoals?: number;
  awayGoals?: number;
};

export type MatchResult = {
  id: string;
  competition: string;
  opponent: string;
  date: string;
  goalsFor: number;
  goalsAgainst: number;
};

type CampeonatoRow = { id: string; nombre: string; sede: string; modalidad: string; formato: string; dias: string[] };
type EquipoRow = { id: string; campeonato_id: string; nombre: string; correo_cuenta: string | null };
type PartidoRow = { id: string; campeonato_id: string; local_id: string; visita_id: string; fecha: string; goles_local: number | null; goles_visita: number | null };

const fromCampeonato = (row: CampeonatoRow): Entry => ({ id: row.id, kind: 'tournament', name: row.nombre, venue: row.sede, modality: row.modalidad, format: row.formato, days: row.dias });
const fromEquipo = (row: EquipoRow): Entry => ({ id: row.id, kind: 'team', tournament: row.campeonato_id, name: row.nombre, clubEmail: row.correo_cuenta ?? undefined });
const fromPartido = (row: PartidoRow): Entry => ({ id: row.id, kind: 'match', tournament: row.campeonato_id, home: row.local_id, away: row.visita_id, date: row.fecha, homeGoals: row.goles_local ?? undefined, awayGoals: row.goles_visita ?? undefined });

const CAMPEONATO = 'id, nombre, sede, modalidad, formato, dias';
const EQUIPO = 'id, campeonato_id, nombre, correo_cuenta';
const PARTIDO = 'id, campeonato_id, local_id, visita_id, fecha, goles_local, goles_visita';

async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await query(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) return rows;
  }
}

// Row level security returns only the signed-in organizer's own tournaments.
export async function loadEntries(): Promise<Entry[]> {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) throw new Error('Sesión requerida');
  const [campeonatos, equipos, partidos] = await Promise.all([
    all<CampeonatoRow>((from, to) => supabase.from('campeonatos').select(CAMPEONATO).order('created_at').range(from, to)),
    all<EquipoRow>((from, to) => supabase.from('campeonato_equipos').select(EQUIPO).order('created_at').range(from, to)),
    all<PartidoRow>((from, to) => supabase.from('campeonato_partidos').select(PARTIDO).order('created_at').range(from, to)),
  ]);
  return [...campeonatos.map(fromCampeonato), ...equipos.map(fromEquipo), ...partidos.map(fromPartido)];
}

export async function createEntry(data: Omit<Entry, 'id'>): Promise<Entry> {
  if (data.kind === 'tournament') {
    const { data: row, error } = await supabase.from('campeonatos')
      .insert({ nombre: data.name, sede: data.venue, modalidad: data.modality, formato: data.format, dias: data.days ?? [] })
      .select(CAMPEONATO).single();
    if (error) throw error;
    return fromCampeonato(row as CampeonatoRow);
  }
  if (data.kind === 'team') {
    const { data: row, error } = await supabase.from('campeonato_equipos')
      .insert({ campeonato_id: data.tournament, nombre: data.name }).select(EQUIPO).single();
    if (error) throw error;
    return fromEquipo(row as EquipoRow);
  }
  const { data: row, error } = await supabase.from('campeonato_partidos')
    .insert({ campeonato_id: data.tournament, local_id: data.home, visita_id: data.away, fecha: data.date }).select(PARTIDO).single();
  if (error) throw error;
  return fromPartido(row as PartidoRow);
}

export async function saveScore(matchId: string, homeGoals: number, awayGoals: number): Promise<Entry> {
  const { data, error } = await supabase.from('campeonato_partidos')
    .update({ goles_local: homeGoals, goles_visita: awayGoals }).eq('id', matchId).select(PARTIDO).single();
  if (error) throw error;
  return fromPartido(data as PartidoRow);
}

// An empty email removes the link between the team and a Ligum account.
export async function linkClubAccount(teamId: string, email: string): Promise<Entry> {
  const correo = email.trim().toLowerCase() || null;
  const { data, error } = await supabase.from('campeonato_equipos').update({ correo_cuenta: correo }).eq('id', teamId).select(EQUIPO).single();
  if (error) throw error;
  return fromEquipo(data as EquipoRow);
}

// Results of the tournaments where an organizer linked this team account's email.
export async function loadMyResults(): Promise<MatchResult[]> {
  const { data, error } = await supabase.rpc('mis_resultados');
  if (error) throw error;
  return ((data ?? []) as { id: string; competicion: string; rival: string; fecha: string; goles_favor: number; goles_contra: number }[])
    .map((row) => ({ id: row.id, competition: row.competicion, opponent: row.rival, date: row.fecha, goalsFor: row.goles_favor, goalsAgainst: row.goles_contra }));
}
