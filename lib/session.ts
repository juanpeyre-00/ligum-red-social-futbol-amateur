import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { useAuthStore } from '../store/useAuthStore';
import { useEquipoStore } from '../store/useEquipoStore';
import { useSocialStore } from '../store/useSocialStore';
import { removeAllMyPhotos } from './media';
import { isSupabaseConfigured, supabase } from './supabase';

export function clearLocalSession() {
  // Remove client state before navigating; no account's drafts survive sign-out.
  useAuthStore.getState().logout();
  useEquipoStore.setState(useEquipoStore.getInitialState(), true);
  useSocialStore.setState(useSocialStore.getInitialState(), true);
}

export async function endSession() {
  clearLocalSession();
  try {
    // Both steps always run: a storage failure must never skip the provider sign-out.
    const results = await Promise.allSettled([
      AsyncStorage.removeItem('ligum.pendingOAuthRole'),
      isSupabaseConfigured ? supabase.auth.signOut({ scope: 'local' }).then(({ error }) => { if (error) throw error; }) : Promise.resolve(),
    ]);
    const failed = results.find((result) => result.status === 'rejected') as PromiseRejectedResult | undefined;
    if (failed) throw failed.reason;
  } finally {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.assign(`${window.location.origin}/auth/login`);
    }
  }
}

// Permanently deletes the signed-in account and, by cascade, its profile and posts.
export async function deleteMyAccount() {
  // Storage no se borra en cascada: primero las fotos. Si falla, se reintenta al volver a pedirlo.
  await removeAllMyPhotos();
  const { error } = await supabase.rpc('eliminar_mi_cuenta');
  if (error) throw error;
  await endSession();
}
