import { useEffect, useState } from 'react';
import { supabase } from './supabase';

async function count(query: PromiseLike<{ count: number | null; error: unknown }>) {
  const { count: n, error } = await query;
  return error ? null : n ?? 0;
}

/** Contadores reales del perfil propio. `null` = no disponible. */
export function usePerfilStats(enabled: boolean, isLeague: boolean) {
  const [stats, setStats] = useState<{ publicaciones: number | null; seguidores: number | null; tercero: number | null } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const me = auth.user?.id;
      if (!me) return;
      const [publicaciones, seguidores, tercero] = await Promise.all([
        count(supabase.from('publicaciones').select('id', { count: 'exact', head: true }).eq('autor_id', me)),
        count(supabase.from('seguidores').select('seguidor_id', { count: 'exact', head: true }).eq('seguido_id', me)),
        isLeague
          ? count(supabase.from('campeonatos').select('id', { count: 'exact', head: true }))
          : count(supabase.from('plantel').select('id', { count: 'exact', head: true })),
      ]);
      if (alive) setStats({ publicaciones, seguidores, tercero });
    })().catch(() => undefined);
    return () => { alive = false; };
  }, [enabled, isLeague]);
  return stats;
}
