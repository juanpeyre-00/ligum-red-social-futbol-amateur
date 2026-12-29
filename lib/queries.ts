import { Liga } from '../types';
import { mockLigas } from './mockData';
import { isSupabaseConfigured, supabase } from './supabase';
function mapLiga(row: Record<string, unknown>): Liga { return row as unknown as Liga; }
export async function getLigas(): Promise<Liga[]> { if (!isSupabaseConfigured) return mockLigas; const { data, error } = await supabase.from('ligas').select('*').eq('activa', true); if (error) throw error; return (data ?? []).map(mapLiga); }
export async function getLigaById(id: string): Promise<Liga | undefined> { if (!isSupabaseConfigured) return mockLigas.find((liga) => liga.id === id); const { data, error } = await supabase.from('ligas').select('*').eq('id', id).maybeSingle(); if (error) throw error; return data ? mapLiga(data) : undefined; }
