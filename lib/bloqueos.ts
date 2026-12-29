import { supabase } from './supabase';
import { isUuid } from './social';

export type BlockedAccount = { id: string; name: string; handle: string; since: string };

async function myId() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw error ?? new Error('Sesión requerida');
  return data.user.id;
}

/** Bloquea una cuenta. Repetir el bloqueo no es un error. */
export async function blockAccount(accountId: string) {
  if (!isUuid(accountId)) throw new Error('Cuenta no válida');
  const uid = await myId();
  if (uid === accountId) throw new Error('No puedes bloquear tu propia cuenta');
  const { error } = await supabase.from('bloqueos')
    .upsert({ bloqueador_id: uid, bloqueado_id: accountId }, { onConflict: 'bloqueador_id,bloqueado_id', ignoreDuplicates: true });
  if (error) throw error;
}

export async function unblockAccount(accountId: string) {
  if (!isUuid(accountId)) throw new Error('Cuenta no válida');
  const uid = await myId();
  const { error } = await supabase.from('bloqueos').delete().eq('bloqueador_id', uid).eq('bloqueado_id', accountId);
  if (error) throw error;
}

type Row = { bloqueado_id: string; created_at: string; perfil: { nombre: string | null; handle: string | null } | null };

/** Cuentas que bloqueé (la RLS solo devuelve mis propios bloqueos). */
export async function loadBlocked(): Promise<BlockedAccount[]> {
  const { data, error } = await supabase.from('bloqueos')
    .select('bloqueado_id,created_at,perfil:perfiles!bloqueado_id(nombre,handle)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as unknown as Row[]).map((row) => ({
    id: row.bloqueado_id,
    // Una cuenta pausada o suspendida no es visible: igual se puede desbloquear.
    name: row.perfil?.nombre ?? 'Cuenta no disponible',
    handle: row.perfil?.handle ? `@${row.perfil.handle}` : '',
    since: new Date(row.created_at).toLocaleDateString('es-CL'),
  }));
}
